/**
 * Chiptune Studio domain model.
 *
 * A **Song** owns **Tracks** (lanes, one sound chip each), **Patterns** (the
 * notes, and the thing that loops) and **Instruments**. A **Clip** places a
 * pattern on a track's timeline.
 *
 * Two shapes here follow directly from the hardware rather than from taste:
 *
 * 1. **Chip-wide registers live on the Track, per-voice parameters on the
 *    Instrument.** Neither chip has three independent voices. An AY has three
 *    tone generators but only one noise generator and one envelope generator,
 *    shared across channels. A SID has per-voice ADSR but a single filter —
 *    cutoff, resonance, mode and the routing mask are one set of registers for
 *    the whole chip. Modelling those as per-note settings would let the editor
 *    express states the hardware cannot produce.
 *
 * 2. **A clip's end is derived, never stored.** A clip runs until the next clip
 *    on its track begins, or until the song ends. Storing an end row means it
 *    goes stale the moment the next clip moves.
 *
 * Time is measured in **rows** throughout. `rowsPerBeat` (default 4, so a row is
 * a sixteenth note) converts to musical time; MIDI export converts rows to PPQ
 * ticks at the boundary and nowhere else.
 */

import type { BaseEntityMetadata } from "@/core/lib/types/metadata";

export type SongId = string;
export type TrackId = string;
export type PatternId = string;
export type ClipId = string;
export type InstrumentId = string;
export type NoteId = string;
export type ChordId = string;
export type SectionId = string;

/** Which sound chip a track is. */
export type ChipKind = "ay" | "sid";

// ---------------------------------------------------------------------------
// Chip configuration — per track, because these are chip-wide registers
// ---------------------------------------------------------------------------

/**
 * AY-3-8910 (General Instrument) versus YM2149 (Yamaha's second-source part).
 *
 * They differ audibly: the AY has a 16-entry volume table, the YM2149 a 32-entry
 * one used at envelope resolution.
 */
export type AyVariant = "ay-3-8910" | "ym2149";

/** Classic AY channel-separation modes. The chip itself is mono per channel. */
export type AyStereoMode = "mono" | "abc" | "acb";

export interface AyConfig {
  kind: "ay";
  variant: AyVariant;
  /** Master clock. Sets the pitch/register mapping and goes into the VGM header. */
  clockHz: number;
  stereoMode: AyStereoMode;
}

/** 6581 (original, nonlinear DAC, murky filter) versus 8580 (later revision). */
export type SidModel = "6581" | "8580";

/**
 * Filter cutoff curve. The 6581's was analogue and varied between physical
 * chips, so this picks a character rather than claiming one true answer.
 */
export type SidFilterCharacter = "6581-average" | "6581-bright" | "8580-linear";

export interface SidFilterConfig {
  /** 0..2047, the 11-bit cutoff register pair ($D415/$D416). */
  cutoff: number;
  /** 0..15, the resonance nibble of $D417. */
  resonance: number;
  lowpass: boolean;
  bandpass: boolean;
  highpass: boolean;
}

export interface SidConfig {
  kind: "sid";
  model: SidModel;
  clockHz: number;
  filterCharacter: SidFilterCharacter;
  /** One filter per chip, shared by whichever voices route into it. */
  filter: SidFilterConfig;
  /** 0..15, the master volume nibble of $D418. */
  volume: number;
}

export type ChipConfig = AyConfig | SidConfig;

// ---------------------------------------------------------------------------
// Instruments — per-voice parameters
// ---------------------------------------------------------------------------

/**
 * A tracker-style macro table: one value per engine tick, with optional loop and
 * release points.
 *
 * `loopStart` repeats from that index once the table runs out; `releaseStart`
 * marks where the note-off portion begins. `null` for either means "no loop" /
 * "no separate release".
 */
export interface Macro {
  steps: number[];
  loopStart: number | null;
  releaseStart: number | null;
}

export type InstrumentCategory = "lead" | "bass" | "pad" | "drum" | "fx";

export interface InstrumentBase {
  id: InstrumentId;
  name: string;
  chip: ChipKind;
  category: InstrumentCategory;
  /** Semitone offsets cycled per tick — the classic chip "chord". */
  arpeggio: Macro;
  /** Fine pitch offsets in cents. */
  pitch: Macro;
  vibrato: { depthCents: number; rateHz: number; delayTicks: number };
}

/** AY hardware envelope shape, the CONT/ATT/ALT/HOLD bits of register 13. */
export type AyEnvelopeShape = number;

export interface AyInstrument extends InstrumentBase {
  chip: "ay";
  /** Per-step volume, 0..15. */
  volume: Macro;
  toneEnabled: boolean;
  noiseEnabled: boolean;
  /** 0..31. Chip-wide in hardware; the driver reports a conflict if two voices disagree. */
  noisePeriod: number;
  /** Optional per-tick noise period, for snares and hats. */
  noiseMacro: Macro | null;
  /**
   * The hardware envelope generator used as an oscillator — the "buzzer" bass
   * trick. Chip-wide, so only one voice can drive it at a time.
   */
  hardwareEnvelope: {
    enabled: boolean;
    shape: AyEnvelopeShape;
    period: number;
    /** Track the envelope period to the note pitch, which is what makes it a bass. */
    syncToNote: boolean;
  };
}

export interface SidWaveformFlags {
  triangle: boolean;
  sawtooth: boolean;
  pulse: boolean;
  noise: boolean;
}

/** Hardware ADSR indices, 0..15 each — not seconds. */
export interface SidAdsr {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

export interface SidInstrument extends InstrumentBase {
  chip: "sid";
  waveform: SidWaveformFlags;
  /** 0..4095, the 12-bit pulse width. 2048 is a square. */
  pulseWidth: number;
  /** Optional per-tick pulse width, for PWM sweeps. */
  pulseWidthMacro: Macro | null;
  adsr: SidAdsr;
  /** Ring modulation and hard sync both act between adjacent voices, so each costs a voice. */
  ringMod: boolean;
  hardSync: boolean;
  routeThroughFilter: boolean;
  /** Whether the gate bit clears when the note ends, releasing the envelope. */
  gateOffOnNoteEnd: boolean;
}

export type Instrument = AyInstrument | SidInstrument;

// ---------------------------------------------------------------------------
// Musical content
// ---------------------------------------------------------------------------

export interface Note {
  id: NoteId;
  startRow: number;
  /** At least 1. This is the draggable block length in the piano roll. */
  lengthRows: number;
  /** MIDI note number, where 60 is middle C. */
  pitch: number;
  instrumentId: InstrumentId;
  /** 0..1, scaled to the chip's volume range by the driver. */
  velocity: number;
  /** Pin this note to a specific chip voice. Power users only; normally derived. */
  voiceLock?: 0 | 1 | 2;
  /**
   * A slide: the note glides, over its length, into the note that follows on
   * its voice. The number is the interval to that note when the slide was
   * made, in semitones, and what the note glides by where none follows.
   */
  slideToNextSemitones?: number;
}

/**
 * How a pattern is presented. The notes are identical either way — `drums`
 * renders fixed percussion rows instead of a chromatic keyboard, because drums
 * on a piano roll is the thing that confuses non-musicians most.
 */
export type PatternEditorMode = "piano" | "drums";

export interface Pattern {
  id: PatternId;
  name: string;
  /** The loop length, and the "regular boundary for repetition" shown in the editor. */
  lengthRows: number;
  editorMode: PatternEditorMode;
  notes: Note[];
  color: string;
}

/**
 * `once` plays the pattern `repeats` times and stops; `untilNext` repeats until
 * the next clip on this track starts, or the song ends.
 */
export type ClipLoopMode = "once" | "untilNext";

export interface Clip {
  id: ClipId;
  patternId: PatternId;
  startRow: number;
  loopMode: ClipLoopMode;
  /** At least 1. Only meaningful when `loopMode` is `once`. */
  repeats: number;
  transposeSemitones: number;
}

export interface Track {
  id: TrackId;
  name: string;
  chip: ChipKind;
  chipConfig: ChipConfig;
  /** Invariant: sorted by `startRow`, and no two clips share a start row. */
  clips: Clip[];
  /** 0..1. */
  volume: number;
  /** -1 (left) to 1 (right). Chips are mono; panning happens at the mix bus. */
  pan: number;
  muted: boolean;
  soloed: boolean;
  color: string;
}

// ---------------------------------------------------------------------------
// Song-level structure
// ---------------------------------------------------------------------------

export type ScaleId =
  | "major"
  | "naturalMinor"
  | "harmonicMinor"
  | "dorian"
  | "phrygian"
  | "mixolydian"
  | "pentatonicMajor"
  | "pentatonicMinor"
  | "blues"
  | "chromatic";

export type ChordQuality = "major" | "minor" | "diminished" | "augmented" | "major7" | "minor7" | "dominant7" | "sus4";

/**
 * An entry on the chord track.
 *
 * Purely an editing aid: scale lock, the chord stamp and note snapping follow
 * whatever chord is under the cursor. It never affects rendering.
 */
export interface ChordEvent {
  id: ChordId;
  startRow: number;
  lengthRows: number;
  /** Pitch class 0..11, where 0 is C. */
  root: number;
  quality: ChordQuality;
}

/** A named span of the arrangement — Intro, Verse, Chorus. Editing aid only. */
export interface SectionMarker {
  id: SectionId;
  startRow: number;
  name: string;
  color: string;
}

export interface SongTempo {
  bpm: number;
  /** Rows per beat. 4 makes a row a sixteenth note. */
  rowsPerBeat: number;
  beatsPerBar: number;
  /** 0..1, delaying every second row for a shuffle feel. */
  swing: number;
}

export interface SongKey {
  /** Pitch class 0..11. */
  root: number;
  scale: ScaleId;
}

export interface SongMetadata extends BaseEntityMetadata {
  /** Free-text author credit, separate from `source`. */
  author?: string;
}

export interface SongMaster {
  volume: number;
  limiter: boolean;
}

export interface Song {
  /** Bumped only for changes the loader cannot infer. */
  schemaVersion: 1;
  metadata: SongMetadata;
  tempo: SongTempo;
  /** Explicit arrangement length in bars. 0 means "derive from the longest track". */
  lengthBars: number;
  key: SongKey | null;
  chords: ChordEvent[];
  sections: SectionMarker[];
  tracks: Track[];
  patterns: Record<PatternId, Pattern>;
  instruments: Record<InstrumentId, Instrument>;
  master: SongMaster;
}

// ---------------------------------------------------------------------------
// Narrowing helpers
// ---------------------------------------------------------------------------

export function isAyConfig(config: ChipConfig): config is AyConfig {
  return config.kind === "ay";
}

export function isSidConfig(config: ChipConfig): config is SidConfig {
  return config.kind === "sid";
}

export function isAyInstrument(instrument: Instrument): instrument is AyInstrument {
  return instrument.chip === "ay";
}

export function isSidInstrument(instrument: Instrument): instrument is SidInstrument {
  return instrument.chip === "sid";
}

/** Every chip here has three voices. Named so the reason is greppable. */
export const VOICES_PER_CHIP = 3;
