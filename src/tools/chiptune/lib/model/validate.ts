/**
 * Validating a song loaded from storage, a file or a share link.
 *
 * Anything crossing that boundary is untrusted — a hand-edited file, a truncated
 * URL, a song written by an older build. Rather than throwing on the first
 * problem, this collects every issue and, where it safely can, repairs the song
 * so a mostly-good file still opens.
 *
 * Repairs are reported, never silent: the import dialog lists them, so someone
 * who hand-edited a file learns what was changed. A value that is there and
 * is changed is a repair; one that is not there takes its default, and that
 * is not. Notes and clips, of which a song has many, are counted, not listed.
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
import { isRecord } from "@/core/lib/guards";
import { formatCount } from "@/core/lib/utils/formatting";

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

/** Told when a value that was there had to be changed, with what to say of it. */
type Changed = (message: string) => void;

/** Where a field's repairs are said: given the field's name, what to tell. */
type ChangedAt = (field: string) => Changed;

/** The most of a value from the file that an issue repeats. */
const MAX_QUOTED = 64;

/**
 * A value from the file, as an issue repeats it. Issues are shown on the page
 * and handed to agents, and a schema version, a pattern's id or a track's
 * name is as long as whoever wrote the file made it.
 */
const quoted = (value: string) => (value.length > MAX_QUOTED ? `${value.slice(0, MAX_QUOTED)}…` : value);

/** What a value from the file was, as an issue says it: text in quotes, a number as it is, and the kind of anything else. */
function was(value: unknown): string {
  if (typeof value === "string") return `"${quoted(value)}"`;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value === null) return "null";
  return Array.isArray(value) ? "a list" : `an ${typeof value}`;
}

/** A number inside its range. One that is not there is the fallback; one that is there and is changed is a repair. */
function numberOr(value: unknown, fallback: number, min: number, max: number, changed?: Changed): number {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    changed?.(`Was ${was(value)}, not a number; used ${fallback}.`);
    return fallback;
  }
  const held = Math.max(min, Math.min(max, value));
  if (held !== value) changed?.(`Was ${value}, out of range; used ${held}.`);
  return held;
}

/** As `numberOr`, and whole. */
function wholeOr(value: unknown, fallback: number, min: number, max: number, changed?: Changed): number {
  const held = numberOr(value, fallback, min, max, changed);
  const whole = Math.round(held);
  if (whole !== held) changed?.(`Was ${held}, not a whole number; used ${whole}.`);
  return whole;
}

/** Text, or the fallback. Null is how a file says "none", and is taken for a value that is not there. */
function stringOr(value: unknown, fallback?: string, changed?: Changed): string | undefined {
  if (typeof value === "string") return value;
  if (value !== undefined && value !== null) changed?.(`Was ${was(value)}, not text; ${fallback === undefined ? "left out" : `used "${fallback}"`}.`);
  return fallback;
}

function booleanOr(value: unknown, fallback: boolean, changed?: Changed): boolean {
  if (typeof value === "boolean") return value;
  if (value !== undefined) changed?.(`Was ${was(value)}, not true or false; used ${fallback}.`);
  return fallback;
}

/** One of the values a field may have, or the fallback. */
function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T, changed?: Changed): T {
  if ((allowed as readonly unknown[]).includes(value)) return value as T;
  if (value !== undefined) changed?.(`Was ${was(value)}, not one of ${allowed.join(", ")}; used ${fallback}.`);
  return fallback;
}

/** Read metadata field by field; a spread would carry through anything at all. */
function readMetadata(input: Record<string, unknown>, base: SongMetadata, at: ChangedAt): SongMetadata {
  const text = (field: keyof SongMetadata) => stringOr(input[field], undefined, at(field));
  if (input.id !== undefined && typeof input.id !== "string") at("id")(`Was ${was(input.id)}, not text; the song was given a new id.`);
  const read = {
    id: stringOr(input.id, base.id)!,
    name: stringOr(input.name, base.name)!,
    createdAt: numberOr(input.createdAt, base.createdAt, 0, Number.MAX_SAFE_INTEGER, at("createdAt")),
    updatedAt: numberOr(input.updatedAt, base.updatedAt, 0, Number.MAX_SAFE_INTEGER, at("updatedAt")),
    description: text("description"),
    author: text("author"),
    source: text("source"),
    manufacturer: text("manufacturer"),
    system: text("system"),
    chip: text("chip"),
    locale: text("locale"),
    isBuiltIn: input.isBuiltIn === true,
    isPinned: input.isPinned === true,
  };

  const tags = Array.isArray(input.tags) ? input.tags.filter((tag): tag is string => typeof tag === "string") : undefined;
  if (Array.isArray(input.tags) && tags!.length !== input.tags.length) {
    const dropped = input.tags.length - tags!.length;
    at("tags")(`Dropped ${dropped === 1 ? "1 tag that was" : `${dropped} tags that were`} not text.`);
  } else if (input.tags !== undefined && input.tags !== null && !Array.isArray(input.tags)) {
    at("tags")(`Was ${was(input.tags)}, not a list; left out.`);
  }
  return { ...read, tags };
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

/**
 * Read a chip configuration, filling anything missing from the chip's
 * defaults. With `at`, each setting that had to be changed is said by name.
 */
export function readChipConfig(value: unknown, chip: ChipKind, at?: ChangedAt): ChipConfig {
  const fallback = defaultChipConfig(chip);
  if (!isRecord(value) || value.kind !== chip) return fallback;

  if (fallback.kind === "ay") {
    return {
      kind: "ay",
      variant: oneOf(value.variant, ["ay-3-8910", "ym2149"], "ay-3-8910", at?.("variant")),
      clockHz: numberOr(value.clockHz, fallback.clockHz, 100000, 8000000, at?.("clockHz")),
      stereoMode: oneOf(value.stereoMode, ["mono", "abc", "acb"], "mono", at?.("stereoMode")),
    };
  }

  const filter = isRecord(value.filter) ? value.filter : {};
  return {
    kind: "sid",
    model: oneOf(value.model, ["6581", "8580"], "6581", at?.("model")),
    clockHz: numberOr(value.clockHz, fallback.clockHz, 100000, 8000000, at?.("clockHz")),
    filterCharacter: oneOf(value.filterCharacter, ["6581-average", "6581-bright", "8580-linear"], "6581-average", at?.("filterCharacter")),
    filter: {
      cutoff: wholeOr(filter.cutoff, fallback.filter.cutoff, 0, 2047, at?.("filter.cutoff")),
      resonance: wholeOr(filter.resonance, fallback.filter.resonance, 0, 15, at?.("filter.resonance")),
      lowpass: booleanOr(filter.lowpass, true, at?.("filter.lowpass")),
      bandpass: booleanOr(filter.bandpass, false, at?.("filter.bandpass")),
      highpass: booleanOr(filter.highpass, false, at?.("filter.highpass")),
    },
    volume: wholeOr(value.volume, fallback.volume, 0, 15, at?.("volume")),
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

/** What an instrument can be filed under, in the order the pickers list them. */
export const INSTRUMENT_CATEGORIES: readonly InstrumentCategory[] = ["lead", "bass", "pad", "drum", "fx"];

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
    category: INSTRUMENT_CATEGORIES.includes(value.category as InstrumentCategory) ? (value.category as InstrumentCategory) : fallback.category,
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

/** The longest a pattern may be, and so the longest note in one. */
export const MAX_PATTERN_ROWS = 100000;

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
function readNoteExtras(note: Record<string, unknown>, changed: () => void): Pick<Note, "voiceLock" | "slideToNextSemitones"> {
  const { voiceLock, slideToNextSemitones: slide } = note;
  const locked = voiceLock === 0 || voiceLock === 1 || voiceLock === 2;
  const slides = typeof slide === "number" && Number.isFinite(slide);
  const held = slides ? Math.max(-127, Math.min(127, slide)) : 0;
  if ((voiceLock !== undefined && !locked) || (slide !== undefined && (!slides || held !== slide))) changed();
  return {
    ...(locked ? { voiceLock } : {}),
    ...(slides ? { slideToNextSemitones: held } : {}),
  };
}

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
      message: `${formatCount(renamed, what)} repeated an id used before, and ${renamed === 1 ? "was given a new one" : "were given new ones"}.`,
      repaired: true,
    });
  }
}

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

  /** Where a value's repair is said: an issue of its own, at its path. */
  const at = (path: string): Changed => (message) => issues.push({ path, message, repaired: true });

  const base = createSong(input.metadata.name);
  const song: Song = { ...base, metadata: readMetadata(input.metadata, base.metadata, (field) => at(`metadata.${field}`)) };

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
    bpm: numberOr(tempo.bpm, DEFAULT_TEMPO.bpm, MIN_BPM, MAX_BPM, at("tempo.bpm")),
    rowsPerBeat: wholeOr(tempo.rowsPerBeat, DEFAULT_TEMPO.rowsPerBeat, 1, 16, at("tempo.rowsPerBeat")),
    beatsPerBar: wholeOr(tempo.beatsPerBar, DEFAULT_TEMPO.beatsPerBar, 1, 16, at("tempo.beatsPerBar")),
    swing: numberOr(tempo.swing, 0, 0, 1, at("tempo.swing")),
  };
  if (!isRecord(input.tempo)) {
    issues.push({ path: "tempo", message: "Missing tempo; used the default.", repaired: true });
  }

  song.lengthBars = wholeOr(input.lengthBars, base.lengthBars, 0, MAX_LENGTH_BARS, at("lengthBars"));
  const master = isRecord(input.master) ? input.master : {};
  song.master = {
    volume: numberOr(master.volume, base.master.volume, 0, 1, at("master.volume")),
    limiter: booleanOr(master.limiter, true, at("master.limiter")),
  };
  song.key = readKey(input.key);
  if (isRecord(input.key) && song.key === null) {
    issues.push({ path: "key", message: "Dropped an unrecognized key.", repaired: true });
  }
  // Chords, sections and instruments were cast to their types unread.
  const rawChords = Array.isArray(input.chords) ? input.chords : [];
  song.chords = rawChords.map(readChord).filter((chord): chord is ChordEvent => chord !== null);
  if (song.chords.length !== rawChords.length) {
    issues.push({ path: "chords", message: `Dropped ${formatCount(rawChords.length - song.chords.length, "malformed chord")}.`, repaired: true });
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
    const inPattern = (field: string) => at(`patterns.${quoted(id)}.${field}`);
    const lengthRows = wholeOr(value.lengthRows, 16, 1, MAX_PATTERN_ROWS, inPattern("lengthRows"));
    const name = stringOr(value.name, "Pattern", inPattern("name"))!;
    const editorMode = oneOf(value.editorMode, ["piano", "drums"], "piano", inPattern("editorMode"));
    const color = stringOr(value.color, "#00f5ff", inPattern("color"))!;
    const rawNotes = Array.isArray(value.notes) ? value.notes : [];
    // A song has many notes: the ones brought back into range are counted, not listed.
    let corrected = 0;
    const notes = rawNotes.filter(isRecord).map((note, index) => {
      let touched = false;
      const mark = () => {
        touched = true;
      };
      const startRow = wholeOr(note.startRow, 0, 0, lengthRows - 1, mark);
      const length = wholeOr(note.lengthRows, 1, 1, lengthRows, mark);
      // Trim anything that would run past the loop; the sequencer would cut it
      // there anyway, and leaving it invites confusing edits.
      const fits = Math.min(length, lengthRows - startRow);
      if (fits !== length) mark();
      const read = {
        id: typeof note.id === "string" ? note.id : `${id}-note-${index}`,
        startRow,
        lengthRows: fits,
        pitch: wholeOr(note.pitch, 60, 0, 127, mark),
        instrumentId: stringOr(note.instrumentId, "", mark)!,
        velocity: numberOr(note.velocity, 1, 0, 1, mark),
        ...readNoteExtras(note, mark),
      };
      if (touched) corrected++;
      return read;
    });

    if (notes.length !== rawNotes.length) {
      issues.push({ path: `patterns.${quoted(id)}.notes`, message: "Dropped malformed notes.", repaired: true });
    }
    if (corrected > 0) inPattern("notes")(`Brought ${formatCount(corrected, "note")} back into range.`);
    giveOwnIds(notes, `patterns.${quoted(id)}.notes`, "note", issues);

    song.patterns[id] = { id, name, lengthRows, editorMode, notes, color };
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
    const inTrack = (field: string) => at(`tracks[${index}].${field}`);
    const chip = oneOf(track.chip, ["ay", "sid"], "ay", inTrack("chip"));
    const name = stringOr(track.name, `Track ${index + 1}`, inTrack("name"))!;

    if (!isRecord(track.chipConfig) || track.chipConfig.kind !== chip) {
      issues.push({
        path: `tracks[${index}].chipConfig`,
        message: `Rebuilt mismatched chip settings for ${quoted(name)}.`,
        repaired: true,
      });
    }

    // As a pattern's notes are: the clips brought back into range are counted.
    let corrected = 0;
    const clips = (Array.isArray(track.clips) ? track.clips : []).filter(isRecord).map((clip, clipIndex) => {
      let touched = false;
      const mark = () => {
        touched = true;
      };
      const read = {
        id: typeof clip.id === "string" ? clip.id : `clip-${index}-${clipIndex}`,
        patternId: typeof clip.patternId === "string" ? clip.patternId : "",
        startRow: wholeOr(clip.startRow, 0, 0, 1000000, mark),
        loopMode: oneOf(clip.loopMode, ["untilNext", "once"], "untilNext", mark),
        repeats: wholeOr(clip.repeats, 1, 1, 10000, mark),
        transposeSemitones: wholeOr(clip.transposeSemitones, 0, -48, 48, mark),
      };
      if (touched) corrected++;
      return read;
    });
    if (corrected > 0) inTrack("clips")(`Brought ${formatCount(corrected, "clip")} back into range.`);

    // "constructor" and its like are on every object: not patterns of this song.
    const hasPattern = (clip: { patternId: string }) => Object.hasOwn(song.patterns, clip.patternId);
    const missing = clips.filter((clip) => !hasPattern(clip));
    if (missing.length > 0) {
      issues.push({
        path: `tracks[${index}].clips`,
        message: `Dropped ${formatCount(missing.length, "clip")} whose pattern is missing.`,
        repaired: true,
      });
    }

    // One clip to a row: a track plays one at a time, and the first to start there is the one kept.
    const placed = clips.filter(hasPattern).sort((a, b) => a.startRow - b.startRow);
    const kept = placed.filter((clip, position, all) => position === 0 || all[position - 1].startRow !== clip.startRow);
    if (kept.length !== placed.length) {
      const dropped = placed.length - kept.length;
      inTrack("clips")(`Dropped ${dropped === 1 ? "1 clip that starts" : `${dropped} clips that start`} on the row of another.`);
    }
    giveOwnIds(kept, `tracks[${index}].clips`, "clip", issues);

    return {
      id: stringOr(track.id, `track-${index}`, inTrack("id"))!,
      name,
      chip,
      chipConfig: readChipConfig(track.chipConfig, chip, (field) => inTrack(`chipConfig.${field}`)),
      clips: kept,
      volume: numberOr(track.volume, 0.8, 0, 1, inTrack("volume")),
      pan: numberOr(track.pan, 0, -1, 1, inTrack("pan")),
      muted: booleanOr(track.muted, false, inTrack("muted")),
      soloed: booleanOr(track.soloed, false, inTrack("soloed")),
      color: stringOr(track.color, "#ff2a6d", inTrack("color"))!,
    } as Song["tracks"][number];
  });

  if (song.tracks.length !== rawTracks.length) {
    issues.push({ path: "tracks", message: "Dropped malformed tracks.", repaired: true });
  }
  giveOwnIds(song.tracks, "tracks", "track", issues);

  return { song, issues };
}
