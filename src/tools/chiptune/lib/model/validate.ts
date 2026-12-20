/**
 * Validating a song loaded from storage, a file or a share link.
 *
 * Anything crossing that boundary is untrusted — a hand-edited file, a truncated
 * URL, a song written by an older build. Rather than throwing on the first
 * problem, this collects every issue and, where it safely can, repairs the song
 * so a mostly-good file still opens.
 *
 * Repairs are reported, never silent: the import dialog lists them, so someone
 * who hand-edited a file learns what was changed.
 */

import type { ChipConfig, ChipKind, Song, SongKey, SongMetadata } from "@/tools/chiptune/lib/types";
import { createSong, defaultChipConfig, DEFAULT_TEMPO, MAX_LENGTH_BARS } from "@/tools/chiptune/lib/model/defaults";
import { SCALE_INTERVALS } from "@/tools/chiptune/lib/theory/scales";

export interface ValidationIssue {
  /** Dotted path to the offending field, for the import dialog. */
  path: string;
  message: string;
  /** True when the loader could fix it and carry on. */
  repaired: boolean;
}

export interface ValidationResult {
  /** The repaired song, or null when nothing usable could be recovered. */
  song: Song | null;
  issues: ValidationIssue[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numberOr(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function stringOr(value: unknown, fallback?: string): string | undefined {
  return typeof value === "string" ? value : fallback;
}

/** Read metadata field by field; a spread would carry through anything at all. */
function readMetadata(input: Record<string, unknown>, base: SongMetadata): SongMetadata {
  return {
    id: stringOr(input.id, base.id)!,
    name: stringOr(input.name, base.name)!,
    createdAt: numberOr(input.createdAt, base.createdAt, 0, Number.MAX_SAFE_INTEGER),
    updatedAt: numberOr(input.updatedAt, base.updatedAt, 0, Number.MAX_SAFE_INTEGER),
    description: stringOr(input.description),
    author: stringOr(input.author),
    source: stringOr(input.source),
    manufacturer: stringOr(input.manufacturer),
    system: stringOr(input.system),
    chip: stringOr(input.chip),
    locale: stringOr(input.locale),
    isBuiltIn: input.isBuiltIn === true,
    isPinned: input.isPinned === true,
    tags: Array.isArray(input.tags) ? input.tags.filter((tag): tag is string => typeof tag === "string") : undefined,
  };
}

/**
 * Read a key, or `null` if it is not one.
 *
 * A bad root or an unknown scale would otherwise reach scale lock and throw
 * while someone was drawing notes.
 */
function readKey(value: unknown): SongKey | null {
  if (!isRecord(value)) return null;
  const { root, scale } = value;
  if (typeof root !== "number" || !Number.isInteger(root) || root < 0 || root > 11) return null;
  if (typeof scale !== "string" || !(scale in SCALE_INTERVALS)) return null;
  return { root, scale: scale as SongKey["scale"] };
}

/** Read a chip configuration, filling anything missing from the chip's defaults. */
function readChipConfig(value: unknown, chip: ChipKind): ChipConfig {
  const fallback = defaultChipConfig(chip);
  if (!isRecord(value) || value.kind !== chip) return fallback;

  if (fallback.kind === "ay") {
    return {
      kind: "ay",
      variant: value.variant === "ym2149" ? "ym2149" : "ay-3-8910",
      clockHz: numberOr(value.clockHz, fallback.clockHz, 100000, 8000000),
      stereoMode: value.stereoMode === "abc" || value.stereoMode === "acb" ? value.stereoMode : "mono",
    };
  }

  const filter = isRecord(value.filter) ? value.filter : {};
  const character = value.filterCharacter;
  return {
    kind: "sid",
    model: value.model === "8580" ? "8580" : "6581",
    clockHz: numberOr(value.clockHz, fallback.clockHz, 100000, 8000000),
    filterCharacter:
      character === "6581-bright" || character === "8580-linear" ? character : "6581-average",
    filter: {
      cutoff: Math.round(numberOr(filter.cutoff, fallback.filter.cutoff, 0, 2047)),
      resonance: Math.round(numberOr(filter.resonance, fallback.filter.resonance, 0, 15)),
      lowpass: filter.lowpass !== false,
      bandpass: filter.bandpass === true,
      highpass: filter.highpass === true,
    },
    volume: Math.round(numberOr(value.volume, fallback.volume, 0, 15)),
  };
}

/** The most of a value from the file that an issue repeats. */
const MAX_QUOTED = 64;

/**
 * A value from the file, as an issue repeats it. Issues are shown on the page
 * and handed to agents, and a schema version, a pattern's id or a track's
 * name is as long as whoever wrote the file made it.
 */
const quoted = (value: string) => (value.length > MAX_QUOTED ? `${value.slice(0, MAX_QUOTED)}…` : value);

/**
 * Check and repair a parsed song.
 *
 * Returns `song: null` only when the input is not a song-shaped object at all;
 * every other problem is repaired and reported.
 */
export function validateSong(input: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isRecord(input)) {
    return { song: null, issues: [{ path: "", message: "Not a song file.", repaired: false }] };
  }
  if (!isRecord(input.metadata) || typeof input.metadata.name !== "string") {
    return { song: null, issues: [{ path: "metadata", message: "Missing song metadata.", repaired: false }] };
  }

  const base = createSong(input.metadata.name);
  const song: Song = { ...base, metadata: readMetadata(input.metadata, base.metadata) };

  if (input.schemaVersion !== 1) {
    issues.push({
      path: "schemaVersion",
      message: `Unknown schema version ${quoted(String(input.schemaVersion))}; loaded as version 1.`,
      repaired: true,
    });
  }

  // Tempo.
  const tempo = isRecord(input.tempo) ? input.tempo : {};
  song.tempo = {
    bpm: numberOr(tempo.bpm, DEFAULT_TEMPO.bpm, 40, 300),
    rowsPerBeat: Math.round(numberOr(tempo.rowsPerBeat, DEFAULT_TEMPO.rowsPerBeat, 1, 16)),
    beatsPerBar: Math.round(numberOr(tempo.beatsPerBar, DEFAULT_TEMPO.beatsPerBar, 1, 16)),
    swing: numberOr(tempo.swing, 0, 0, 1),
  };
  if (!isRecord(input.tempo)) {
    issues.push({ path: "tempo", message: "Missing tempo; used the default.", repaired: true });
  }

  song.lengthBars = Math.round(numberOr(input.lengthBars, base.lengthBars, 0, MAX_LENGTH_BARS));
  song.master = {
    volume: numberOr(isRecord(input.master) ? input.master.volume : undefined, base.master.volume, 0, 1),
    limiter: isRecord(input.master) ? input.master.limiter !== false : true,
  };
  song.key = readKey(input.key);
  if (isRecord(input.key) && song.key === null) {
    issues.push({ path: "key", message: "Dropped an unrecognised key.", repaired: true });
  }
  song.chords = Array.isArray(input.chords) ? (input.chords as Song["chords"]) : [];
  song.sections = Array.isArray(input.sections) ? (input.sections as Song["sections"]) : [];
  song.instruments = isRecord(input.instruments) ? (input.instruments as Song["instruments"]) : {};

  // Patterns.
  song.patterns = {};
  const patterns = isRecord(input.patterns) ? input.patterns : {};
  for (const [id, value] of Object.entries(patterns)) {
    if (!isRecord(value)) {
      issues.push({ path: `patterns.${quoted(id)}`, message: "Dropped a malformed pattern.", repaired: true });
      continue;
    }
    const lengthRows = Math.round(numberOr(value.lengthRows, 16, 1, 100000));
    const rawNotes = Array.isArray(value.notes) ? value.notes : [];
    const notes = rawNotes.filter(isRecord).map((note, index) => ({
      id: typeof note.id === "string" ? note.id : `${id}-note-${index}`,
      startRow: Math.round(numberOr(note.startRow, 0, 0, lengthRows - 1)),
      lengthRows: Math.round(numberOr(note.lengthRows, 1, 1, lengthRows)),
      pitch: Math.round(numberOr(note.pitch, 60, 0, 127)),
      instrumentId: typeof note.instrumentId === "string" ? note.instrumentId : "",
      velocity: numberOr(note.velocity, 1, 0, 1),
    }));

    if (notes.length !== rawNotes.length) {
      issues.push({ path: `patterns.${quoted(id)}.notes`, message: "Dropped malformed notes.", repaired: true });
    }

    song.patterns[id] = {
      id,
      name: typeof value.name === "string" ? value.name : "Pattern",
      lengthRows,
      editorMode: value.editorMode === "drums" ? "drums" : "piano",
      notes: notes.map((note) => ({
        ...note,
        // Trim anything that would run past the loop; the sequencer would cut it
        // there anyway, and leaving it invites confusing edits.
        lengthRows: Math.min(note.lengthRows, lengthRows - note.startRow),
      })),
      color: typeof value.color === "string" ? value.color : "#00f5ff",
    };
  }

  // Tracks.
  //
  // A `tracks` that is not an array at all was coerced to `[]` and then compared
  // against `[]` at the end — `0 !== 0` — so `tracks: "not-an-array"` imported
  // as a silent 0-track song. The comparison can only ever catch *elements* that
  // were dropped, so the whole-field case is reported here.
  const rawTracks = Array.isArray(input.tracks) ? input.tracks : [];
  if (input.tracks !== undefined && !Array.isArray(input.tracks)) {
    issues.push({ path: "tracks", message: "Tracks were not a list; ignored.", repaired: true });
  }
  song.tracks = rawTracks.filter(isRecord).map((track, index) => {
    const chip = track.chip === "sid" ? "sid" : "ay";
    const name = typeof track.name === "string" ? track.name : `Track ${index + 1}`;

    if (!isRecord(track.chipConfig) || track.chipConfig.kind !== chip) {
      issues.push({
        path: `tracks[${index}].chipConfig`,
        message: `Rebuilt mismatched chip settings for ${quoted(name)}.`,
        repaired: true,
      });
    }

    const clips = (Array.isArray(track.clips) ? track.clips : []).filter(isRecord).map((clip, clipIndex) => ({
      id: typeof clip.id === "string" ? clip.id : `clip-${index}-${clipIndex}`,
      patternId: typeof clip.patternId === "string" ? clip.patternId : "",
      startRow: Math.round(numberOr(clip.startRow, 0, 0, 1000000)),
      loopMode: clip.loopMode === "once" ? ("once" as const) : ("untilNext" as const),
      repeats: Math.round(numberOr(clip.repeats, 1, 1, 10000)),
      transposeSemitones: Math.round(numberOr(clip.transposeSemitones, 0, -48, 48)),
    }));

    const missing = clips.filter((clip) => !song.patterns[clip.patternId]);
    if (missing.length > 0) {
      issues.push({
        path: `tracks[${index}].clips`,
        message: `Dropped ${missing.length} clip(s) whose pattern is missing.`,
        repaired: true,
      });
    }

    return {
      id: typeof track.id === "string" ? track.id : `track-${index}`,
      name,
      chip,
      chipConfig: readChipConfig(track.chipConfig, chip),
      clips: clips
        .filter((clip) => song.patterns[clip.patternId])
        .sort((a, b) => a.startRow - b.startRow)
        .filter((clip, position, all) => position === 0 || all[position - 1].startRow !== clip.startRow),
      volume: numberOr(track.volume, 0.8, 0, 1),
      pan: numberOr(track.pan, 0, -1, 1),
      muted: track.muted === true,
      soloed: track.soloed === true,
      color: typeof track.color === "string" ? track.color : "#ff2a6d",
    } as Song["tracks"][number];
  });

  if (song.tracks.length !== rawTracks.length) {
    issues.push({ path: "tracks", message: "Dropped malformed tracks.", repaired: true });
  }

  return { song, issues };
}
