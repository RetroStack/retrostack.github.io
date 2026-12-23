/**
 * Playing one note, right now.
 *
 * Clicking a piano key, a preset or a chord button has to make a sound
 * immediately — that is the one thing that lets someone who cannot read music
 * find the note they want by ear rather than by name.
 *
 * Rendered on the main thread rather than in the worker: going through the
 * worker would add a round trip to the one interaction that must feel instant.
 * It is the same `SongRenderer` either way, so it sounds like what playback
 * will sound like.
 *
 * It is rendered a short block at a time, and only as far as it is heard. The
 * one-note song it plays is about three seconds long, most of that the time
 * kept for a release to die away, and most sounds are over in half a second:
 * rendering all of it for every click was millions of chip steps nobody heard.
 */

import type { QualityTier } from "@/core/lib/audio/dsp";
import { peakLevel } from "@/core/lib/audio/mix";
import { SongRenderer } from "@/tools/chiptune/lib/audio/renderer";
import { createNote, createPattern, createSong, createTrack, defaultChipConfig } from "@/tools/chiptune/lib/model/defaults";
import type { EngineAudioContext } from "@/tools/chiptune/lib/playback/types";
import type { ChipConfig, Instrument, Song } from "@/tools/chiptune/lib/types";
import { isAyInstrument } from "@/tools/chiptune/lib/types";

/** How long an auditioned note sounds before its release. */
export const AUDITION_SECONDS = 0.45;

/** Fast is right here: this is feedback, not the rendition. */
const AUDITION_QUALITY: QualityTier = "fast";

/**
 * A one-row song at a tempo picked so the row lasts `AUDITION_SECONDS`: one
 * note, or the notes of a chord together, a voice each as far as the chip has
 * voices.
 *
 * Building a real `Song` rather than driving the chip directly is what keeps an
 * audition honest: it goes through the same sequencer, driver and decimator that
 * playback and export do, so a preset that sounds right here sounds right there.
 */
export function auditionSong(pitch: number | readonly number[], instrument: Instrument, chipConfig?: ChipConfig): Song {
  const chip = isAyInstrument(instrument) ? "ay" : "sid";
  const pitches = typeof pitch === "number" ? [pitch] : pitch;
  const notes = pitches.map((value) => createNote({ startRow: 0, lengthRows: 1, pitch: value, instrumentId: instrument.id }));
  const pattern = createPattern({ lengthRows: 1, notes });
  const track = createTrack(chip, 0, {
    // The other chip's configuration would make a track its driver ignores: silence.
    chipConfig: chipConfig?.kind === chip ? chipConfig : defaultChipConfig(chip),
    clips: [{ id: "audition-clip", patternId: pattern.id, startRow: 0, loopMode: "once", repeats: 1, transposeSemitones: 0 }],
  });

  return createSong("Audition", {
    tempo: { bpm: Math.round(60 / AUDITION_SECONDS), rowsPerBeat: 1, beatsPerBar: 1, swing: 0 },
    lengthBars: 1,
    tracks: [track],
    patterns: { [pattern.id]: pattern },
    instruments: { [instrument.id]: instrument },
  });
}

/** How much is rendered at a time, before asking whether there is anything left to hear. */
const BLOCK_SECONDS = 0.05;
/** A block quieter than this throughout is silence: 90 dB under full scale. */
const SILENCE = 10 ** (-90 / 20);

/**
 * Render an audition's song as far as it can be heard.
 *
 * Block by block, which the renderer makes the same sound as one pass, until
 * the note has been let go and a whole block has come back silent. So every
 * sample that could be heard is kept, and a sound with a long release is
 * rendered for as long as it lasts.
 */
export function renderAudition(song: Song, sampleRate: number) {
  const renderer = new SongRenderer(song, { sampleRate, quality: AUDITION_QUALITY });
  const blockFrames = Math.max(1, Math.round(BLOCK_SECONDS * sampleRate));
  const blocks: Array<{ left: Float32Array; right: Float32Array }> = [];

  let frames = 0;
  while (frames < renderer.totalFrames) {
    const block = renderer.render(Math.min(blockFrames, renderer.totalFrames - frames));
    blocks.push(block);
    frames += block.left.length;
    if (frames > renderer.songEndFrame && Math.max(peakLevel(block.left), peakLevel(block.right)) < SILENCE) break;
  }

  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  let at = 0;
  for (const block of blocks) {
    left.set(block.left, at);
    right.set(block.right, at);
    at += block.left.length;
  }
  return { left, right };
}

export interface AuditionPlayerOptions {
  /** Shared with the transport, so an audition uses the same output device. */
  getContext: () => EngineAudioContext | null;
  /** Master gain node to route into, or the destination when absent. */
  getDestination?: () => AudioNode | null;
}

/**
 * Renders and plays a note, or a chord as one sound.
 *
 * Each new audition stops the previous one, so a run up the keyboard does not
 * pile a dozen overlapping voices on top of each other. That is also why a
 * chord is one audition: played a pitch at a time, only its last note is heard.
 */
export class AuditionPlayer {
  private current: AudioBufferSourceNode | null = null;
  private sampleRate = 0;

  constructor(private readonly options: AuditionPlayerOptions) {}

  play(pitch: number | readonly number[], instrument: Instrument, chipConfig?: ChipConfig): void {
    const context = this.options.getContext();
    if (!context) return;

    this.stop();
    this.sampleRate = context.sampleRate;

    const block = renderAudition(auditionSong(pitch, instrument, chipConfig), context.sampleRate);
    if (block.left.length === 0) return;

    const buffer = context.createBuffer(2, block.left.length, context.sampleRate);
    buffer.copyToChannel(block.left, 0);
    buffer.copyToChannel(block.right, 1);

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.options.getDestination?.() ?? context.destination);
    source.onended = () => {
      if (this.current === source) this.current = null;
    };
    source.start();
    this.current = source;
  }

  stop(): void {
    if (!this.current) return;
    this.current.onended = null;
    try {
      this.current.stop();
    } catch {
      // Already finished; nothing to stop.
    }
    this.current = null;
  }

  /** The rate the last audition rendered at, for the debug overlay. */
  get lastSampleRate(): number {
    return this.sampleRate;
  }
}
