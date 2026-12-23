/**
 * Factories for new songs, tracks, patterns, clips and notes.
 *
 * Defaults matter more here than usual: a beginner's first song is whatever
 * these produce, so each one is chosen to sound reasonable rather than to be
 * neutral. Notably tracks default to mono — voice allocation keeps a melodic
 * line on one voice, and an AY's ABC stereo mode puts voice 0 hard left, so a
 * first melody would otherwise play entirely in one ear.
 */

import type {
  Clip,
  ClipLoopMode,
  Note,
  Pattern,
  Song,
  SongMetadata,
  Track,
  ChipKind,
  ChipConfig,
} from "@/tools/chiptune/lib/types";
import { AY_CLOCKS } from "@/tools/chiptune/lib/audio/chips/ay";
import { SID_CLOCKS } from "@/tools/chiptune/lib/audio/chips/sid";
import { defaultInstrumentFor } from "@/tools/chiptune/lib/audio/instruments/presets";
import { newId } from "@/core/lib/id";

/** Track and clip colours, drawn from the site's palette. */
export const TRACK_COLORS = ["#ff2a6d", "#00f5ff", "#9d4edd", "#ffb800", "#3ddc84", "#ff7043"] as const;

/** The tempo range, in beats per minute: what the box offers, the reducer clamps to and a loaded song is held to. */
export const MIN_BPM = 40;
export const MAX_BPM = 300;

/** Default tempo: four rows to a beat makes a row a sixteenth note. */
export const DEFAULT_TEMPO = { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 } as const;

/** A new pattern is one bar long. */
export const DEFAULT_PATTERN_ROWS = DEFAULT_TEMPO.rowsPerBeat * DEFAULT_TEMPO.beatsPerBar;

/** A new song is eight bars, which is long enough to be a phrase. */
export const DEFAULT_LENGTH_BARS = 8;
/**
 * The longest a song may be. One number for the control that sets a length
 * and the validator that reads one back: with two, a song could be saved
 * longer than it would open.
 */
export const MAX_LENGTH_BARS = 10_000;

/** Master bus defaults. Named so a song stored before the field existed can borrow them. */
export const DEFAULT_MASTER = { volume: 0.9, limiter: true } as const;

/** Ids are UUIDs so a song can be merged or shared without collisions. */
export function generateId(): string {
  return newId();
}

/** Colour for the nth track, cycling through the palette. */
export function trackColor(index: number): string {
  return TRACK_COLORS[index % TRACK_COLORS.length];
}

/** Default chip configuration for a kind. */
export function defaultChipConfig(chip: ChipKind): ChipConfig {
  if (chip === "ay") {
    return {
      kind: "ay",
      variant: "ay-3-8910",
      clockHz: AY_CLOCKS.zxSpectrum,
      // Mono by default; see the module note.
      stereoMode: "mono",
    };
  }
  return {
    kind: "sid",
    model: "6581",
    clockHz: SID_CLOCKS.pal,
    filterCharacter: "6581-average",
    filter: { cutoff: 1400, resonance: 5, lowpass: true, bandpass: false, highpass: false },
    volume: 15,
  };
}

export function createNote(overrides: Partial<Note> = {}): Note {
  return {
    id: generateId(),
    startRow: 0,
    lengthRows: 1,
    pitch: 60,
    instrumentId: defaultInstrumentFor("ay").id,
    velocity: 1,
    ...overrides,
  };
}

export function createPattern(overrides: Partial<Pattern> = {}): Pattern {
  return {
    id: generateId(),
    name: "Pattern",
    lengthRows: DEFAULT_PATTERN_ROWS,
    editorMode: "piano",
    notes: [],
    color: TRACK_COLORS[1],
    ...overrides,
  };
}

export function createClip(patternId: string, overrides: Partial<Clip> = {}): Clip {
  return {
    id: generateId(),
    patternId,
    startRow: 0,
    // Looping by default: a clip that fills the space until the next one is what
    // most people mean when they drop a drum pattern onto a track.
    loopMode: "untilNext" as ClipLoopMode,
    repeats: 1,
    transposeSemitones: 0,
    ...overrides,
  };
}

export function createTrack(chip: ChipKind, index = 0, overrides: Partial<Track> = {}): Track {
  return {
    id: generateId(),
    name: chip === "ay" ? `AY ${index + 1}` : `SID ${index + 1}`,
    chip,
    chipConfig: defaultChipConfig(chip),
    clips: [],
    volume: 0.8,
    pan: 0,
    muted: false,
    soloed: false,
    color: trackColor(index),
    ...overrides,
  };
}

export function createMetadata(name: string, overrides: Partial<SongMetadata> = {}): SongMetadata {
  const now = Date.now();
  return {
    id: generateId(),
    name,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/**
 * An empty song.
 *
 * Deliberately has no tracks: the editor's empty state offers to add the first
 * one with its chip choice inline, which teaches the track/chip relationship
 * better than a pre-made track would.
 */
export function createSong(name = "Untitled Song", overrides: Partial<Song> = {}): Song {
  return {
    schemaVersion: 1,
    metadata: createMetadata(name),
    tempo: { ...DEFAULT_TEMPO },
    lengthBars: DEFAULT_LENGTH_BARS,
    key: { root: 0, scale: "major" },
    chords: [],
    sections: [],
    tracks: [],
    patterns: {},
    instruments: {},
    master: { ...DEFAULT_MASTER },
    ...overrides,
  };
}

/** Rows in one bar for a song's time signature. */
export function songRowsPerBar(song: Song): number {
  return song.tempo.rowsPerBeat * song.tempo.beatsPerBar;
}
