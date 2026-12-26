import { peakLevel, rmsLevel } from "@/core/lib/audio/mix";
import { makeClip, makeNote, makePattern, makeSong, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { audibleSong, ayTrack, sidTrack, twoChipSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { AY_PRESETS, findPreset, SID_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import type { AyInstrument, SidInstrument } from "@/tools/chiptune/lib/types";
import { audibleTrackIds, sequenceSong, sequenceTrack } from "../sequencer";
import { renderSongToBuffers, SongRenderer } from "../renderer";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";

const SAMPLE_RATE = 24000; // low, to keep test renders quick
/** At 240 bpm and four rows a beat, as the songs built here are: 16 rows a second. */
const SAMPLES_PER_ROW = SAMPLE_RATE / 16;

beforeEach(resetTestIds);

describe("sequenceSong", () => {
  it("expands a clip into absolute notes", () => {
    const song = audibleSong();
    const sequenced = sequenceSong(song);

    expect(sequenced.tracks).toHaveLength(1);
    expect(sequenced.tracks[0].notes).toHaveLength(4);
    expect(sequenced.tracks[0].notes.map((note) => note.startRow)).toEqual([0, 2, 4, 6]);
  });

  it("repeats a looping clip across every pass", () => {
    const song = audibleSong({ loopMode: "untilNext", lengthBars: 2 });
    const sequenced = sequenceSong(song);

    // A 2-bar song at 16 rows a bar is 32 rows, so an 8-row pattern tiles four times.
    expect(sequenced.tracks[0].notes).toHaveLength(16);
    expect(sequenced.tracks[0].notes[15].startRow).toBe(30);
  });

  it("gives every repetition a distinct id so voice allocation can tell them apart", () => {
    const sequenced = sequenceSong(audibleSong({ loopMode: "untilNext", lengthBars: 2 }));
    const ids = sequenced.tracks[0].notes.map((note) => note.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps a link back to the pattern note for the Issues panel", () => {
    const sequenced = sequenceSong(audibleSong({ loopMode: "untilNext", lengthBars: 2 }));

    for (const note of sequenced.tracks[0].notes) {
      expect(["n1", "n2", "n3", "n4"]).toContain(note.sourceNoteId);
    }
  });

  it("cuts a note at the pattern boundary so it retriggers on the next pass", () => {
    const instrument = AY_PRESETS[0];
    const pattern = makePattern({
      lengthRows: 4,
      // Deliberately longer than the pattern.
      notes: [makeNote({ id: "long", startRow: 2, lengthRows: 8, instrumentId: instrument.id })],
    });
    const song = makeSong({
      lengthBars: 1,
      tracks: [ayTrack({ clips: [makeClip(pattern.id, { startRow: 0, loopMode: "untilNext" })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [instrument.id]: instrument },
    });

    const notes = sequenceSong(song).tracks[0].notes;

    for (const note of notes) {
      expect(note.endRow - note.startRow).toBeLessThanOrEqual(4);
    }
    expect(notes.length).toBeGreaterThan(1);
  });

  it("applies a clip's transposition", () => {
    const song = audibleSong();
    song.tracks[0].clips[0].transposeSemitones = 12;

    expect(sequenceSong(song).tracks[0].notes[0].pitch).toBe(72);
  });

  it("falls back to a default instrument rather than dropping a note", () => {
    const song = audibleSong();
    song.instruments = {};
    for (const note of Object.values(song.patterns)[0].notes) {
      note.instrumentId = "deleted-instrument";
    }

    const notes = sequenceSong(song).tracks[0].notes;

    expect(notes).toHaveLength(4);
    expect(notes[0].instrument.chip).toBe("ay");
  });

  it("reports notes that could not be given a voice", () => {
    const instrument = AY_PRESETS[0];
    const pattern = makePattern({
      lengthRows: 4,
      notes: [60, 64, 67, 72].map((pitch, index) =>
        makeNote({ id: `c${index}`, startRow: 0, lengthRows: 4, pitch, instrumentId: instrument.id }),
      ),
    });
    const song = makeSong({
      tracks: [ayTrack({ clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [instrument.id]: instrument },
    });

    const track = sequenceSong(song).tracks[0];

    expect(track.notes).toHaveLength(3);
    expect(track.droppedNoteIds).toHaveLength(1);
  });

  it("sorts notes by start row", () => {
    const sequenced = sequenceTrack(audibleSong(), audibleSong().tracks[0], 32);
    const rows = sequenced.notes.map((note) => note.startRow);

    expect([...rows].sort((a, b) => a - b)).toEqual(rows);
  });

  it("skips an empty pattern without error", () => {
    const pattern = makePattern({ lengthRows: 8, notes: [] });
    const song = makeSong({
      tracks: [ayTrack({ clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
    });

    expect(sequenceSong(song).tracks[0].notes).toEqual([]);
  });
});

describe("audibleTrackIds", () => {
  it("includes every unmuted track when nothing is soloed", () => {
    const song = twoChipSong();

    expect(audibleTrackIds(song)).toEqual(new Set(["lead", "bass"]));
  });

  it("excludes muted tracks", () => {
    const song = twoChipSong();
    song.tracks[0].muted = true;

    expect(audibleTrackIds(song)).toEqual(new Set(["bass"]));
  });

  it("silences everything that is not soloed once anything is", () => {
    const song = twoChipSong();
    song.tracks[1].soloed = true;

    expect(audibleTrackIds(song)).toEqual(new Set(["bass"]));
  });

  it("lets mute win over solo on the same track", () => {
    const song = twoChipSong();
    song.tracks[1].soloed = true;
    song.tracks[1].muted = true;

    expect(audibleTrackIds(song)).toEqual(new Set());
  });
});

describe("SongRenderer — output", () => {
  it("renders audible audio for a song with notes", () => {
    const block = renderSongToBuffers(audibleSong(), { sampleRate: SAMPLE_RATE });

    expect(rmsLevel(block.left)).toBeGreaterThan(0.01);
    expect(rmsLevel(block.right)).toBeGreaterThan(0.01);
  });

  it("renders silence for a song with no notes", () => {
    const block = renderSongToBuffers(makeSong({ lengthBars: 1 }), { sampleRate: SAMPLE_RATE });

    expect(peakLevel(block.left)).toBe(0);
  });

  it("never exceeds full scale", () => {
    const block = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });

    expect(peakLevel(block.left)).toBeLessThanOrEqual(1);
    expect(peakLevel(block.right)).toBeLessThanOrEqual(1);
  });

  it("plays both chips together", () => {
    const block = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });

    expect(rmsLevel(block.left)).toBeGreaterThan(0.01);
  });

  it("sizes the render from the song length plus a release tail", () => {
    const song = audibleSong({ lengthBars: 1 });
    const renderer = new SongRenderer(song, { sampleRate: SAMPLE_RATE });

    const rows = resolveSongEndRow(song);
    const minimumFrames = (rows * renderer.ticksPerRow * SAMPLE_RATE) / renderer.frameRate;
    expect(renderer.totalFrames).toBeGreaterThan(minimumFrames);
  });

  it("reports a peak per track for the meters", () => {
    const block = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });

    expect(block.trackPeaks).toHaveLength(2);
    for (const peak of block.trackPeaks) expect(peak).toBeGreaterThan(0);
  });
});

describe("SongRenderer — mute, solo and stems", () => {
  it("silences a muted track", () => {
    const song = twoChipSong();
    song.tracks[0].muted = true;
    song.tracks[1].muted = true;

    expect(peakLevel(renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).left)).toBe(0);
  });

  it("changes the output when a track is muted", () => {
    const full = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });
    const song = twoChipSong();
    song.tracks[0].muted = true;
    const partial = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE });

    expect(rmsLevel(partial.left)).toBeLessThan(rmsLevel(full.left));
    expect(rmsLevel(partial.left)).toBeGreaterThan(0);
  });

  it("renders one track alone for stem export", () => {
    const stem = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE, soloTrackId: "bass" });

    expect(rmsLevel(stem.left)).toBeGreaterThan(0);
    expect(stem.trackPeaks[0]).toBe(0);
    expect(stem.trackPeaks[1]).toBeGreaterThan(0);
  });

  /*
   * "One file per track" is what a stems export says it writes. A stem was
   * that track among the tracks the mix lets through, so a muted track's file
   * was silence, and with one track soloed every other track's file was.
   * Mute and solo are for listening; a stem is the track.
   */
  it("renders a muted track's stem, which is that track and not the mix", () => {
    const song = twoChipSong();
    song.tracks[1].muted = true;

    const stem = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE, soloTrackId: "bass" });

    expect(peakLevel(stem.left)).toBeGreaterThan(0.01);
    expect(stem.trackPeaks[0]).toBe(0);
  });

  it("renders the stem of a track while another one is soloed", () => {
    const song = twoChipSong();
    song.tracks[0].soloed = true;

    const stem = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE, soloTrackId: "bass" });

    expect(peakLevel(stem.left)).toBeGreaterThan(0.01);
    expect(stem.trackPeaks[0]).toBe(0);
  });

  it("still leaves a muted track out of the mix", () => {
    const song = twoChipSong();
    song.tracks[1].muted = true;

    expect(renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).trackPeaks[1]).toBe(0);
  });

  it("scales by track volume", () => {
    const quiet = twoChipSong();
    for (const track of quiet.tracks) track.volume = 0.25;

    expect(peakLevel(renderSongToBuffers(quiet, { sampleRate: SAMPLE_RATE }).left)).toBeLessThan(
      peakLevel(renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE }).left),
    );
  });

  it("scales by master volume", () => {
    const song = twoChipSong();
    song.master.volume = 0.2;

    expect(peakLevel(renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).left)).toBeLessThan(
      peakLevel(renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE }).left),
    );
  });

  it("puts an AY's first voice hard left in ABC mode, which is why mono is the default", () => {
    const song = audibleSong();
    const config = song.tracks[0].chipConfig;
    if (config.kind === "ay") config.stereoMode = "abc";

    const block = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE });

    // Voice allocation keeps this monophonic line on voice 0, and ABC puts voice
    // 0 hard left — so the whole melody arrives in one ear.
    expect(rmsLevel(block.left)).toBeGreaterThan(0.01);
    expect(rmsLevel(block.right)).toBe(0);
  });

  it("pans a track", () => {
    const song = audibleSong();
    song.tracks[0].pan = -1;
    const block = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE });

    expect(rmsLevel(block.left)).toBeGreaterThan(rmsLevel(block.right) * 2);
  });
});

describe("SongRenderer — chunk invariance", () => {
  /**
   * The property that makes chunked playback safe: every piece of state that has
   * to survive a boundary — accumulators, LFSRs, envelope counters, filter state
   * and the decimator's FIR history — is carried correctly.
   */
  it.each([64, 257, 1000])("renders identically in chunks of %i", (chunkSize) => {
    const frames = 6000;

    const whole = new SongRenderer(twoChipSong(), { sampleRate: SAMPLE_RATE }).render(frames);

    const chunked = new SongRenderer(twoChipSong(), { sampleRate: SAMPLE_RATE });
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    let written = 0;
    while (written < frames) {
      const size = Math.min(chunkSize, frames - written);
      const block = chunked.render(size);
      left.set(block.left, written);
      right.set(block.right, written);
      written += size;
    }

    expect(Array.from(left)).toEqual(Array.from(whole.left));
    expect(Array.from(right)).toEqual(Array.from(whole.right));
  });

  it("renders the same song identically twice", () => {
    const once = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });
    const twice = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });

    expect(Array.from(once.left)).toEqual(Array.from(twice.left));
  });
});

/** One SID track playing `notes` on its first voice, with `instrument`. */
function sidVoiceSong(instrument: SidInstrument, notes: Array<{ startRow: number; lengthRows: number; pitch?: number }>, lengthRows = 16) {
  const pattern = makePattern({
    lengthRows,
    notes: notes.map((entry, index) =>
      makeNote({ id: `n${index}`, pitch: 60, ...entry, instrumentId: instrument.id, voiceLock: 0 }),
    ),
  });
  return makeSong({
    // 16 rows a second: a row is 62.5 ms, and 1,500 samples at the test rate.
    tempo: { bpm: 240, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
    tracks: [sidTrack({ id: "sid", clips: [makeClip(pattern.id, { startRow: 0 })] })],
    patterns: { [pattern.id]: pattern },
    instruments: { [instrument.id]: instrument },
  });
}

/*
 * A song's swing was stored, validated and written by every exporter, and the
 * renderer took no notice of it: a song with swing set played straight.
 */
describe("SongRenderer — swing", () => {
  const TICK = SAMPLE_RATE / 50;
  const lead = { ...(SID_PRESETS[0] as SidInstrument), id: "lead", adsr: { attack: 0, decay: 0, sustain: 15, release: 0 } };
  /** 150 BPM at four rows a beat: a row is 100 ms, five steps of the chips. */
  const at = (swing: number, notes: Array<{ startRow: number; lengthRows: number }>) => ({
    ...sidVoiceSong(lead, notes, 16),
    tempo: { bpm: 150, rowsPerBeat: 4, beatsPerBar: 4, swing },
  });
  const render = (swing: number, notes: Array<{ startRow: number; lengthRows: number }>, ticks = 20) =>
    new SongRenderer(at(swing, notes), { sampleRate: SAMPLE_RATE }).render(ticks * TICK).left;
  const sounding = (audio: Float32Array, fromTick: number, toTick: number) => peakLevel(audio.subarray(fromTick * TICK, toTick * TICK));

  it("starts a note on every second row late, by the swing's share of half a row", () => {
    // At 0.8 the delay is two steps: row 1 starts at step 7, not 5.
    const straight = render(0, [{ startRow: 1, lengthRows: 1 }]);
    const swung = render(0.8, [{ startRow: 1, lengthRows: 1 }]);

    expect(sounding(straight, 5, 7)).toBeGreaterThan(0.05);
    expect(sounding(swung, 0, 7)).toBeLessThan(0.01);
    expect(sounding(swung, 7, 10)).toBeGreaterThan(0.05);
  });

  it("ends that row where it ended, so the next one starts on time", () => {
    const swung = render(0.8, [
      { startRow: 1, lengthRows: 1 },
      { startRow: 2, lengthRows: 1 },
    ]);
    const straight = render(0, [{ startRow: 2, lengthRows: 1 }]);

    // Row 2 is a first row of its pair: it starts at step 10 either way, and is longer for the swing.
    expect(sounding(swung, 10, 15)).toBeGreaterThan(0.05);
    expect(sounding(straight, 10, 15)).toBeGreaterThan(0.05);
    expect(sounding(swung, 15, 17)).toBeGreaterThan(0.05);
    expect(sounding(straight, 16, 18)).toBeLessThan(0.01);
  });

  it("leaves a song with no swing as it was", () => {
    const first = render(0, [{ startRow: 1, lengthRows: 2 }]);

    expect(sounding(first, 0, 5)).toBeLessThan(0.01);
    expect(sounding(first, 5, 15)).toBeGreaterThan(0.05);
    expect(sounding(first, 16, 18)).toBeLessThan(0.01);
  });

  it("is as long as it was: a pair of rows takes the time two rows take", () => {
    const straight = new SongRenderer({ ...twoChipSong(), tempo: { ...twoChipSong().tempo, swing: 0 } }, { sampleRate: SAMPLE_RATE });
    const swung = new SongRenderer({ ...twoChipSong(), tempo: { ...twoChipSong().tempo, swing: 0.7 } }, { sampleRate: SAMPLE_RATE });

    expect(swung.totalFrames).toBe(straight.totalFrames);
    expect(swung.ticksPerRow).toBe(straight.ticksPerRow);
  });

  /*
   * The property chunked playback rests on, held with swing in the song: the
   * place of a row is worked out from the row alone, never carried across a
   * chunk's edge. Half a second with a note on each of the late rows, in
   * 200 ms chunks and in the odd sizes the other test uses.
   */
  it.each([SAMPLE_RATE / 5, 257, 1000])("renders a song with swing identically in chunks of %i", (chunkSize) => {
    const frames = 25 * TICK;
    // At 0.6 the late rows start a step and a half after their place: steps 7 and 17.
    const song = () =>
      at(0.6, [
        { startRow: 1, lengthRows: 1 },
        { startRow: 2, lengthRows: 1 },
        { startRow: 3, lengthRows: 2 },
      ]);

    const whole = new SongRenderer(song(), { sampleRate: SAMPLE_RATE }).render(frames);
    const chunked = new SongRenderer(song(), { sampleRate: SAMPLE_RATE });
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    for (let written = 0; written < frames; ) {
      const block = chunked.render(Math.min(chunkSize, frames - written));
      left.set(block.left, written);
      right.set(block.right, written);
      written += block.left.length;
    }

    // The song is one whose swing is heard: its first note starts at step 7.
    expect(sounding(whole.left, 0, 7)).toBeLessThan(0.01);
    expect(sounding(whole.left, 7, 10)).toBeGreaterThan(0.05);
    expect(Array.from(left)).toEqual(Array.from(whole.left));
    expect(Array.from(right)).toEqual(Array.from(whole.right));
  });

  it("lands in the same place after a seek as a render from the start", () => {
    const frames = SAMPLE_RATE / 2;
    const song = at(0.8, [
      { startRow: 1, lengthRows: 2 },
      { startRow: 3, lengthRows: 1 },
    ]);
    const through = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    through.render(frames);
    const sought = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    sought.seek(frames);

    // Row 3 starts at step 17 with this swing, and half a second is step 25: both are past it, in its release.
    expect(sounding(through.render(10 * TICK).left, 0, 10)).toBeCloseTo(sounding(sought.render(10 * TICK).left, 0, 10), 2);
  });
});

/*
 * The chips are driven fifty times a second. At 300 BPM with 16 rows to the
 * beat a row lasts 12.5 ms, shorter than that 20 ms step, so a note one row
 * long can begin and end on the same step. Its gate was lowered in the step
 * that raised it: a SID voice never sounded at all. An AY voice did, for its
 * one step, which is what a SID voice does now.
 */
describe("SongRenderer — a note shorter than the step the chips are driven at", () => {
  const lead = { ...(SID_PRESETS[0] as SidInstrument), id: "lead", adsr: { attack: 0, decay: 0, sustain: 15, release: 0 } };
  const fast = (notes: Array<{ startRow: number; lengthRows: number }>) => ({
    ...sidVoiceSong(lead, notes, 16),
    tempo: { bpm: 300, rowsPerBeat: 16, beatsPerBar: 4, swing: 0 },
  });

  it("is heard on a SID voice, where it began and ended on one step", () => {
    // Row 1 begins at 12.5 ms and ends at 25: both round to the step at 20 ms.
    const renderer = new SongRenderer(fast([{ startRow: 1, lengthRows: 1 }]), { sampleRate: SAMPLE_RATE });
    expect(Math.round(1 * renderer.ticksPerRow)).toBe(Math.round(2 * renderer.ticksPerRow));

    expect(peakLevel(renderer.render(SAMPLE_RATE / 5).left)).toBeGreaterThan(0.05);
  });

  it("is held for one step and no longer", () => {
    const TICK = SAMPLE_RATE / 50;
    const audio = new SongRenderer(fast([{ startRow: 1, lengthRows: 1 }]), { sampleRate: SAMPLE_RATE }).render(SAMPLE_RATE / 5).left;

    // Sounding in its step, which starts at 20 ms; gone two steps later, its release being the fastest there is.
    expect(peakLevel(audio.subarray(TICK, 2 * TICK))).toBeGreaterThan(0.05);
    expect(peakLevel(audio.subarray(4 * TICK, 5 * TICK))).toBeLessThan(0.01);
  });

  it("leaves a note of ordinary length ending where it did", () => {
    const TICK = SAMPLE_RATE / 50;
    // Eight rows are five steps here: 100 ms.
    const audio = new SongRenderer(fast([{ startRow: 0, lengthRows: 8 }]), { sampleRate: SAMPLE_RATE }).render(SAMPLE_RATE / 5).left;

    expect(peakLevel(audio.subarray(4 * TICK, 5 * TICK))).toBeGreaterThan(0.05);
    expect(peakLevel(audio.subarray(7 * TICK, 8 * TICK))).toBeLessThan(0.01);
  });
});

/*
 * A song file may give a chip any clock from 100 kHz to 8 MHz. An AY runs at
 * an eighth of its clock, so below about 384 kHz it produces fewer samples a
 * second than the output takes, and the resampler, built to reduce a rate,
 * refused: playback, export, the register dump and audition all threw. The
 * chip's level is now held between its samples, as its output pin holds it.
 */
describe("SongRenderer — a chip slower than the output", () => {
  /** A-4 for half a second on an AY at this clock. */
  function slowSong(clockHz: number) {
    // A steady square at a steady level: no vibrato, arpeggio or pitch slide to move the divider.
    const still = { steps: [], loopStart: null, releaseStart: null };
    const instrument: AyInstrument = {
      ...(AY_PRESETS[0] as AyInstrument),
      id: "plain",
      volume: { steps: [15], loopStart: 0, releaseStart: null },
      arpeggio: still,
      pitch: still,
      vibrato: { depthCents: 0, rateHz: 0, delayTicks: 0 },
    };
    const pattern = makePattern({ lengthRows: 16, notes: [makeNote({ id: "n", startRow: 0, lengthRows: 8, pitch: 69, instrumentId: instrument.id })] });
    return makeSong({
      tempo: { bpm: 240, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
      tracks: [ayTrack({ id: "ay", chipConfig: { kind: "ay", variant: "ay-3-8910", clockHz, stereoMode: "mono" }, clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [instrument.id]: instrument },
    });
  }

  /** The pitch of a steady tone, from the spacing of its upward zero crossings. */
  function pitchOf(audio: Float32Array, sampleRate: number): number {
    const mean = audio.reduce((total, sample) => total + sample, 0) / audio.length;
    const crossings: number[] = [];
    for (let index = 1; index < audio.length; index++) {
      if (audio[index - 1] - mean < 0 && audio[index] - mean >= 0) crossings.push(index);
    }
    return ((crossings.length - 1) * sampleRate) / (crossings[crossings.length - 1] - crossings[0]);
  }

  // 250 kHz gives 31,250 chip samples a second, and 100 kHz, the lowest a file may give, 12,500.
  it.each([250_000, 100_000])("plays its note in tune at a clock of %i Hz, where it threw", (clockHz) => {
    const sampleRate = 48_000;
    const renderer = new SongRenderer(slowSong(clockHz), { sampleRate });

    const audio = renderer.render(sampleRate / 2).left;

    // What the chip itself can make of 440 Hz at this clock, its divider being whole.
    const divider = Math.round(clockHz / (16 * 440));
    const played = clockHz / (16 * divider);
    expect(peakLevel(audio)).toBeGreaterThan(0.05);
    expect(pitchOf(audio.subarray(2400, 21_600), sampleRate)).toBeCloseTo(played, 0);
  });

  it("renders the same in chunks as in one pass", () => {
    const sampleRate = 48_000;
    const whole = new SongRenderer(slowSong(250_000), { sampleRate }).render(9600);
    const chunked = new SongRenderer(slowSong(250_000), { sampleRate });
    const left = new Float32Array(9600);
    for (let written = 0; written < 9600; ) {
      const block = chunked.render(Math.min(257, 9600 - written));
      left.set(block.left, written);
      written += block.left.length;
    }

    expect(Array.from(left)).toEqual(Array.from(whole.left));
  });

  it("starts over cleanly after a seek", () => {
    const sampleRate = 48_000;
    const renderer = new SongRenderer(slowSong(250_000), { sampleRate });
    const first = Array.from(renderer.render(4800).left);

    renderer.render(333);
    renderer.seek(0);

    expect(Array.from(renderer.render(4800).left)).toEqual(first);
  });

  // The ordinary case, a chip faster than the output, as it was before: taken from the renderer as it stood.
  it("leaves every chip that is faster than the output sample for sample as it was", () => {
    const { left, right } = new SongRenderer(twoChipSong(), { sampleRate: SAMPLE_RATE }).render(12_000);

    let sum = 0;
    for (let index = 0; index < left.length; index++) {
      sum = (sum * 31 + Math.round(left[index] * 1e6) + 7 * Math.round(right[index] * 1e6)) | 0;
    }
    expect(sum).toBe(-515535608);
  });
});

/*
 * A track that will not be heard, muted or outside a solo, had its chip
 * clocked and resampled all the same and the result thrown away. A stem
 * export renders the song once for each track with the others silent, so a
 * song of N tracks clocked N chips N times over for N files. The chip of a
 * silent track is no longer clocked; its registers are still written, so
 * warnings and register logs are what they were.
 */
describe("SongRenderer — a track that is not heard", () => {
  const checksum = (left: Float32Array, right: Float32Array) => {
    let sum = 0;
    for (let index = 0; index < left.length; index++) sum = (sum * 31 + Math.round(left[index] * 1e6) + 7 * Math.round(right[index] * 1e6)) | 0;
    return sum;
  };
  const muting = (index: number) => {
    const song = twoChipSong();
    return { ...song, tracks: song.tracks.map((track, at) => ({ ...track, muted: at === index })) };
  };

  // Taken from the renderer while it still clocked every chip.
  it.each([
    [0, -573910944],
    [1, 1413556824],
  ])("leaves the stem of track %i sample for sample as it was", (index, expected) => {
    const song = twoChipSong();
    const stem = new SongRenderer(song, { sampleRate: SAMPLE_RATE, soloTrackId: song.tracks[index].id }).render(12_000);

    expect(checksum(stem.left, stem.right)).toBe(expected);
  });

  it.each([
    [0, 1413556824],
    [1, -573910944],
  ])("leaves the mix with track %i muted sample for sample as it was", (index, expected) => {
    const mix = new SongRenderer(muting(index), { sampleRate: SAMPLE_RATE }).render(12_000);

    expect(checksum(mix.left, mix.right)).toBe(expected);
  });

  it("still writes the silent track's registers, tick for tick", () => {
    const writesOf = (song: ReturnType<typeof twoChipSong>) => {
      const writes: string[] = [];
      new SongRenderer(song, { sampleRate: SAMPLE_RATE, onRegisterWrite: (track, register, value) => writes.push(`${track}:${register}=${value}`) }).render(12_000);
      return writes;
    };

    const muted = writesOf(muting(1));

    expect(muted.filter((write) => write.startsWith("1:")).length).toBeGreaterThan(0);
    expect(muted).toEqual(writesOf(twoChipSong()));
  });

  it("does not clock the silent track's chip", () => {
    const song = twoChipSong();
    const ticks = [0, 0];
    const counting = (index: number) => {
      const renderer = new SongRenderer(song, { sampleRate: SAMPLE_RATE, soloTrackId: song.tracks[index].id });
      // Each track's chip, as the renderer holds it.
      const runtimes = (renderer as unknown as { runtimes: Array<{ chip: { tick(out: Float32Array): void } }> }).runtimes;
      runtimes.forEach((runtime, at) => {
        const tick = runtime.chip.tick.bind(runtime.chip);
        runtime.chip.tick = (out) => {
          ticks[at] += 1;
          tick(out);
        };
      });
      renderer.render(2400);
    };

    counting(0);

    expect(ticks[0]).toBeGreaterThan(0);
    expect(ticks[1]).toBe(0);
  });

  it("keeps the song's clock, so the position after a block is the same with or without it", () => {
    const heard = new SongRenderer(twoChipSong(), { sampleRate: SAMPLE_RATE });
    const silent = new SongRenderer(muting(0), { sampleRate: SAMPLE_RATE });

    for (const frames of [64, 257, 1000, 333]) {
      heard.render(frames);
      silent.render(frames);
    }

    expect((silent as unknown as { tick: number }).tick).toBe((heard as unknown as { tick: number }).tick);
    expect((silent as unknown as { tickRemainder: number }).tickRemainder).toBeCloseTo((heard as unknown as { tickRemainder: number }).tickRemainder, 9);
  });
});

/*
 * A seek resets the chips and works out again which notes are sounding. A SID
 * voice's level is in its envelope, which the reset put back to nothing, and
 * the next tick then raised the gate on it: a note held across the seek was
 * struck again, one that had died away sounded again, and one that had been
 * let go, its tail still ringing, was silent. Every edit made while playing
 * is a seek, so a fader dragged during playback did this five times a second.
 * The envelope is now put where the note has brought it.
 */
describe("SongRenderer — a seek into a SID note", () => {
  const TICK = SAMPLE_RATE / 50;
  /** What is heard from a row on, for a tenth of a second: after a seek there, and played straight through to there. */
  function heardFrom(song: ReturnType<typeof sidVoiceSong>, row: number) {
    const frame = row * SAMPLES_PER_ROW;
    const sought = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    sought.seek(frame);
    const through = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    through.render(frame);
    return { sought: sought.render(5 * TICK).left, through: through.render(5 * TICK).left };
  }

  it("does not strike again a note that has died away", () => {
    // Struck, and gone within a few hundredths of a second, though the key stays down.
    const pluck = { ...(SID_PRESETS[0] as SidInstrument), id: "pluck", adsr: { attack: 0, decay: 2, sustain: 0, release: 0 } };

    const { sought, through } = heardFrom(sidVoiceSong(pluck, [{ startRow: 0, lengthRows: 16 }], 16), 8);

    expect(peakLevel(through)).toBeLessThan(0.01);
    expect(peakLevel(sought)).toBeLessThan(0.01);
  });

  it("goes on holding a note that is held, at the level it is held at", () => {
    const held = { ...(SID_PRESETS[0] as SidInstrument), id: "held", adsr: { attack: 0, decay: 6, sustain: 8, release: 0 } };

    const { sought, through } = heardFrom(sidVoiceSong(held, [{ startRow: 0, lengthRows: 16 }], 16), 8);

    // Not the attack's full level again: about half, where the decay had settled.
    expect(rmsLevel(sought.subarray(TICK))).toBeGreaterThan(0.8 * rmsLevel(through.subarray(TICK)));
    expect(rmsLevel(sought.subarray(TICK))).toBeLessThan(1.25 * rmsLevel(through.subarray(TICK)));
  });

  it("keeps the tail of a note that was let go", () => {
    // A release of about 2.4 s; the note ends at row 2 and the seek lands at row 6, a quarter of a second on.
    const ringing = { ...(SID_PRESETS[0] as SidInstrument), id: "ringing", adsr: { attack: 0, decay: 0, sustain: 15, release: 12 } };

    const { sought, through } = heardFrom(sidVoiceSong(ringing, [{ startRow: 0, lengthRows: 2 }], 16), 6);

    expect(rmsLevel(through)).toBeGreaterThan(0.05);
    expect(rmsLevel(sought.subarray(TICK))).toBeGreaterThan(0.8 * rmsLevel(through.subarray(TICK)));
    expect(rmsLevel(sought.subarray(TICK))).toBeLessThan(1.25 * rmsLevel(through.subarray(TICK)));
  });

  it("still starts a note that begins where the seek lands", () => {
    const lead = { ...(SID_PRESETS[0] as SidInstrument), id: "lead", adsr: { attack: 0, decay: 0, sustain: 15, release: 9 } };

    const { sought, through } = heardFrom(sidVoiceSong(lead, [{ startRow: 8, lengthRows: 4 }], 16), 8);

    expect(rmsLevel(sought.subarray(TICK))).toBeGreaterThan(0.8 * rmsLevel(through.subarray(TICK)));
  });

  it("leaves a voice with no note silent", () => {
    const lead = { ...(SID_PRESETS[0] as SidInstrument), id: "lead", adsr: { attack: 0, decay: 0, sustain: 15, release: 0 } };

    const { sought } = heardFrom(sidVoiceSong(lead, [{ startRow: 0, lengthRows: 2 }], 16), 12);

    expect(peakLevel(sought)).toBeLessThan(0.01);
  });
});

/*
 * An edit made while a song plays was a new renderer, positioned by a seek:
 * new chips, their oscillators back at the start of their wave and their
 * filter empty, and new filters after them. The one that takes the standing
 * level out of the mix let it through again each time, a thump under any AY
 * note. A renderer can now take the edited song and keep all of that, where
 * the edit leaves the chips themselves as they were.
 */
describe("SongRenderer — taking an edited song", () => {
  const TICK = SAMPLE_RATE / 50;
  // On a tick, which is where a renderer can be put, and inside a note: 0.4 s in, in the fourth note of the AY phrase.
  const FRAME = 20 * TICK;
  const louder = (song: ReturnType<typeof audibleSong>, volume: number) => ({ ...song, tracks: song.tracks.map((track) => ({ ...track, volume })) });
  const furthestApart = (a: Float32Array, b: Float32Array) => a.reduce((most, sample, index) => Math.max(most, Math.abs(sample - b[index])), 0);

  /** The edited song from a row on: taken by a renderer that was playing the song before, and played straight through. */
  function heardAfter<S extends ReturnType<typeof audibleSong>>(before: S, after: S) {
    const playing = new SongRenderer(before, { sampleRate: SAMPLE_RATE });
    playing.render(FRAME);
    const taken = playing.patch(after, FRAME);
    const through = new SongRenderer(after, { sampleRate: SAMPLE_RATE });
    through.render(FRAME);
    return { taken, patched: playing.render(5 * TICK).left, through: through.render(5 * TICK).left };
  }

  it("goes on in the same wave, with no standing level let through, under an AY note", () => {
    const song = audibleSong({ loopMode: "untilNext", lengthBars: 1 });

    const { taken, patched, through } = heardAfter(song, { ...song, metadata: { ...song.metadata, name: "Renamed" } });

    expect(taken).toBe(true);
    expect(peakLevel(through)).toBeGreaterThan(0.1);
    // A new renderer sought to the same place is a fifth of full scale out here: its filter passes the level again.
    expect(furthestApart(patched, through)).toBeLessThan(0.02);
  });

  it("goes on in the same wave under a SID note", () => {
    const held = { ...(SID_PRESETS[0] as SidInstrument), id: "held", adsr: { attack: 0, decay: 0, sustain: 15, release: 0 } };
    const song = sidVoiceSong(held, [{ startRow: 0, lengthRows: 16 }], 16);

    const { taken, patched, through } = heardAfter(song, { ...song, metadata: { ...song.metadata, name: "Renamed" } });

    expect(taken).toBe(true);
    expect(peakLevel(through)).toBeGreaterThan(0.3);
    // A new renderer sought to the same place is more than full scale out here: its oscillator starts its wave again.
    expect(furthestApart(patched, through)).toBeLessThan(0.02);
  });

  it("plays on at a track's new volume", () => {
    const held = { ...(SID_PRESETS[0] as SidInstrument), id: "held", adsr: { attack: 0, decay: 0, sustain: 15, release: 0 } };
    const song = sidVoiceSong(held, [{ startRow: 0, lengthRows: 16 }], 16);
    const before = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    before.render(FRAME);

    const { taken, patched } = heardAfter(song, louder(song, song.tracks[0].volume / 2));

    expect(taken).toBe(true);
    // Half of what it was. Not sample for sample half: the filter that takes out the standing level settles to the new one.
    const ratio = rmsLevel(patched.subarray(TICK)) / rmsLevel(before.render(5 * TICK).left.subarray(TICK));
    expect(ratio).toBeGreaterThan(0.45);
    expect(ratio).toBeLessThan(0.55);
  });

  it("takes on the edited song's notes, tempo and length", () => {
    const song = audibleSong({ loopMode: "untilNext", lengthBars: 1 });
    const edited = { ...song, tempo: { ...song.tempo, bpm: 120 }, lengthBars: 2 };
    const playing = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    playing.render(FRAME);

    expect(playing.patch(edited, FRAME)).toBe(true);

    const fresh = new SongRenderer(edited, { sampleRate: SAMPLE_RATE });
    expect([playing.ticksPerRow, playing.totalTicks, playing.totalFrames, playing.songEndFrame]).toEqual([fresh.ticksPerRow, fresh.totalTicks, fresh.totalFrames, fresh.songEndFrame]);
  });

  it("lets a muted track be heard again where its note has got to, not struck again", () => {
    // Struck, and gone within a few hundredths of a second, though the key stays down.
    const pluck = { ...(SID_PRESETS[0] as SidInstrument), id: "pluck", adsr: { attack: 0, decay: 2, sustain: 0, release: 0 } };
    const song = sidVoiceSong(pluck, [{ startRow: 0, lengthRows: 16 }], 16);
    const muted = { ...song, tracks: song.tracks.map((track) => ({ ...track, muted: true })) };

    const { taken, patched } = heardAfter(muted, song);

    expect(taken).toBe(true);
    expect(peakLevel(patched)).toBeLessThan(0.01);
  });

  it("lets a muted track that is holding a note be heard again", () => {
    const held = { ...(SID_PRESETS[0] as SidInstrument), id: "held", adsr: { attack: 0, decay: 0, sustain: 15, release: 0 } };
    const song = sidVoiceSong(held, [{ startRow: 0, lengthRows: 16 }], 16);
    const muted = { ...song, tracks: song.tracks.map((track) => ({ ...track, muted: true })) };

    const { patched, through } = heardAfter(muted, song);

    expect(rmsLevel(patched.subarray(TICK))).toBeGreaterThan(0.8 * rmsLevel(through.subarray(TICK)));
  });

  it.each([
    ["a chip's clock is changed", (song: ReturnType<typeof audibleSong>) => ({ ...song, tracks: song.tracks.map((track) => ({ ...track, chipConfig: { ...track.chipConfig, clockHz: 2_000_000 } })) })],
    ["a track is added", (song: ReturnType<typeof audibleSong>) => ({ ...song, tracks: [...song.tracks, sidTrack({ id: "added" })] })],
    ["a track is taken away", (song: ReturnType<typeof audibleSong>) => ({ ...song, tracks: [] })],
    ["a track is replaced by another", (song: ReturnType<typeof audibleSong>) => ({ ...song, tracks: song.tracks.map((track) => ({ ...track, id: "other" })) })],
  ])("does not take a song in which %s: that needs chips of its own", (_what, edit) => {
    const song = audibleSong();
    const playing = new SongRenderer(song, { sampleRate: SAMPLE_RATE });

    expect(playing.patch(edit(song) as typeof song, 0)).toBe(false);
  });
});

describe("SongRenderer — the Buzz Bass", () => {
  it("sounds at the pitch of its note, where it sounded an octave below", () => {
    // A-2, 110 Hz, held for half a second.
    const buzz = findPreset("ay-buzz-bass") as AyInstrument;
    const pattern = makePattern({ lengthRows: 16, notes: [makeNote({ id: "n", startRow: 0, lengthRows: 8, pitch: 45, instrumentId: buzz.id })] });
    const song = makeSong({
      tempo: { bpm: 240, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
      tracks: [ayTrack({ id: "ay", clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [buzz.id]: buzz },
    });
    const audio = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).left;

    /** How alike the sound is to itself `lag` samples on: 1 when it repeats with that period. */
    const alikeAt = (lag: number) => {
      const from = 2400; // a tenth of a second in, clear of the start
      const length = 2400;
      let mean = 0;
      for (let index = from; index < from + length + lag; index++) mean += audio[index];
      mean /= length + lag;
      let both = 0;
      let here = 0;
      let there = 0;
      for (let index = from; index < from + length; index++) {
        const a = audio[index] - mean;
        const b = audio[index + lag] - mean;
        both += a * b;
        here += a * a;
        there += b * b;
      }
      return both / Math.sqrt(here * there);
    };

    // One period of 110 Hz is 218 samples at the test rate.
    const period = Math.round(SAMPLE_RATE / 110);
    expect(alikeAt(period)).toBeGreaterThan(0.6);
  });
});

describe("SongRenderer — the end of an AY note", () => {
  // One note of four rows: a quarter of a second, 6,000 samples at the test rate.
  function oneNote(instrument: AyInstrument) {
    const pattern = makePattern({
      lengthRows: 16,
      notes: [makeNote({ id: "n", startRow: 0, lengthRows: 4, pitch: 60, instrumentId: instrument.id })],
    });
    const song = makeSong({
      tempo: { bpm: 240, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
      tracks: [ayTrack({ id: "ay", clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [instrument.id]: instrument },
    });
    return renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).left;
  }

  it("is the end of the sound for the default lead, which rang on for seconds", () => {
    const audio = oneNote(findPreset("ay-square-lead") as AyInstrument);

    expect(peakLevel(audio.subarray(0, 4 * SAMPLES_PER_ROW))).toBeGreaterThan(0.05);
    // From a row after the note to the end of the pattern.
    expect(peakLevel(audio.subarray(5 * SAMPLES_PER_ROW, 16 * SAMPLES_PER_ROW))).toBeLessThan(0.005);
  });

  it("leaves a bell to ring out past its note", () => {
    const audio = oneNote(findPreset("ay-bell") as AyInstrument);

    // The bell's fall takes 24 ticks, nearly half a second; its note is half that.
    expect(peakLevel(audio.subarray(5 * SAMPLES_PER_ROW, 7 * SAMPLES_PER_ROW))).toBeGreaterThan(0.01);
  });
});

describe("SongRenderer — SID notes one after another", () => {
  const pluck = SID_PRESETS.find((preset) => preset.id === "sid-pluck") as SidInstrument;

  /*
   * A pluck decays to nothing while its key is held. Two of them in a row on
   * one voice played the first and then silence: the second note found the
   * gate already up, and an envelope starts only on the gate's rise.
   */
  it("plays the second of two adjacent notes as loud as the first", () => {
    const song = sidVoiceSong(pluck, [
      { startRow: 0, lengthRows: 8 },
      { startRow: 8, lengthRows: 8, pitch: 64 },
    ]);

    const block = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE });
    const first = peakLevel(block.left.subarray(0, 8 * SAMPLES_PER_ROW));
    const second = peakLevel(block.left.subarray(8 * SAMPLES_PER_ROW, 16 * SAMPLES_PER_ROW));

    expect(first).toBeGreaterThan(0.01);
    expect(second).toBeGreaterThan(first / 2);
  });

  it("plays a note again on each pass of a looping clip", () => {
    const pattern = makePattern({
      lengthRows: 8,
      notes: [makeNote({ id: "n", startRow: 0, lengthRows: 8, pitch: 60, instrumentId: pluck.id, voiceLock: 0 })],
    });
    const song = makeSong({
      tempo: { bpm: 240, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
      tracks: [sidTrack({ id: "sid", clips: [makeClip(pattern.id, { startRow: 0, repeats: 2 })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [pluck.id]: pluck },
    });

    const block = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE });
    const first = peakLevel(block.left.subarray(0, 8 * SAMPLES_PER_ROW));
    const second = peakLevel(block.left.subarray(8 * SAMPLES_PER_ROW, 16 * SAMPLES_PER_ROW));

    expect(second).toBeGreaterThan(first / 2);
  });
});

/*
 * A SID envelope counts its steps with a counter that is never reset. Start an
 * attack while that counter is past the attack's short period, and nothing
 * happens until it has wrapped: up to 33 ms. After a note's release, which
 * counts in long periods, that is nearly always where the counter is, so most
 * notes began late and by a different amount each. Players on the real machine
 * prepare the voice two frames ahead of every note - a hard restart - and the
 * driver, whose envelope emulates the delay on the promise of one, had none.
 */
describe("SongRenderer — SID notes start on their tick", () => {
  // Full level at once, and a release that counts in periods of about a millisecond.
  const lead = { ...(SID_PRESETS[0] as SidInstrument), id: "lead", adsr: { attack: 0, decay: 0, sustain: 15, release: 9 } };
  const TICK = SAMPLE_RATE / 50;
  const firstSoundAfter = (audio: Float32Array, from: number) => {
    for (let index = from; index < audio.length; index++) if (Math.abs(audio[index]) > 0.02) return index - from;
    return Infinity;
  };
  /** How long a note takes to be heard at the very start, where the counter stands at zero: the path's own delay. */
  const prompt = firstSoundAfter(renderSongToBuffers(sidVoiceSong(lead, [{ startRow: 0, lengthRows: 4 }]), { sampleRate: SAMPLE_RATE }).left, 0);
  const late = (audio: Float32Array, row: number) => (firstSoundAfter(audio, row * SAMPLES_PER_ROW) - prompt) / (SAMPLE_RATE / 1000);

  it("after a note that was released, whenever that note ended", () => {
    // The second note at row 16; the first ends at different points, which leaves the counter at different places.
    const delays = [4, 5, 7, 10].map((lengthRows) => {
      const song = sidVoiceSong(lead, [{ startRow: 0, lengthRows }, { startRow: 16, lengthRows: 8, pitch: 67 }], 32);
      // As far as two rows into the second note; the rest is not needed to hear it start.
      return late(new SongRenderer(song, { sampleRate: SAMPLE_RATE }).render(18 * SAMPLES_PER_ROW).left, 16);
    });

    // Within 5 ms, every time. (Without the restart: up to 33.)
    expect(Math.max(...delays)).toBeLessThan(5);
  });

  it("straight after the note before it, which gives up its last two ticks", () => {
    const song = sidVoiceSong(lead, [{ startRow: 0, lengthRows: 8 }, { startRow: 8, lengthRows: 8, pitch: 67 }], 16);
    const audio = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).left;

    expect(late(audio, 8)).toBeLessThan(5);
    // Still sounding three ticks before the next note, silent in the tick before it.
    const before = (ticks: number) => audio.subarray(8 * SAMPLES_PER_ROW - ticks * TICK, 8 * SAMPLES_PER_ROW - (ticks - 1) * TICK);
    expect(peakLevel(before(4))).toBeGreaterThan(0.05);
    expect(peakLevel(before(1))).toBeLessThan(0.01);
  });

  it("leaves a note at least half of itself, however short it is", () => {
    // Notes of one row, a little over three ticks, one after another.
    const song = sidVoiceSong(lead, [0, 1, 2, 3].map((startRow) => ({ startRow, lengthRows: 1 })), 16);
    const audio = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).left;

    for (const row of [0, 1, 2]) {
      const firstHalf = audio.subarray(row * SAMPLES_PER_ROW + prompt, row * SAMPLES_PER_ROW + prompt + Math.floor(1.5 * TICK));
      expect([row, peakLevel(firstHalf) > 0.05]).toEqual([row, true]);
    }
  });

  it("renders the same in chunks as in one pass", () => {
    const song = () => sidVoiceSong(lead, [{ startRow: 0, lengthRows: 3 }, { startRow: 3, lengthRows: 2 }, { startRow: 8, lengthRows: 4, pitch: 67 }], 16);
    const frames = 16 * SAMPLES_PER_ROW;
    const whole = new SongRenderer(song(), { sampleRate: SAMPLE_RATE }).render(frames);

    const chunked = new SongRenderer(song(), { sampleRate: SAMPLE_RATE });
    const left = new Float32Array(frames);
    for (let written = 0; written < frames; written += 257) left.set(chunked.render(Math.min(257, frames - written)).left, written);

    expect(Array.from(left)).toEqual(Array.from(whole.left));
  });
});

/*
 * A released note is fed to its voice for a while longer, so that its release
 * is heard, and the song runs that much past its last row. The while was 128
 * ticks for everything: 2.56 seconds. A SID's four slowest releases take 3, 9,
 * 15 and 24 seconds, so a note with one of them was dropped from its voice
 * part of the way down - leaving the filter as it went - and at the end of a
 * song the file was cut off while it still sounded.
 */
describe("SongRenderer — a SID release slower than the tail", () => {
  const TICK = SAMPLE_RATE / 50;
  const OLD_TAIL_TICKS = 128;
  // Release 13 takes nine seconds from full level. Through the filter, as a pad would be.
  const slow = (overrides: Partial<SidInstrument> = {}): SidInstrument => ({
    ...(SID_PRESETS[0] as SidInstrument),
    id: "slow",
    adsr: { attack: 0, decay: 0, sustain: 15, release: 13 },
    routeThroughFilter: true,
    gateOffOnNoteEnd: true,
    ...overrides,
  });
  /** One note over the first row of a one-row song, so the song ends where the release starts. */
  const oneRow = (instrument: SidInstrument) => sidVoiceSong(instrument, [{ startRow: 0, lengthRows: 1 }], 1);
  const tailSeconds = (song: ReturnType<typeof oneRow>) => {
    const renderer = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    return (renderer.totalFrames - renderer.songEndFrame) / SAMPLE_RATE;
  };

  it("runs the song on until the slowest release in it is over", () => {
    // Nine seconds at the datasheet's clock, a little more at a PAL machine's.
    expect(tailSeconds(oneRow(slow()))).toBeGreaterThanOrEqual(9);
    expect(tailSeconds(oneRow(slow()))).toBeLessThan(9.5);
  });

  // The 128 ticks, counted from the tick the song's last row ends in: this song's row ends inside its fourth.
  const OLD_TAIL_SECONDS = ((4 + OLD_TAIL_TICKS) * TICK - SAMPLES_PER_ROW) / SAMPLE_RATE;

  it("leaves a song of quicker releases the length it had", () => {
    // Every preset's release is over within the 128 ticks.
    for (const preset of SID_PRESETS) {
      expect([preset.id, tailSeconds(oneRow(preset as SidInstrument))]).toEqual([preset.id, OLD_TAIL_SECONDS]);
    }
    // And an AY song has no release to wait for.
    const ay = new SongRenderer(audibleSong(), { sampleRate: SAMPLE_RATE });
    expect(ay.totalTicks - Math.ceil(ay.songEndFrame / TICK)).toBe(OLD_TAIL_TICKS);
  });

  it("never runs on for more than twenty-five seconds, whatever the chip's clock", () => {
    // Release 15 is twenty-four seconds; on a chip clocked at half speed it would be forty-eight.
    const song = oneRow(slow({ adsr: { attack: 0, decay: 0, sustain: 15, release: 15 } }));
    const halfSpeed = { ...song, tracks: song.tracks.map((track) => ({ ...track, chipConfig: { ...track.chipConfig, clockHz: 500_000 } })) };

    expect(tailSeconds(song)).toBeGreaterThanOrEqual(24);
    expect(tailSeconds(halfSpeed)).toBeGreaterThanOrEqual(25);
    expect(tailSeconds(halfSpeed)).toBeLessThan(25 + 1 / 50);
  });

  it("does not wait for the release of a note that holds at its end, which starts when the voice is given up", () => {
    expect(tailSeconds(oneRow(slow({ gateOffOnNoteEnd: false })))).toBe(OLD_TAIL_SECONDS);
  });

  it("keeps the note on its voice, and in the filter, past where the tail used to end", () => {
    const song = oneRow(slow());
    const renderer = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    // As far as a few ticks past the old tail's end.
    const audio = renderer.render(renderer.songEndFrame + (OLD_TAIL_TICKS + 8) * TICK).left;
    /** How bright a tick is: the level of what changes from one sample to the next, which a low-pass filter takes away. */
    const brightness = (ticks: number) => {
      const from = renderer.songEndFrame + ticks * TICK;
      const edges = new Float32Array(TICK - 1);
      for (let index = 1; index < TICK; index++) edges[index - 1] = audio[from + index] - audio[from + index - 1];
      return rmsLevel(edges);
    };

    // A release of nine seconds falls by a percent or so in a tick. Leaving the filter is a step.
    const before = brightness(OLD_TAIL_TICKS - 2);
    const after = brightness(OLD_TAIL_TICKS + 4);
    expect(before).toBeGreaterThan(0.0005);
    expect(after / before).toBeGreaterThan(0.8);
    expect(after / before).toBeLessThan(1.05);
  }, 120_000);
});

describe("SongRenderer — a SID note that does not release at its end", () => {
  // Sustains at full level, and falls away in about a tenth of a second once released.
  const organ = { ...(SID_PRESETS[0] as SidInstrument), id: "held", adsr: { attack: 0, decay: 0, sustain: 15, release: 4 } };
  const level = (song: ReturnType<typeof sidVoiceSong>, fromRow: number, toRow: number) =>
    rmsLevel(renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).left.subarray(fromRow * SAMPLES_PER_ROW, toRow * SAMPLES_PER_ROW));

  it("goes on sounding after the note, where the same note with the release has died away", () => {
    const notes = [{ startRow: 0, lengthRows: 4 }];
    const released = level(sidVoiceSong({ ...organ, gateOffOnNoteEnd: true }, notes), 10, 14);
    const held = level(sidVoiceSong({ ...organ, gateOffOnNoteEnd: false }, notes), 10, 14);

    expect(released).toBeLessThan(0.005);
    expect(held).toBeGreaterThan(0.05);
  });

  it("renders the same in chunks as in one pass", () => {
    const song = () => sidVoiceSong({ ...organ, gateOffOnNoteEnd: false }, [{ startRow: 0, lengthRows: 4 }, { startRow: 6, lengthRows: 2, pitch: 67 }]);
    const frames = 16 * SAMPLES_PER_ROW;
    const whole = new SongRenderer(song(), { sampleRate: SAMPLE_RATE }).render(frames);

    const chunked = new SongRenderer(song(), { sampleRate: SAMPLE_RATE });
    const left = new Float32Array(frames);
    for (let written = 0; written < frames; written += 257) {
      const size = Math.min(257, frames - written);
      left.set(chunked.render(size).left, written);
    }

    expect(Array.from(left)).toEqual(Array.from(whole.left));
  });
});

describe("SongRenderer — seek", () => {
  it("restarts from the beginning", () => {
    const renderer = new SongRenderer(audibleSong(), { sampleRate: SAMPLE_RATE });
    const first = Array.from(renderer.render(2000).left);

    renderer.seek(0);

    expect(Array.from(renderer.render(2000).left)).toEqual(first);
  });

  it("lands on the right part of the song", () => {
    const song = audibleSong({ loopMode: "untilNext", lengthBars: 4 });
    const straight = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    straight.render(8000);
    const continued = straight.render(2000);

    const sought = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    sought.seek(8000);
    const afterSeek = sought.render(2000);

    // Chip state differs after a seek by design, but the same notes must be
    // playing, so the levels land in the same ballpark.
    expect(rmsLevel(afterSeek.left)).toBeCloseTo(rmsLevel(continued.left), 1);
  });

  /*
   * The AY's envelope generator starts when its shape register is written,
   * and the driver writes that at a note's first tick only. A seek resets the
   * chip and lands past that tick, so a note on the envelope - the Buzz Bass -
   * found the generator stopped: seeking into it, or editing the song while
   * it played, left it silent until its next note.
   */
  describe("into a note on the hardware envelope", () => {
    function envelopeSong(instrument: AyInstrument) {
      const pattern = makePattern({
        lengthRows: 32,
        notes: [makeNote({ id: "n", startRow: 0, lengthRows: 32, pitch: 36, instrumentId: instrument.id })],
      });
      return makeSong({
        tempo: { bpm: 240, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
        tracks: [ayTrack({ id: "ay", clips: [makeClip(pattern.id, { startRow: 0 })] })],
        patterns: { [pattern.id]: pattern },
        instruments: { [instrument.id]: instrument },
      });
    }

    it("goes on sounding, as it does when played up to that point", () => {
      const song = envelopeSong(findPreset("ay-buzz-bass") as AyInstrument);
      const straight = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
      straight.render(16 * SAMPLES_PER_ROW);
      const continued = rmsLevel(straight.render(2 * SAMPLES_PER_ROW).left);

      const sought = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
      sought.seek(16 * SAMPLES_PER_ROW);
      const afterSeek = rmsLevel(sought.render(2 * SAMPLES_PER_ROW).left);

      expect(continued).toBeGreaterThan(0.01);
      expect(afterSeek).toBeGreaterThan(continued / 2);
    });

    it("renders the same after a seek whether in chunks or in one pass", () => {
      const song = () => envelopeSong(findPreset("ay-buzz-bass") as AyInstrument);
      const whole = new SongRenderer(song(), { sampleRate: SAMPLE_RATE });
      whole.seek(16 * SAMPLES_PER_ROW);
      const one = whole.render(3000).left;

      const chunked = new SongRenderer(song(), { sampleRate: SAMPLE_RATE });
      chunked.seek(16 * SAMPLES_PER_ROW);
      const parts = new Float32Array(3000);
      for (let written = 0; written < 3000; written += 257) parts.set(chunked.render(Math.min(257, 3000 - written)).left, written);

      expect(Array.from(parts)).toEqual(Array.from(one));
    });
  });

  it("clamps a negative seek to the start", () => {
    const renderer = new SongRenderer(audibleSong(), { sampleRate: SAMPLE_RATE });
    const first = Array.from(renderer.render(1000).left);

    renderer.seek(-5000);

    expect(Array.from(renderer.render(1000).left)).toEqual(first);
  });
});

describe("SongRenderer — quality tiers", () => {
  it.each(["fast", "accurate", "maximum"] as const)("renders audibly at the %s tier", (quality) => {
    const block = renderSongToBuffers(audibleSong(), { sampleRate: SAMPLE_RATE, quality });

    expect(rmsLevel(block.left)).toBeGreaterThan(0.01);
  });

  it("produces different output per tier, since the filters differ", () => {
    const fast = renderSongToBuffers(audibleSong(), { sampleRate: SAMPLE_RATE, quality: "fast" });
    const maximum = renderSongToBuffers(audibleSong(), { sampleRate: SAMPLE_RATE, quality: "maximum" });

    expect(Array.from(fast.left)).not.toEqual(Array.from(maximum.left));
  });
});

describe("SongRenderer — warnings", () => {
  it("collects driver warnings for the Issues panel", () => {
    const hat = AY_PRESETS.find((preset) => preset.id === "ay-hat-closed")!;
    const snare = AY_PRESETS.find((preset) => preset.id === "ay-snare")!;
    const pattern = makePattern({
      lengthRows: 4,
      notes: [
        makeNote({ id: "h", startRow: 0, lengthRows: 4, pitch: 60, instrumentId: hat.id }),
        makeNote({ id: "s", startRow: 0, lengthRows: 4, pitch: 62, instrumentId: snare.id }),
      ],
    });
    const song = makeSong({
      tracks: [ayTrack({ clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [hat.id]: hat, [snare.id]: snare },
    });

    const renderer = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    renderer.render(2000);

    expect(renderer.warnings.some((warning) => warning.kind === "shared-noise")).toBe(true);
  });

  it("clears warnings on request", () => {
    const renderer = new SongRenderer(audibleSong(), { sampleRate: SAMPLE_RATE });
    renderer.render(1000);

    renderer.clearWarnings();

    expect(renderer.warnings).toHaveLength(0);
  });
});
