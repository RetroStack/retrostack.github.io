/**
 * The one place a song becomes audio.
 *
 * Live playback and file export both drive this class, so an exported file
 * cannot drift from what the preview sounded like — there is no second signal
 * path for it to drift from.
 *
 * Per engine tick, each track's driver writes chip registers; between ticks the
 * chip runs at its own clock and the decimator band-limits its output down to
 * the sample rate. That ordering is what makes the emulation faithful: the chip
 * is never asked to run at audio rate.
 *
 * `render` continues from wherever the last call left off, and rendering in
 * chunks is asserted to be bit-identical to one long pass. Every piece of state
 * that has to survive a chunk boundary lives here or in the chips: phase
 * accumulators, LFSRs, envelope counters, filter state and the decimator's FIR
 * history.
 *
 * Pure and deterministic: this ships inside the render worker.
 */

import type { QualityTier } from "@/core/lib/audio/dsp";
import { ChipDecimator } from "@/core/lib/audio/dsp";
import { applySoftLimiter, DcBlocker, mixMonoInto, panGains, peakLevel } from "@/core/lib/audio/mix";
import type { ChipConfig, Instrument, Song, Track, TrackId } from "@/tools/chiptune/lib/types";
import { isAyConfig, isAyInstrument } from "@/tools/chiptune/lib/types";
import type { ChipCore } from "@/tools/chiptune/lib/audio/chips/types";
import { AyChip, ayStereoMatrix } from "@/tools/chiptune/lib/audio/chips/ay";
import { SidChip } from "@/tools/chiptune/lib/audio/chips/sid";
import type { ChipDriver, DriverWarning, RegisterSink, VoiceNote } from "@/tools/chiptune/lib/audio/instruments/driver";
import { AyDriver, SidDriver } from "@/tools/chiptune/lib/audio/instruments/driver";
import { audibleTrackIds, resolveInstrument, sequenceSong, type SequencedNote } from "@/tools/chiptune/lib/audio/sequencer";
import { DATASHEET_CLOCK_HZ, RELEASE_TIMES_MS } from "@/tools/chiptune/lib/audio/chips/sidEnvelope";
import { VOICES_PER_CHIP } from "@/tools/chiptune/lib/types";
import { rowToTick } from "@/tools/chiptune/lib/model/position";

/**
 * How long a voice keeps being fed its released note before it is truly idle,
 * at the least.
 *
 * Long enough for the longest volume macro tail and all but the four slowest
 * SID releases, which `releaseTailTicks` allows for.
 */
export const RELEASE_TAIL_TICKS = 128;

/** The longest a release is waited for. A SID's slowest is twenty-four seconds at its usual clock. */
const LONGEST_RELEASE_TAIL_SECONDS = 25;

/**
 * How long a voice keeps being fed a released note of this instrument.
 *
 * `RELEASE_TAIL_TICKS`, unless it is a SID instrument whose release takes
 * longer: rates 12 to 15 take 3, 9, 15 and 24 seconds. A note with one of
 * them was dropped from its voice part of the way down, and at the end of a
 * song the file was cut off while it still sounded.
 *
 * An instrument that holds at its note's end is not waited for. Its release
 * starts when the voice is given up, which is what this number decides.
 */
export function releaseTailTicks(instrument: Instrument, chipConfig: ChipConfig): number {
  if (isAyInstrument(instrument) || isAyConfig(chipConfig) || !instrument.gateOffOnNoteEnd) return RELEASE_TAIL_TICKS;

  // The datasheet's times are at its own clock; a slower chip takes longer over the same count.
  const seconds = (RELEASE_TIMES_MS[instrument.adsr.release & 0x0f] / 1000) * (DATASHEET_CLOCK_HZ / Math.max(1, chipConfig.clockHz));
  return Math.max(RELEASE_TAIL_TICKS, Math.ceil(Math.min(LONGEST_RELEASE_TAIL_SECONDS, seconds) * RENDER_FRAME_RATE));
}

/**
 * How far past its last row a song runs: the longest tail among the
 * instruments its tracks play.
 *
 * Read from the patterns its clips place, not from the notes as sequenced, so
 * that the export page can ask without laying the song out.
 */
export function songReleaseTailTicks(song: Song): number {
  let longest = RELEASE_TAIL_TICKS;
  for (const track of song.tracks) {
    const seen = new Set<string>();
    for (const clip of track.clips) {
      for (const note of song.patterns[clip.patternId]?.notes ?? []) {
        if (seen.has(note.instrumentId)) continue;
        seen.add(note.instrumentId);
        longest = Math.max(longest, releaseTailTicks(resolveInstrument(song, track, note), track.chipConfig));
      }
    }
  }
  return longest;
}

/**
 * Ticks before a SID note in which its voice is prepared for it.
 *
 * Two, as on the machine: the envelope's counter wraps in at most 33 ms, and
 * two ticks are 40.
 */
const PREPARE_TICKS = 2;

/**
 * Engine ticks per second. Fifty, as the chips of the era ran.
 *
 * Exported so anything that has to reason about the rendered length in seconds —
 * the export page's size estimate, for one — works from the renderer's own
 * number rather than a copy of it.
 */
export const RENDER_FRAME_RATE = 50;

export interface RendererOptions {
  sampleRate: number;
  quality?: QualityTier;
  /** Render only this track, for stem export. */
  soloTrackId?: TrackId;
  /**
   * Called for every register write, in the order the drivers make them.
   *
   * A VGM file is a log of register writes with waits between them, so an
   * exporter taps the stream that already drives the emulation rather than
   * re-deriving one — which is what stops an exported VGM from disagreeing with
   * what plays. Pair it with `tickRegisters`, which produces the stream without
   * paying for the audio.
   */
  onRegisterWrite?: (trackIndex: number, register: number, value: number) => void;
}

export interface RenderBlock {
  /**
   * Backed by a plain `ArrayBuffer` rather than `ArrayBufferLike`, because these
   * are transferred to the main thread and handed straight to `copyToChannel` —
   * both of which reject a `SharedArrayBuffer`.
   */
  left: Float32Array<ArrayBuffer>;
  right: Float32Array<ArrayBuffer>;
  /** Peak level per track over this block, for the mixer meters. */
  trackPeaks: number[];
}

interface VoiceState {
  note: SequencedNote | null;
  startTick: number;
  releaseTick: number | null;
}

interface TrackRuntime {
  track: Track;
  chip: ChipCore;
  driver: ChipDriver;
  decimatorLeft: ChipDecimator;
  decimatorRight: ChipDecimator;
  /**
   * How many times each chip sample goes into the decimators. One for a chip
   * faster than the output, which is every chip at its usual clock. A chip
   * slower than the output has its level held between samples, as its output
   * pin holds it, so the decimators are still given more than they give out.
   */
  hold: number;
  /** Of the sample being held: how many more times it goes in, and what it is. */
  holdsLeft: number;
  heldLeft: number;
  heldRight: number;
  /** Per-voice channel gains, `[l0, r0, l1, r1, l2, r2]`. */
  matrix: Float64Array;
  voices: VoiceState[];
  notes: SequencedNote[];
  /** Index of the first note not yet started, so lookup stays linear. */
  cursor: number;
  levels: Float32Array;
  audible: boolean;
}

export class SongRenderer {
  readonly sampleRate: number;
  readonly frameRate: number;
  // Of the song, and so set again when an edited one is taken (`patch`).
  ticksPerRow = 0;
  /** The song's swing: every second row is late by this share of half a row. */
  swing = 0;
  totalFrames = 0;
  /** Where the last row ends, before the release tail. A looped song starts again from here. */
  songEndFrame = 0;
  /** Engine ticks in the whole song, including the release tail. */
  totalTicks = 0;

  private readonly runtimes: TrackRuntime[] = [];
  private readonly blockerLeft: DcBlocker;
  private readonly blockerRight: DcBlocker;
  private masterVolume = 1;
  private limiter = false;
  private readonly samplesPerTick: number;
  private readonly soloTrackId: TrackId | undefined;

  /** Engine ticks completed so far. */
  private tick = 0;
  /** Samples still owed from the tick currently in progress. */
  private tickRemainder = 0;
  private warningLog: DriverWarning[] = [];

  constructor(song: Song, options: RendererOptions) {
    this.sampleRate = options.sampleRate;
    this.soloTrackId = options.soloTrackId;

    // Every track shares one engine tick rate; a track's own region only sets its
    // chip clock. Taking the first track's rate keeps the whole song on one grid.
    this.frameRate = RENDER_FRAME_RATE;
    this.samplesPerTick = this.sampleRate / this.frameRate;

    this.blockerLeft = new DcBlocker(this.sampleRate);
    this.blockerRight = new DcBlocker(this.sampleRate);

    this.adopt(song).forEach(({ track, notes, audible }, index) => {
      this.runtimes.push(this.createRuntime(track, index, notes, audible, options.quality, options.onRegisterWrite));
    });
  }

  /**
   * Take what a song decides about the render as a whole: its tempo, length
   * and master. Answers each track's notes and whether it is heard.
   */
  private adopt(song: Song): Array<{ track: Track; notes: SequencedNote[]; audible: boolean }> {
    this.masterVolume = song.master.volume;
    this.limiter = song.master.limiter;

    const { bpm, rowsPerBeat } = song.tempo;
    const rowDurationSeconds = 60 / Math.max(1, bpm * rowsPerBeat);
    this.ticksPerRow = Math.max(1e-6, this.frameRate * rowDurationSeconds);
    this.swing = song.tempo.swing;

    const sequenced = sequenceSong(song);
    const audible = audibleTrackIds(song);

    const endTick = Math.ceil(this.tickOfRow(sequenced.songEndRow));
    this.totalTicks = endTick + songReleaseTailTicks(song);
    this.totalFrames = Math.ceil(this.totalTicks * this.samplesPerTick);
    this.songEndFrame = Math.round(this.tickOfRow(sequenced.songEndRow) * this.samplesPerTick);

    return song.tracks.map((track) => ({
      track,
      notes: sequenced.tracks.find((entry) => entry.trackId === track.id)?.notes ?? [],
      // A stem is its track, whatever the mix is set to let through: mute and
      // solo are for listening, and a muted track's "one file per track" was
      // a file of silence.
      audible: this.soloTrackId === undefined ? audible.has(track.id) : this.soloTrackId === track.id,
    }));
  }

  /**
   * Take an edited song and go on from `frame`, keeping the chips.
   *
   * An edit made while a song plays used to be a new renderer and a seek:
   * new chips, their oscillators back at the start of their wave and their
   * filter empty, and after them a new filter for the standing level in the
   * mix, which let that level through once more. Under a held note that was a
   * jump of most of full scale at every edit.
   *
   * Here the chips, their resamplers and that filter go on as they are, and
   * only what the song says is replaced: notes, tempo, length, levels, pans
   * and which tracks are heard. That is possible where the edit leaves every
   * chip as it was. Where it does not, a track added or removed or a chip
   * set up differently, this answers false and changes nothing: the caller
   * builds a new renderer.
   */
  patch(song: Song, frame: number): boolean {
    const same = (before: Track, after: Track) =>
      before.id === after.id && before.chip === after.chip && JSON.stringify(before.chipConfig) === JSON.stringify(after.chipConfig);
    if (song.tracks.length !== this.runtimes.length) return false;
    if (!this.runtimes.every((runtime, index) => same(runtime.track, song.tracks[index]))) return false;

    this.adopt(song).forEach(({ track, notes, audible }, index) => {
      const runtime = this.runtimes[index];
      // A chip that was not heard was not clocked: what its resamplers hold is from before it fell silent.
      if (audible && !runtime.audible) {
        runtime.decimatorLeft.reset();
        runtime.decimatorRight.reset();
        runtime.holdsLeft = 0;
      }
      runtime.track = track;
      runtime.notes = notes;
      runtime.audible = audible;
      runtime.matrix = this.matrixFor(track);
    });

    this.moveTo(frame, false);
    return true;
  }

  private createRuntime(
    track: Track,
    index: number,
    notes: SequencedNote[],
    audible: boolean,
    quality: QualityTier = "accurate",
    onRegisterWrite?: RendererOptions["onRegisterWrite"],
  ): TrackRuntime {
    const config = track.chipConfig;
    const chip: ChipCore = isAyConfig(config) ? new AyChip(config) : new SidChip(config);

    // The tap tees rather than replaces: the chip still receives every write, so
    // turning logging on cannot change what the render sounds like.
    const sink: RegisterSink = onRegisterWrite
      ? {
          write: (register, value) => {
            onRegisterWrite(index, register, value);
            chip.write(register, value);
          },
          reset: () => chip.reset(),
          fastForwardEnvelope: (voice, heldCycles, releasedCycles) =>
            (chip as Partial<Pick<RegisterSink, "fastForwardEnvelope">>).fastForwardEnvelope?.(voice, heldCycles, releasedCycles),
        }
      : chip;

    const driver: ChipDriver = isAyConfig(config) ? new AyDriver(sink, config) : new SidDriver(sink, config);
    const matrix = this.matrixFor(track);

    // A song file may clock a chip so slowly that it makes fewer samples than
    // the output takes: an AY runs at an eighth of its clock. The decimator
    // reduces a rate and refuses anything else, so every render path threw.
    // Such a chip's samples are repeated until there are at least twice as
    // many as the output needs.
    const hold = chip.internalRate >= this.sampleRate ? 1 : Math.ceil((2 * this.sampleRate) / chip.internalRate);

    return {
      track,
      chip,
      driver,
      decimatorLeft: new ChipDecimator(chip.internalRate * hold, this.sampleRate, quality),
      decimatorRight: new ChipDecimator(chip.internalRate * hold, this.sampleRate, quality),
      hold,
      holdsLeft: 0,
      heldLeft: 0,
      heldRight: 0,
      matrix,
      voices: Array.from({ length: VOICES_PER_CHIP }, () => ({
        note: null,
        startTick: 0,
        releaseTick: null,
      })),
      notes,
      cursor: 0,
      levels: new Float32Array(VOICES_PER_CHIP),
      audible,
    };
  }

  /** A track's per-voice channel gains. */
  private matrixFor(track: Track): Float64Array {
    const config = track.chipConfig;

    // An AY's stereo mode spreads its channels; a SID is mono per voice, so all
    // three sit wherever the track's pan puts them.
    const matrix = new Float64Array(6);
    if (isAyConfig(config)) {
      matrix.set(ayStereoMatrix(config.stereoMode));
    } else {
      const [left, right] = panGains(0);
      for (let voice = 0; voice < VOICES_PER_CHIP; voice++) {
        matrix[voice * 2] = left;
        matrix[voice * 2 + 1] = right;
      }
    }

    // The track's own pan then balances whatever the chip produced, normalised so
    // a centred track is unity rather than 0.707.
    const [panLeft, panRight] = panGains(track.pan);
    for (let voice = 0; voice < VOICES_PER_CHIP; voice++) {
      matrix[voice * 2] *= panLeft * Math.SQRT2;
      matrix[voice * 2 + 1] *= panRight * Math.SQRT2;
    }
    return matrix;
  }

  /** Driver warnings raised since the last `clearWarnings`. */
  get warnings(): readonly DriverWarning[] {
    return this.warningLog;
  }

  clearWarnings(): void {
    this.warningLog = [];
  }

  /**
   * Restart from a given frame.
   *
   * Chips are reset and the event layer is replayed without generating audio, so
   * envelopes and macros land where they would have. Noise registers and filter
   * state do not — a mid-song seek is a preview, and export always renders from
   * frame zero, which is why files are the canonical rendition.
   */
  seek(frame: number): void {
    this.moveTo(frame, true);
  }

  /**
   * Go to a frame. `fromPowerOn` is a seek: chips, resamplers and filters
   * start over. Without it they go on as they are, for a song taken by
   * `patch`, and only which notes are sounding is worked out again.
   */
  private moveTo(frame: number, fromPowerOn: boolean): void {
    const targetTick = Math.max(0, Math.floor(frame / this.samplesPerTick));

    for (const runtime of this.runtimes) {
      if (fromPowerOn) {
        runtime.driver.reset();
        runtime.decimatorLeft.reset();
        runtime.decimatorRight.reset();
        runtime.holdsLeft = 0;
      }
      runtime.cursor = 0;
      for (const voice of runtime.voices) {
        voice.note = null;
        voice.startTick = 0;
        voice.releaseTick = null;
      }
    }
    if (fromPowerOn) {
      this.blockerLeft.reset();
      this.blockerRight.reset();
    }

    // Replay the note bookkeeping only — no register writes, no chip cycles.
    for (let tick = 0; tick < targetTick; tick++) {
      for (const runtime of this.runtimes) {
        this.updateVoices(runtime, tick);
        this.advanceReleases(runtime);
      }
    }
    this.tick = targetTick;
    this.tickRemainder = 0;

    // What a tick's registers do not set: where each voice's note has brought
    // it. Without this a held SID note was struck again after every seek, and
    // every edit made while playing is one.
    for (const runtime of this.runtimes) runtime.driver.restore?.(this.voiceFrame(runtime, targetTick), this.frameRate);
  }

  /**
   * Where a row of the song falls, in engine ticks, with its swing. A function
   * of the row alone: nothing about it is carried from one chunk to the next.
   */
  private tickOfRow(row: number): number {
    return rowToTick(row, this.ticksPerRow, this.swing);
  }

  /** Assign a tick's notes to voices, tracking starts and releases. */
  private updateVoices(runtime: TrackRuntime, tick: number): void {
    const { voices, notes } = runtime;

    // Retire anything whose release tail has run out.
    for (const voice of voices) {
      if (voice.note === null || voice.releaseTick === null) continue;
      if (voice.releaseTick > releaseTailTicks(voice.note.instrument, runtime.track.chipConfig)) {
        voice.note = null;
        voice.releaseTick = null;
      }
    }

    // Start any note whose time has come. Notes are sorted, so the cursor only
    // moves forward.
    while (runtime.cursor < notes.length) {
      const note = notes[runtime.cursor];
      const startTick = Math.round(this.tickOfRow(note.startRow));
      if (startTick > tick) break;
      runtime.cursor++;
      const voice = voices[note.voice] ?? voices[0];
      voice.note = note;
      voice.startTick = startTick;
      voice.releaseTick = null;
    }

    // Gate off anything past its end row - but never in the tick that started
    // it. Where a row is shorter than a tick, a note one row long begins and
    // ends on the same one; released there, a SID voice's gate never rose and
    // the note was silent. Every note that gets a voice holds it for a tick.
    for (const voice of voices) {
      if (voice.note === null || voice.releaseTick !== null) continue;
      const endTick = Math.max(Math.round(this.tickOfRow(voice.note.endRow)), voice.startTick + 1);
      if (tick >= endTick) voice.releaseTick = 0;
    }
  }

  private advanceReleases(runtime: TrackRuntime): void {
    for (const voice of runtime.voices) {
      if (voice.releaseTick !== null) voice.releaseTick++;
    }
  }

  /** The driver's view of a track's voices at a tick. */
  private voiceFrame(runtime: TrackRuntime, tick: number): (VoiceNote | null)[] {
    return runtime.voices.map((voice) => {
      if (voice.note === null) return null;
      return {
        pitch: voice.note.pitch,
        velocity: voice.note.velocity,
        instrument: voice.note.instrument,
        tick: Math.max(0, tick - voice.startTick),
        releaseTick: voice.releaseTick,
        // Over the whole note, so that it is at the next note's pitch as that note starts.
        ...(voice.note.slideSemitones !== undefined
          ? { slide: { semitones: voice.note.slideSemitones, ticks: Math.round(this.tickOfRow(voice.note.endRow)) - voice.startTick } }
          : {}),
      };
    });
  }

  /** Build the driver's view of a tick and write registers. */
  private applyTick(runtime: TrackRuntime, tick: number): void {
    const frame = this.voiceFrame(runtime, tick);

    runtime.driver.applyFrame(frame, this.frameRate, this.voicesToPrepare(runtime, tick));
    if (runtime.driver.warnings.length > 0) {
      this.warningLog.push(...runtime.driver.warnings);
    }
  }

  /**
   * The voices a note is about to start on, which a SID driver prepares for it.
   *
   * A voice is prepared for the `PREPARE_TICKS` before its next note. A note
   * still held on it gives up those ticks, but never more than it has already
   * had: a note of two or three ticks keeps the first half of itself, at the
   * cost of the next one being prepared for a shorter time.
   */
  private voicesToPrepare(runtime: TrackRuntime, tick: number): boolean[] | undefined {
    if (runtime.track.chip !== "sid") return undefined;

    const preparing = runtime.voices.map(() => false);
    // Past the cursor every note starts after this tick, soonest first.
    for (let index = runtime.cursor; index < runtime.notes.length; index++) {
      const note = runtime.notes[index];
      const wait = Math.round(this.tickOfRow(note.startRow)) - tick;
      if (wait > PREPARE_TICKS) break;
      const voiceIndex = runtime.voices[note.voice] ? note.voice : 0;
      const voice = runtime.voices[voiceIndex];
      const held = voice.note !== null && voice.releaseTick === null;
      if (!held || tick - voice.startTick >= wait) preparing[voiceIndex] = true;
    }
    return preparing;
  }

  /**
   * Render the next `frames` samples.
   *
   * Continues from the current position; call `seek` to move.
   */
  render(frames: number): RenderBlock {
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    const trackPeaks = new Array<number>(this.runtimes.length).fill(0);

    const trackLeft = new Float32Array(frames);
    const trackRight = new Float32Array(frames);

    // Captured once: every track must start this block from the same tick, so
    // the loop below must not read a value an earlier track has already advanced.
    const startTick = this.tick;
    const startRemainder = this.tickRemainder;
    let endTick = startTick;
    let endRemainder = startRemainder;

    for (let index = 0; index < this.runtimes.length; index++) {
      const runtime = this.runtimes[index];
      trackLeft.fill(0);
      trackRight.fill(0);

      let tick = startTick;
      let remainder = startRemainder;
      let written = 0;

      while (written < frames) {
        if (remainder <= 0) {
          this.updateVoices(runtime, tick);
          this.applyTick(runtime, tick);
          this.advanceReleases(runtime);
          tick++;
          remainder += this.samplesPerTick;
        }

        const wanted = Math.min(frames - written, Math.ceil(remainder));
        /*
         * A track that will not be heard, muted or outside a solo, keeps time
         * and has its registers written, so warnings and register logs are
         * what they would be. Its chip is not clocked: the samples were made,
         * resampled and thrown away, and a stem export, which renders the
         * song once per track with the others silent, clocked every chip for
         * every file.
         */
        if (!runtime.audible) {
          written += wanted;
          remainder -= wanted;
          continue;
        }
        let produced = 0;
        // A chip slower than the output: each of its samples goes in `hold`
        // times. What is left of a sample when this block is full is carried
        // to the next, so a render in chunks is the render in one pass.
        while (runtime.hold > 1 && produced < wanted) {
          if (runtime.holdsLeft === 0) {
            runtime.chip.tick(runtime.levels);
            runtime.heldLeft = 0;
            runtime.heldRight = 0;
            for (let voice = 0; voice < VOICES_PER_CHIP; voice++) {
              const level = runtime.levels[voice];
              runtime.heldLeft += level * runtime.matrix[voice * 2];
              runtime.heldRight += level * runtime.matrix[voice * 2 + 1];
            }
            runtime.holdsLeft = runtime.hold;
          }
          runtime.holdsLeft--;
          runtime.decimatorLeft.push(runtime.heldLeft);
          runtime.decimatorRight.push(runtime.heldRight);

          const sampleLeft = runtime.decimatorLeft.read();
          const sampleRight = runtime.decimatorRight.read();
          if (sampleLeft === null || sampleRight === null) continue;

          trackLeft[written + produced] = sampleLeft;
          trackRight[written + produced] = sampleRight;
          produced++;
        }
        while (produced < wanted) {
          runtime.chip.tick(runtime.levels);
          let mixLeft = 0;
          let mixRight = 0;
          for (let voice = 0; voice < VOICES_PER_CHIP; voice++) {
            const level = runtime.levels[voice];
            mixLeft += level * runtime.matrix[voice * 2];
            mixRight += level * runtime.matrix[voice * 2 + 1];
          }
          runtime.decimatorLeft.push(mixLeft);
          runtime.decimatorRight.push(mixRight);

          const sampleLeft = runtime.decimatorLeft.read();
          const sampleRight = runtime.decimatorRight.read();
          if (sampleLeft === null || sampleRight === null) continue;

          trackLeft[written + produced] = sampleLeft;
          trackRight[written + produced] = sampleRight;
          produced++;
        }

        written += produced;
        remainder -= produced;
      }

      if (runtime.audible) {
        const gain = runtime.track.volume * this.masterVolume;
        mixMonoInto(left, right, trackLeft, gain, 0);
        mixMonoInto(left, right, trackRight, 0, gain);
        trackPeaks[index] = Math.max(peakLevel(trackLeft), peakLevel(trackRight));
      }

      // Every track consumes the same number of ticks for the same frame count,
      // so any of them can supply the renderer's new position.
      endTick = tick;
      endRemainder = remainder;
    }

    if (this.runtimes.length === 0) {
      // A song with no tracks still has to advance its clock, or playback would
      // never reach the end.
      const consumed = startRemainder - frames;
      endTick = startTick + Math.max(0, Math.ceil(-consumed / this.samplesPerTick));
      endRemainder = 0;
    }

    this.tick = endTick;
    this.tickRemainder = endRemainder;

    this.blockerLeft.processBuffer(left);
    this.blockerRight.processBuffer(right);
    if (this.limiter) {
      applySoftLimiter(left);
      applySoftLimiter(right);
    }

    return { left, right, trackPeaks };
  }

  /**
   * Advance one engine tick's register writes without generating any audio.
   *
   * The chips still receive the writes but are never clocked, so a whole song's
   * register stream costs a few thousand iterations rather than a few hundred
   * million. Pair it with `onRegisterWrite` to capture that stream.
   *
   * This shares `updateVoices`/`applyTick` with `render`, deliberately: a
   * logger that re-derived voice allocation would drift from playback the first
   * time either changed, and a VGM file that disagrees with the preview is
   * worse than no VGM file.
   */
  tickRegisters(): void {
    for (const runtime of this.runtimes) {
      this.updateVoices(runtime, this.tick);
      this.applyTick(runtime, this.tick);
      this.advanceReleases(runtime);
    }
    this.tick++;
  }

  /** True once the song and its release tail have been fully rendered. */
  get finished(): boolean {
    return this.tick >= this.totalTicks;
  }
}

/**
 * Render a whole song in one pass.
 *
 * Used by export, and by tests that need the canonical rendition to compare
 * chunked playback against.
 */
export function renderSongToBuffers(song: Song, options: RendererOptions): RenderBlock {
  const renderer = new SongRenderer(song, options);
  return renderer.render(renderer.totalFrames);
}
