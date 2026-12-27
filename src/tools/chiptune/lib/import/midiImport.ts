/**
 * Standard MIDI File import.
 *
 * The way back for what `lib/export/midi.ts` sends out: a melody written
 * somewhere else, or one of these songs taken into a DAW and changed there.
 * MIDI carries notes, not sound, so what comes in is the notes, the tempo and
 * the time signature. Each part becomes a track with one clip, played once.
 *
 * A chip song holds less than a MIDI file can: one tempo, bars of whole
 * quarter-note beats, notes that start on rows, three notes at once on a
 * chip. Whatever is changed or left out to fit is reported as an issue, the
 * way the validator reports a repair, so the import page can show it before
 * the song is made.
 *
 * Formats 0 and 1 are read. A format 0 file has one track for every channel,
 * so each channel that has notes becomes a track.
 *
 * The file is not trusted. Every read is checked against the end of its
 * chunk, a length a chunk claims is held to the bytes that are there, and the
 * notes taken are capped, so no file makes this allocate more than it holds.
 *
 * Reference: MIDI 1.0 Detailed Specification, "Standard MIDI Files 1.0"
 * (MMA RP-001).
 *
 * @module tools/chiptune/lib/import/midiImport
 */

import { defaultInstrumentFor } from "@/tools/chiptune/lib/audio/instruments/presets";
import { createClip, createNote, createPattern, createSong, createTrack, MAX_BPM, MAX_LENGTH_BARS, MIN_BPM } from "@/tools/chiptune/lib/model/defaults";
import { TRACK_NAME_MAX_LENGTH } from "@/tools/chiptune/lib/model/trackName";
import { SONG_NAME_MAX_LENGTH } from "@/tools/chiptune/lib/model/songName";
import { MAX_PATTERN_ROWS, type ValidationIssue } from "@/tools/chiptune/lib/model/validate";
import { allocateVoices } from "@/tools/chiptune/lib/model/voiceAllocator";
import type { ChipKind, Instrument, Note, Pattern, Song, Track } from "@/tools/chiptune/lib/types";

/** The most notes an import takes. A file can hold millions in a few megabytes. */
export const MAX_IMPORTED_NOTES = 100_000;

/** The most tracks an import makes. A file can name a track for every note it has. */
export const MAX_IMPORTED_TRACKS = 64;

/** How much of a name in the file is read: a name is cut to its limit afterwards. */
const NAME_BYTES = 512;

/** The General MIDI percussion channel, counted from 0. */
const PERCUSSION_CHANNEL = 9;

/** Rows to the beat an import may use, coarsest first: sixteenths unless the notes need finer. */
const ROWS_PER_BEAT = [4, 8, 12, 16] as const;

export interface MidiImportResult {
  song: Song;
  /** What was changed or left out to fit a chip song. */
  issues: ValidationIssue[];
}

/** Whether these bytes begin as a MIDI file does. */
export function isMidiFile(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64;
}

/** A note as the file has it: where it starts and ends, in ticks. */
interface RawNote {
  startTick: number;
  endTick: number;
  pitch: number;
  velocity: number;
}

/** The notes of one track on one channel. */
interface Part {
  name: string;
  channel: number;
  notes: RawNote[];
}

interface ParsedFile {
  ppq: number;
  songName: string;
  parts: Part[];
  /** The first tempo, in microseconds to the quarter note, and how often it changes after. */
  tempo: Setting<number>;
  /** The first time signature, as its numerator and the power of two under it. */
  signature: Setting<[number, number]>;
  /** Notes the file has, taken or not. */
  noteCount: number;
  /** Parts the file has, taken or not. */
  partCount: number;
  truncated: boolean;
}

/** Something a song has one of and a file may set many times: the first, and a count of the changes. */
interface Setting<T> {
  first: T | null;
  last: T | null;
  changes: number;
}

function set<T>(setting: Setting<T>, value: T, same: (a: T, b: T) => boolean): void {
  if (setting.first === null) setting.first = value;
  else if (setting.last !== null && !same(setting.last, value)) setting.changes++;
  setting.last = value;
}

/** Thrown inside the parser for a read past the end of a chunk. */
class EndOfData extends Error {}

/** Reads a chunk's bytes in order, and never past its end. */
class Reader {
  constructor(
    private readonly bytes: Uint8Array,
    public at: number,
    private readonly end: number,
  ) {}

  get done(): boolean {
    return this.at >= this.end;
  }

  u8(): number {
    if (this.at >= this.end) throw new EndOfData();
    return this.bytes[this.at++];
  }

  peek(): number {
    if (this.at >= this.end) throw new EndOfData();
    return this.bytes[this.at];
  }

  /** A variable-length quantity: seven bits a byte, at most four bytes. */
  varLength(): number {
    let value = 0;
    for (let count = 0; count < 4; count++) {
      const byte = this.u8();
      value = value * 128 + (byte & 0x7f);
      if ((byte & 0x80) === 0) return value;
    }
    return value;
  }

  take(length: number): Uint8Array {
    if (length > this.end - this.at) throw new EndOfData();
    const taken = this.bytes.subarray(this.at, this.at + length);
    this.at += length;
    return taken;
  }
}

const u16At = (bytes: Uint8Array, at: number) => bytes[at] * 256 + bytes[at + 1];
const u32At = (bytes: Uint8Array, at: number) => ((bytes[at] * 256 + bytes[at + 1]) * 256 + bytes[at + 2]) * 256 + bytes[at + 3];
const chunkId = (bytes: Uint8Array, at: number) => String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);

/** A name from a text event: what can be read of it, without control characters. */
function textOf(data: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: false })
    .decode(data.subarray(0, NAME_BYTES))
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
    .trim();
}

/** Read one track chunk: its name, the song-wide events it carries, and its notes by channel. */
function readTrack(reader: Reader, file: ParsedFile): { name: string; channels: Map<number, RawNote[]> } {
  const channels = new Map<number, RawNote[]>();
  /** Notes that have started and not ended, by channel and pitch. */
  const sounding = new Map<number, RawNote>();
  let name = "";
  let tick = 0;
  let running = 0;

  const start = (channel: number, pitch: number, velocity: number) => {
    end(channel, pitch);
    file.noteCount++;
    if (file.noteCount > MAX_IMPORTED_NOTES) return;
    const note: RawNote = { startTick: tick, endTick: tick, pitch, velocity };
    sounding.set(channel * 128 + pitch, note);
    const notes = channels.get(channel);
    if (notes) notes.push(note);
    else channels.set(channel, [note]);
  };
  const end = (channel: number, pitch: number) => {
    const note = sounding.get(channel * 128 + pitch);
    if (!note) return;
    note.endTick = tick;
    sounding.delete(channel * 128 + pitch);
  };

  try {
    while (!reader.done) {
      tick += reader.varLength();
      let status = reader.peek();
      if (status < 0x80) {
        // No status of its own: the one before it stands. With none before, the track is not readable.
        if (running === 0) throw new EndOfData();
        status = running;
      } else {
        reader.at++;
        if (status < 0xf0) running = status;
      }

      if (status === 0xff) {
        const type = reader.u8();
        const data = reader.take(reader.varLength());
        if (type === 0x2f) break;
        if (type === 0x03 && name === "") name = textOf(data);
        else if (type === 0x51 && data.length >= 3) set(file.tempo, (data[0] * 256 + data[1]) * 256 + data[2], (a, b) => a === b);
        else if (type === 0x58 && data.length >= 2) set(file.signature, [data[0], data[1]], (a, b) => a[0] === b[0] && a[1] === b[1]);
      } else if (status === 0xf0 || status === 0xf7) {
        reader.take(reader.varLength());
      } else if (status >= 0xf0) {
        // System common messages have no place in a file; step over what they would carry.
        reader.take(status === 0xf2 ? 2 : status === 0xf1 || status === 0xf3 ? 1 : 0);
      } else {
        const kind = status & 0xf0;
        const channel = status & 0x0f;
        const first = reader.u8() & 0x7f;
        const second = kind === 0xc0 || kind === 0xd0 ? 0 : reader.u8() & 0x7f;
        if (kind === 0x90 && second > 0) start(channel, first, second);
        else if (kind === 0x80 || kind === 0x90) end(channel, first);
      }
    }
  } catch (caught) {
    if (!(caught instanceof EndOfData)) throw caught;
    file.truncated = true;
  }

  // A note the track never ended lasts to the track's end.
  for (const note of sounding.values()) note.endTick = tick;
  return { name, channels };
}

/** Read the file's chunks. Throws, with words for the page, for a file that cannot be imported at all. */
function parseFile(bytes: Uint8Array): ParsedFile {
  if (!isMidiFile(bytes)) throw new Error("That is not a MIDI file.");
  if (bytes.length < 14 || u32At(bytes, 4) < 6) throw new Error("That MIDI file is damaged: its header is incomplete.");

  const format = u16At(bytes, 8);
  const division = u16At(bytes, 12);
  if (format > 1) throw new Error(`That MIDI file holds separate patterns (format ${format}), which cannot be imported.`);
  if (division & 0x8000) throw new Error("That MIDI file counts time in frames (SMPTE), which cannot be imported.");
  if (division === 0) throw new Error("That MIDI file is damaged: it has no ticks to the beat.");

  const file: ParsedFile = {
    ppq: division,
    songName: "",
    parts: [],
    tempo: { first: null, last: null, changes: 0 },
    signature: { first: null, last: null, changes: 0 },
    noteCount: 0,
    partCount: 0,
    truncated: false,
  };
  let at = 8 + u32At(bytes, 4);
  let trackIndex = 0;

  while (at + 8 <= bytes.length) {
    const id = chunkId(bytes, at);
    const claimed = u32At(bytes, at + 4);
    const bodyStart = at + 8;
    // A length the file does not have the bytes for is held to what is there.
    const bodyEnd = Math.min(bytes.length, bodyStart + claimed);
    if (bodyStart + claimed > bytes.length) file.truncated = true;
    at = bodyEnd;
    // A chunk that is not a track is another program's, and is passed over.
    if (id !== "MTrk") continue;

    const { name, channels } = readTrack(new Reader(bytes, bodyStart, bodyEnd), file);
    /*
     * Whose name it is. A format 0 file's one track is named for the song,
     * and so is a format 1 file's first track where it holds no notes, which
     * is how the song's own export writes it. Any other track's name is its
     * own, and its parts'.
     */
    const namesTheSong = format === 0 || (trackIndex === 0 && channels.size === 0);
    if (namesTheSong && file.songName === "") file.songName = name;
    for (const [channel, notes] of [...channels].sort(([a], [b]) => a - b)) {
      file.partCount++;
      if (file.parts.length >= MAX_IMPORTED_TRACKS) continue;
      const own = namesTheSong ? "" : name;
      file.parts.push({ name: own && channels.size > 1 ? `${own} (channel ${channel + 1})` : own, channel, notes });
    }
    trackIndex++;
  }
  if (at < bytes.length) file.truncated = true;
  return file;
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** The first grid every note starts on a row of, or sixteenths where none fits. */
function rowsPerBeatFor(parts: readonly Part[], ppq: number): number {
  for (const rows of ROWS_PER_BEAT) {
    if (parts.every((part) => part.notes.every((note) => (note.startTick * rows) % ppq === 0))) return rows;
  }
  return ROWS_PER_BEAT[0];
}

/** A file's name without its folder or its extension. */
function nameFromFile(fileName: string | undefined): string {
  const base = (fileName ?? "").split(/[\\/]/).pop() ?? "";
  return base.replace(/\.(mid|midi|smf)$/i, "").trim();
}

/**
 * Read a Standard MIDI File as a new song.
 *
 * Throws an `Error` whose message can be shown as it is for a file that is
 * not MIDI, is of a kind that cannot be imported, or has no notes.
 */
export function decodeMidiFile(bytes: Uint8Array, fileName?: string): MidiImportResult {
  const file = parseFile(bytes);
  if (file.parts.length === 0) throw new Error("That MIDI file has no notes.");
  const issues: ValidationIssue[] = [];
  const report = (path: string, message: string) => issues.push({ path, message, repaired: true });

  if (file.truncated) report("file", "The file ends in the middle of a track. What came before it is imported.");
  if (file.noteCount > MAX_IMPORTED_NOTES) {
    report("file", `The file has ${count(file.noteCount, "note", "notes")}. The first ${MAX_IMPORTED_NOTES.toLocaleString("en-US")} are imported.`);
  }
  if (file.partCount > MAX_IMPORTED_TRACKS) {
    report("tracks", `The file has ${count(file.partCount, "part", "parts")} with notes. The first ${MAX_IMPORTED_TRACKS} are imported.`);
  }

  // One tempo: the file's first, held to what a song plays.
  const fileBpm = file.tempo.first === null ? 120 : Math.round(60_000_000 / Math.max(1, file.tempo.first));
  const bpm = Math.max(MIN_BPM, Math.min(MAX_BPM, fileBpm));
  if (bpm !== fileBpm) report("tempo.bpm", `The file's tempo is ${fileBpm} BPM. A song's is ${MIN_BPM} to ${MAX_BPM}, so ${bpm} is used.`);
  if (file.tempo.changes > 0) {
    report("tempo.bpm", `The tempo changes ${count(file.tempo.changes, "time", "times")} in the file. A song has one tempo: the first, ${bpm} BPM, is used.`);
  }

  // A bar of whole quarter-note beats: 6/8 is three of them, 7/8 is none.
  const [numerator, power] = file.signature.first ?? [4, 2];
  const quarters = (numerator * 4) / 2 ** power;
  const wholeBeats = Number.isInteger(quarters) && quarters >= 1 && quarters <= 16;
  const beatsPerBar = wholeBeats ? quarters : 4;
  if (!wholeBeats) report("tempo.beatsPerBar", `The file is in ${numerator}/${2 ** power}. A song's bar is whole quarter-note beats, so four are used.`);
  if (file.signature.changes > 0) {
    report("tempo.beatsPerBar", `The time signature changes ${count(file.signature.changes, "time", "times")} in the file. The first is used.`);
  }

  const rowsPerBeat = rowsPerBeatFor(file.parts, file.ppq);
  const rowOf = (tick: number) => Math.round((tick * rowsPerBeat) / file.ppq);
  const total = file.parts.reduce((sum, part) => sum + part.notes.length, 0);
  const moved = file.parts.reduce((sum, part) => sum + part.notes.filter((note) => (note.startTick * rowsPerBeat) % file.ppq !== 0).length, 0);
  if (moved > 0) {
    report("tempo.rowsPerBeat", `${moved.toLocaleString("en-US")} of ${count(total, "note", "notes")} did not start on a row and ${moved === 1 ? "was" : "were"} moved to the nearest. Rows are sixteenth notes.`);
  }

  const rowsPerBar = rowsPerBeat * beatsPerBar;
  const tracks: Track[] = [];
  const patterns: Record<string, Pattern> = {};
  const instruments: Record<string, Instrument> = {};
  let endRow = 0;

  file.parts.forEach((part, index) => {
    const percussion = part.channel === PERCUSSION_CHANNEL;
    const name = (part.name || (percussion ? "Drums" : `Track ${index + 1}`)).slice(0, TRACK_NAME_MAX_LENGTH);
    const path = `tracks.${index}`;
    // MIDI does not say which chip: a name that says SID is believed, and every other part is an AY's.
    const chip: ChipKind = /\bsid\b/i.test(name) ? "sid" : "ay";
    const instrument = defaultInstrumentFor(chip);
    instruments[instrument.id] = instrument;
    if (percussion) report(path, `"${name}" is General MIDI percussion. Its notes come in as pitches, not as drum sounds.`);

    // One note to a row and a pitch: two that land together are one, the longer.
    const placed = new Map<string, Note>();
    let late = 0;
    for (const raw of part.notes) {
      const startRow = rowOf(raw.startTick);
      if (startRow >= MAX_PATTERN_ROWS) {
        late++;
        continue;
      }
      const lengthRows = Math.min(MAX_PATTERN_ROWS - startRow, Math.max(1, rowOf(raw.endTick) - startRow));
      const key = `${startRow}:${raw.pitch}`;
      const there = placed.get(key);
      if (there && there.lengthRows >= lengthRows) continue;
      placed.set(key, createNote({ startRow, lengthRows, pitch: raw.pitch, instrumentId: instrument.id, velocity: raw.velocity / 127 }));
    }
    if (late > 0) report(path, `"${name}": ${count(late, "note", "notes")} past row ${MAX_PATTERN_ROWS.toLocaleString("en-US")} dropped. A pattern is no longer.`);

    // A chip plays three notes at once: the ones with no voice left do not sound, and are not brought in.
    const all = [...placed.values()];
    const unvoiced = new Set(allocateVoices(all).dropped);
    if (unvoiced.size > 0) report(path, `"${name}": ${count(unvoiced.size, "note", "notes")} dropped. A chip plays three notes at once.`);
    const notes = all.filter((note) => !unvoiced.has(note.id));

    const lastRow = notes.reduce((last, note) => Math.max(last, note.startRow + note.lengthRows), 0);
    endRow = Math.max(endRow, lastRow);
    const pattern = createPattern({ name, notes, lengthRows: Math.min(MAX_PATTERN_ROWS, Math.max(rowsPerBar, Math.ceil(lastRow / rowsPerBar) * rowsPerBar)) });
    patterns[pattern.id] = pattern;
    tracks.push(createTrack(chip, index, { name, clips: [createClip(pattern.id, { loopMode: "once" })] }));
  });

  const songName = (file.songName || nameFromFile(fileName) || "Imported MIDI").slice(0, SONG_NAME_MAX_LENGTH);
  const song = createSong(songName, {
    tempo: { bpm, rowsPerBeat, beatsPerBar, swing: 0 },
    lengthBars: Math.max(1, Math.min(MAX_LENGTH_BARS, Math.ceil(endRow / rowsPerBar))),
    // MIDI's notes do not say what key they are in.
    key: null,
    tracks,
    patterns,
    instruments,
  });
  return { song, issues };
}
