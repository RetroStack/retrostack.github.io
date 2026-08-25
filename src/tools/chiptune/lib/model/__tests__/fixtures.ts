/**
 * Minimal builders for model tests.
 *
 * Every builder takes a partial override so a test states only the fields it
 * actually cares about — a loop-rule test should read as start rows and loop
 * modes, not as thirty lines of chip configuration.
 */

import type {
  Clip,
  ClipLoopMode,
  Note,
  Pattern,
  PatternId,
  Song,
  SongMetadata,
  Track,
} from "@/tools/chiptune/lib/types";

let counter = 0;

/** Deterministic ids, so a failing test names the same clip every run. */
export function testId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

export function resetTestIds(): void {
  counter = 0;
}

export function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: overrides.id ?? testId("note"),
    startRow: 0,
    lengthRows: 1,
    pitch: 60,
    instrumentId: "instrument-1",
    velocity: 1,
    ...overrides,
  };
}

export function makePattern(overrides: Partial<Pattern> = {}): Pattern {
  return {
    id: overrides.id ?? testId("pattern"),
    name: "Pattern",
    lengthRows: 16,
    editorMode: "piano",
    notes: [],
    color: "#00f5ff",
    ...overrides,
  };
}

export function makeClip(patternId: PatternId, overrides: Partial<Clip> = {}): Clip {
  return {
    id: overrides.id ?? testId("clip"),
    patternId,
    startRow: 0,
    loopMode: "once" as ClipLoopMode,
    repeats: 1,
    transposeSemitones: 0,
    ...overrides,
  };
}

export function makeTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: overrides.id ?? testId("track"),
    name: "Track",
    chip: "ay",
    chipConfig: { kind: "ay", variant: "ay-3-8910", clockHz: 1773400, stereoMode: "abc" },
    clips: [],
    volume: 1,
    pan: 0,
    muted: false,
    soloed: false,
    color: "#ff2a6d",
    ...overrides,
  };
}

export function makeMetadata(overrides: Partial<SongMetadata> = {}): SongMetadata {
  return {
    id: overrides.id ?? testId("song"),
    name: "Song",
    createdAt: 0,
    updatedAt: 0,
    ...overrides,
  };
}

export function makeSong(overrides: Partial<Song> = {}): Song {
  return {
    schemaVersion: 1,
    metadata: makeMetadata(),
    tempo: { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
    lengthBars: 0,
    key: null,
    chords: [],
    sections: [],
    tracks: [],
    patterns: {},
    instruments: {},
    master: { volume: 1, limiter: true },
    ...overrides,
  };
}

/**
 * Build a one-track song from a pattern length and a list of clip descriptions.
 *
 * Keeps the loop-rule tests to a single readable line per case.
 */
export function makeTrackSong(
  patternLength: number,
  clips: Array<Partial<Clip>>,
  songOverrides: Partial<Song> = {},
): { song: Song; track: Track; pattern: Pattern } {
  const pattern = makePattern({ lengthRows: patternLength });
  const track = makeTrack({ clips: clips.map((clip) => makeClip(pattern.id, clip)) });
  const song = makeSong({
    tracks: [track],
    patterns: { [pattern.id]: pattern },
    ...songOverrides,
  });
  return { song, track, pattern };
}
