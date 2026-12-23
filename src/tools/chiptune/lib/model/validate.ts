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

import type {
  AyInstrument,
  ChipConfig,
  ChipKind,
  ChordEvent,
  Instrument,
  InstrumentCategory,
  Macro,
  Note,
  SectionMarker,
  SidInstrument,
  Song,
  SongKey,
  SongMetadata,
} from "@/tools/chiptune/lib/types";
import { defaultInstrumentFor } from "@/tools/chiptune/lib/audio/instruments/presets";
import {
  createSong,
  defaultChipConfig,
  DEFAULT_TEMPO,
  MAX_BPM,
  MAX_LENGTH_BARS,
  MIN_BPM,
} from "@/tools/chiptune/lib/model/defaults";
import { CHORD_INTERVALS } from "@/tools/chiptune/lib/theory/chords";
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

/**
 * Whether two values hold the same JSON, whatever order their keys are in.
 * How a reader below tells that it changed nothing, and so has nothing to
 * report: a song the studio wrote must come back without an issue.
 */
function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left).filter((key) => left[key] !== undefined);
  if (keys.length !== Object.keys(right).filter((key) => right[key] !== undefined).length) return false;
  return keys.every((key) => Object.hasOwn(right, key) && sameJson(left[key], right[key]));
}

/** An id a file may not use: as a key it is the object's prototype, not an entry. */
const isUnusableId = (id: string) => id === "__proto__";

/** The most steps a macro may have, and the range a step may take: every macro's own range lies inside it. */
const MAX_MACRO_STEPS = 1024;
const MACRO_STEP_LIMIT = 4095;

/** A macro, or `fallback` when the file's is not one. Its markers point into its steps, or nowhere. */
function readMacro(value: unknown, fallback: Macro): Macro {
  if (!isRecord(value) || !Array.isArray(value.steps)) return fallback;
  const steps = value.steps.slice(0, MAX_MACRO_STEPS).map((step) => numberOr(step, 0, -MACRO_STEP_LIMIT, MACRO_STEP_LIMIT));
  const marker = (at: unknown) => (typeof at === "number" && Number.isInteger(at) && at >= 0 && at < steps.length ? at : null);
  return { steps, loopStart: marker(value.loopStart), releaseStart: marker(value.releaseStart) };
}

/**
 * An optional macro: null where the instrument has none. One with no steps
 * is none either, which is how the editor stores it; read as an empty macro
 * it silenced a SID pulse voice, whose width it gave as 0 at every tick.
 */
function readOptionalMacro(value: unknown, fallback: Macro | null): Macro | null {
  if (value === null) return null;
  if (value === undefined) return fallback;
  const macro = readMacro(value, fallback ?? { steps: [], loopStart: null, releaseStart: null });
  return macro.steps.length > 0 ? macro : null;
}

const booleanOr = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

const CATEGORIES: readonly InstrumentCategory[] = ["lead", "bass", "pad", "drum", "fx"];

/**
 * Read an instrument, filling whatever is missing from its chip's default.
 *
 * The instrument driver reads every field of the instrument a note names:
 * the steps of each macro, the envelope, the waveform. A file's instrument
 * that was only `{ chip: "ay" }` passed as one and threw there, on every
 * render of the song. Null when it is for no chip the studio has.
 */
function readInstrument(id: string, value: unknown): Instrument | null {
  if (!isRecord(value) || (value.chip !== "ay" && value.chip !== "sid")) return null;
  const fallback = defaultInstrumentFor(value.chip);
  const vibrato = isRecord(value.vibrato) ? value.vibrato : {};
  const base = {
    id,
    name: typeof value.name === "string" ? value.name : fallback.name,
    category: CATEGORIES.includes(value.category as InstrumentCategory) ? (value.category as InstrumentCategory) : fallback.category,
    arpeggio: readMacro(value.arpeggio, fallback.arpeggio),
    pitch: readMacro(value.pitch, fallback.pitch),
    vibrato: {
      depthCents: numberOr(vibrato.depthCents, fallback.vibrato.depthCents, 0, 2400),
      rateHz: numberOr(vibrato.rateHz, fallback.vibrato.rateHz, 0, 100),
      delayTicks: numberOr(vibrato.delayTicks, fallback.vibrato.delayTicks, 0, 100000),
    },
  };

  if (fallback.chip === "ay") {
    const envelope = isRecord(value.hardwareEnvelope) ? value.hardwareEnvelope : {};
    const instrument: AyInstrument = {
      ...base,
      chip: "ay",
      volume: readMacro(value.volume, fallback.volume),
      toneEnabled: booleanOr(value.toneEnabled, fallback.toneEnabled),
      noiseEnabled: booleanOr(value.noiseEnabled, fallback.noiseEnabled),
      noisePeriod: numberOr(value.noisePeriod, fallback.noisePeriod, 0, 31),
      noiseMacro: readOptionalMacro(value.noiseMacro, fallback.noiseMacro),
      hardwareEnvelope: {
        enabled: booleanOr(envelope.enabled, fallback.hardwareEnvelope.enabled),
        shape: Math.round(numberOr(envelope.shape, fallback.hardwareEnvelope.shape, 0, 15)),
        period: numberOr(envelope.period, fallback.hardwareEnvelope.period, 0, 65535),
        syncToNote: booleanOr(envelope.syncToNote, fallback.hardwareEnvelope.syncToNote),
      },
    };
    return instrument;
  }

  const waveform = isRecord(value.waveform) ? value.waveform : {};
  const adsr = isRecord(value.adsr) ? value.adsr : {};
  const nibble = (raw: unknown, otherwise: number) => Math.round(numberOr(raw, otherwise, 0, 15));
  const instrument: SidInstrument = {
    ...base,
    chip: "sid",
    waveform: {
      triangle: booleanOr(waveform.triangle, fallback.waveform.triangle),
      sawtooth: booleanOr(waveform.sawtooth, fallback.waveform.sawtooth),
      pulse: booleanOr(waveform.pulse, fallback.waveform.pulse),
      noise: booleanOr(waveform.noise, fallback.waveform.noise),
    },
    pulseWidth: numberOr(value.pulseWidth, fallback.pulseWidth, 0, 4095),
    pulseWidthMacro: readOptionalMacro(value.pulseWidthMacro, fallback.pulseWidthMacro),
    adsr: {
      attack: nibble(adsr.attack, fallback.adsr.attack),
      decay: nibble(adsr.decay, fallback.adsr.decay),
      sustain: nibble(adsr.sustain, fallback.adsr.sustain),
      release: nibble(adsr.release, fallback.adsr.release),
    },
    ringMod: booleanOr(value.ringMod, fallback.ringMod),
    hardSync: booleanOr(value.hardSync, fallback.hardSync),
    routeThroughFilter: booleanOr(value.routeThroughFilter, fallback.routeThroughFilter),
    gateOffOnNoteEnd: booleanOr(value.gateOffOnNoteEnd, fallback.gateOffOnNoteEnd),
  };
  return instrument;
}

/** The most rows into a song anything may start, as a clip's start is read. */
const MAX_ROW = 1000000;

/**
 * Read a chord, or null when it is not one.
 *
 * The chord track looks a chord's quality up to find its notes, so one of a
 * quality nobody knows threw in the piano roll - as did a null in the list.
 */
function readChord(value: unknown, index: number): ChordEvent | null {
  if (!isRecord(value)) return null;
  const { startRow, lengthRows, root, quality } = value;
  if (typeof quality !== "string" || !Object.hasOwn(CHORD_INTERVALS, quality)) return null;
  if (![startRow, lengthRows, root].every((field) => typeof field === "number" && Number.isFinite(field))) return null;
  return {
    id: typeof value.id === "string" ? value.id : `chord-${index}`,
    startRow: Math.round(numberOr(startRow, 0, 0, MAX_ROW)),
    lengthRows: Math.round(numberOr(lengthRows, 1, 1, MAX_ROW)),
    root: Math.round(numberOr(root, 0, 0, 11)),
    quality: quality as ChordEvent["quality"],
  };
}

/** Read a section marker, or null when it is not an object at all. A name or colour that is not text gets a plain one. */
function readSection(value: unknown, index: number): SectionMarker | null {
  if (!isRecord(value)) return null;
  return {
    id: typeof value.id === "string" ? value.id : `section-${index}`,
    startRow: Math.round(numberOr(value.startRow, 0, 0, MAX_ROW)),
    name: typeof value.name === "string" ? value.name : "Section",
    color: typeof value.color === "string" ? value.color : "#00f5ff",
  };
}

/**
 * The two fields a note may carry beyond the ones every note has. They were
 * left out when a note was rebuilt, so a voice lock or a slide in a file was
 * gone after the first save.
 */
function readNoteExtras(note: Record<string, unknown>): Pick<Note, "voiceLock" | "slideToNextSemitones"> {
  const { voiceLock, slideToNextSemitones: slide } = note;
  return {
    ...(voiceLock === 0 || voiceLock === 1 || voiceLock === 2 ? { voiceLock } : {}),
    ...(typeof slide === "number" && Number.isFinite(slide) ? { slideToNextSemitones: Math.max(-127, Math.min(127, slide)) } : {}),
  };
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * Give every item of a list an id of its own, and report it if any had to
 * change.
 *
 * Edits find a note, a clip or a track by its id. A file could give two the
 * same one and it was kept: moving one note moved both, deleting one deleted
 * both, and a MIDI export gave the second of two tracks the first one's
 * notes. The first to use an id keeps it; each later one takes the id with a
 * number after it that nothing in the list has.
 */
function giveOwnIds(items: ReadonlyArray<{ id: string }>, path: string, what: string, issues: ValidationIssue[]): void {
  const used = new Set(items.map((item) => item.id));
  const seen = new Set<string>();
  // The number to try next for each id that repeats. A file can repeat one id
  // as often as it likes; looking from 2 again each time was quadratic, and a
  // few hundred thousand notes with one id froze the tab.
  const nextCopy = new Map<string, number>();
  let renamed = 0;

  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      continue;
    }
    const repeated = item.id;
    let copy = nextCopy.get(repeated) ?? 2;
    while (used.has(`${repeated}-${copy}`)) copy++;
    nextCopy.set(repeated, copy + 1);
    item.id = `${repeated}-${copy}`;
    used.add(item.id);
    seen.add(item.id);
    renamed++;
  }

  if (renamed > 0) {
    issues.push({
      path,
      message: `${plural(renamed, what)} repeated an id used before, and ${renamed === 1 ? "was given a new one" : "were given new ones"}.`,
      repaired: true,
    });
  }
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
    bpm: numberOr(tempo.bpm, DEFAULT_TEMPO.bpm, MIN_BPM, MAX_BPM),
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
  // Chords, sections and instruments were cast to their types unread.
  const rawChords = Array.isArray(input.chords) ? input.chords : [];
  song.chords = rawChords.map(readChord).filter((chord): chord is ChordEvent => chord !== null);
  if (song.chords.length !== rawChords.length) {
    issues.push({ path: "chords", message: `Dropped ${plural(rawChords.length - song.chords.length, "malformed chord")}.`, repaired: true });
  } else if (!sameJson(song.chords, rawChords)) {
    issues.push({ path: "chords", message: "Brought chords back into range.", repaired: true });
  }
  giveOwnIds(song.chords, "chords", "chord", issues);

  const rawSections = Array.isArray(input.sections) ? input.sections : [];
  song.sections = rawSections.map(readSection).filter((section): section is SectionMarker => section !== null);
  if (!sameJson(song.sections, rawSections)) {
    issues.push({ path: "sections", message: "Repaired or dropped malformed section markers.", repaired: true });
  }
  giveOwnIds(song.sections, "sections", "section marker", issues);

  song.instruments = {};
  for (const [id, value] of Object.entries(isRecord(input.instruments) ? input.instruments : {})) {
    const instrument = isUnusableId(id) ? null : readInstrument(id, value);
    if (!instrument) {
      issues.push({ path: `instruments.${quoted(id)}`, message: "Dropped a malformed instrument.", repaired: true });
      continue;
    }
    if (!sameJson(instrument, value)) {
      issues.push({ path: `instruments.${quoted(id)}`, message: `Repaired the instrument ${quoted(instrument.name)}.`, repaired: true });
    }
    song.instruments[id] = instrument;
  }

  // Patterns.
  song.patterns = {};
  const patterns = isRecord(input.patterns) ? input.patterns : {};
  for (const [id, value] of Object.entries(patterns)) {
    if (!isRecord(value) || isUnusableId(id)) {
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
      ...readNoteExtras(note),
    }));

    if (notes.length !== rawNotes.length) {
      issues.push({ path: `patterns.${quoted(id)}.notes`, message: "Dropped malformed notes.", repaired: true });
    }
    giveOwnIds(notes, `patterns.${quoted(id)}.notes`, "note", issues);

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

    // "constructor" and its like are on every object: not patterns of this song.
    const hasPattern = (clip: { patternId: string }) => Object.hasOwn(song.patterns, clip.patternId);
    const missing = clips.filter((clip) => !hasPattern(clip));
    if (missing.length > 0) {
      issues.push({
        path: `tracks[${index}].clips`,
        message: `Dropped ${missing.length} clip(s) whose pattern is missing.`,
        repaired: true,
      });
    }

    const kept = clips
      .filter(hasPattern)
      .sort((a, b) => a.startRow - b.startRow)
      .filter((clip, position, all) => position === 0 || all[position - 1].startRow !== clip.startRow);
    giveOwnIds(kept, `tracks[${index}].clips`, "clip", issues);

    return {
      id: typeof track.id === "string" ? track.id : `track-${index}`,
      name,
      chip,
      chipConfig: readChipConfig(track.chipConfig, chip),
      clips: kept,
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
  giveOwnIds(song.tracks, "tracks", "track", issues);

  return { song, issues };
}
