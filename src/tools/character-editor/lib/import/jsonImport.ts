/**
 * Reading the Character ROM Editor's own JSON exports back in.
 *
 * Two pages write the library's sets as JSON, in two shapes:
 *
 * - Export All writes each set as it is stored: its details, its config and
 *   its ROM bytes as base64 (`binaryData`).
 * - The export wizard's JSON format writes each set's characters as rows of
 *   pixels (`characters`), and may leave the details, the config or the
 *   pixels out.
 *
 * A set is read by what it holds, so both shapes, and files written before
 * the `format` field named them, are read by the one function.
 *
 * The file is someone's backup, and it is also whatever anyone chose to put
 * in a .json file: every value is checked before it is used, and a set is
 * held to what a shared set may hold before any of its characters is built.
 * A set that cannot be read is passed over with the reason, and the others
 * are still read.
 *
 * @module tools/character-editor/lib/import/jsonImport
 */

import { tryBase64ToBytes } from "@/core/lib/encoding/base64";
import { newId } from "@/core/lib/id";
import { fileTooLargeMessage } from "@/core/lib/utils/formatting";
import { parseCharacterRom } from "@/core/lib/rom/codec";
import { bytesPerCharacter } from "@/core/lib/rom/types";
import { CHARSETS_JSON_FORMAT } from "@/tools/character-editor/lib/export/jsonFormat";
import { fileBaseName } from "@/tools/character-editor/lib/import/importFiles";
import { MAX_SHARE_CHARACTERS, MAX_SHARE_PIXELS, MAX_SHARE_ROWS } from "@/tools/character-editor/lib/storage/sharing";
import type { Character, CharacterSet, CharacterSetConfig, CharacterSetMetadata, CharacterSetNote, CharacterSetOrigin } from "@/tools/character-editor/lib/types";

/** The largest file the importer reads. */
export const MAX_JSON_IMPORT_SIZE = 16 * 1024 * 1024;
/** The most sets one file may list. */
export const MAX_JSON_IMPORT_SETS = 1000;
/** A character's width and height, as a shared set's are held. */
const MIN_DIMENSION = 1;
const MAX_DIMENSION = 255;

const MAX_NAME = 100;
const MAX_DESCRIPTION = 2000;
const MAX_FIELD = 100;
const MAX_SOURCE = 200;
const MAX_TAGS = 32;
const MAX_TAG = 50;
const MAX_NOTES = 100;
const MAX_NOTE = 5000;

const ORIGINS: readonly CharacterSetOrigin[] = ["created", "binary", "text", "font", "image", "shared", "copied"];

/** The file is not an export of character sets at all. */
export class JsonImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JsonImportError";
  }
}

/** One set the file holds, read and checked, and built only when it is wanted. */
export interface JsonImportSet {
  /** Its place in the file, from 1. */
  position: number;
  name: string;
  config: CharacterSetConfig;
  characterCount: number;
  /** The set as it is saved: a new set of the user's own, under a new id each time. */
  build(): CharacterSet;
}

/** One entry of the file that is not a set that can be imported. */
export interface JsonImportSkipped {
  position: number;
  name: string;
  reason: string;
}

export interface JsonImportResult {
  sets: JsonImportSet[];
  skipped: JsonImportSkipped[];
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const count = (value: number) => value.toLocaleString("en-US");
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Why a set of this size is more than a set can be, or null. The limits are a shared set's. */
function sizeProblem(characters: number, width: number, height: number): string | null {
  if (characters > MAX_SHARE_CHARACTERS) return `It holds ${count(characters)} characters; a set can hold ${count(MAX_SHARE_CHARACTERS)} at most.`;
  const rows = characters * height;
  if (rows > MAX_SHARE_ROWS) return `Its characters add up to ${count(rows)} rows; a set can hold ${count(MAX_SHARE_ROWS)} at most.`;
  const pixels = rows * width;
  if (pixels > MAX_SHARE_PIXELS) return `Its characters add up to ${count(pixels)} pixels; a set can hold ${count(MAX_SHARE_PIXELS)} at most.`;
  return null;
}

/** A character's rows as the file gives them, or null when they are not `width` by `height` booleans. */
function pixelsOf(entry: unknown, width: number, height: number): boolean[][] | null {
  const rows = isObject(entry) ? entry.pixels : null;
  if (!Array.isArray(rows) || rows.length !== height) return null;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== width || !row.every((pixel) => typeof pixel === "boolean")) return null;
  }
  return rows as boolean[][];
}

/** The size the file's config gives, or the size of the first character's rows where it gives none. */
function dimensionsOf(config: unknown, characters: unknown): { width: unknown; height: unknown } | null {
  if (isObject(config)) return { width: config.width, height: config.height };
  const first = Array.isArray(characters) && isObject(characters[0]) ? characters[0].pixels : null;
  if (Array.isArray(first) && Array.isArray(first[0])) return { width: first[0].length, height: first.length };
  return null;
}

/** The details a set is saved with: the file's, where they are what details are. */
function metadataOf(raw: unknown, name: string): Omit<CharacterSetMetadata, "id"> {
  const from = isObject(raw) ? raw : {};
  const now = Date.now();
  const tags = Array.isArray(from.tags)
    ? from.tags
        .filter((tag): tag is string => typeof tag === "string" && tag.trim() !== "" && tag.trim().length <= MAX_TAG)
        .map((tag) => tag.trim())
        .slice(0, MAX_TAGS)
    : [];
  const notes: Omit<CharacterSetNote, "id">[] = Array.isArray(from.notes)
    ? from.notes
        .filter(isObject)
        .filter((note) => typeof note.text === "string" && note.text.trim() !== "")
        .slice(0, MAX_NOTES)
        .map((note) => ({
          text: (note.text as string).slice(0, MAX_NOTE),
          createdAt: Number.isFinite(note.createdAt) ? (note.createdAt as number) : now,
          updatedAt: Number.isFinite(note.updatedAt) ? (note.updatedAt as number) : now,
        }))
    : [];
  const created = from.createdAt;
  return {
    name,
    description: text(from.description, MAX_DESCRIPTION),
    source: text(from.source, MAX_SOURCE) || "yourself",
    manufacturer: text(from.manufacturer, MAX_FIELD),
    system: text(from.system, MAX_FIELD),
    chip: text(from.chip, MAX_FIELD),
    locale: text(from.locale, MAX_FIELD),
    tags,
    // When it was made is the set's; when it was last changed is now.
    createdAt: typeof created === "number" && Number.isFinite(created) && created > 0 && created <= now ? created : now,
    updatedAt: now,
    // A set of the user's own, whatever it was where it came from.
    isBuiltIn: false,
    origin: ORIGINS.includes(from.origin as CharacterSetOrigin) ? (from.origin as CharacterSetOrigin) : "created",
    ...(from.isPinned === true && { isPinned: true }),
    ...(notes.length > 0 && { notes: notes as CharacterSetNote[] }),
  };
}

/** One entry of the file as a set, or the reason it is not one. */
function readSet(entry: unknown, position: number, fallbackName: string): JsonImportSet | JsonImportSkipped {
  const skipped = (name: string, reason: string): JsonImportSkipped => ({ position, name, reason });
  if (!isObject(entry)) return skipped(fallbackName, "It is not a character set.");
  const name = text(isObject(entry.metadata) ? entry.metadata.name : undefined, MAX_NAME) || fallbackName;

  const stored = typeof entry.binaryData === "string" && entry.binaryData !== "" ? entry.binaryData : null;
  const drawn = Array.isArray(entry.characters) && entry.characters.length > 0 ? entry.characters : null;
  if (stored === null && drawn === null) return skipped(name, "It has no character data.");

  const dimensions = dimensionsOf(entry.config, stored === null ? drawn : null);
  if (!dimensions) return skipped(name, "It does not say how large its characters are.");
  const { width, height } = dimensions;
  const inRange = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= MIN_DIMENSION && value <= MAX_DIMENSION;
  if (!inRange(width) || !inRange(height)) {
    return skipped(name, `Its characters are ${String(width)}x${String(height)} pixels; they must be between ${MIN_DIMENSION}x${MIN_DIMENSION} and ${MAX_DIMENSION}x${MAX_DIMENSION}.`);
  }
  const given = isObject(entry.config) ? entry.config : {};
  const config: CharacterSetConfig = {
    width,
    height,
    padding: given.padding === "left" ? "left" : "right",
    bitDirection: given.bitDirection === "lsb" ? "lsb" : "msb",
    ...((given.byteOrder === "big" || given.byteOrder === "little") && { byteOrder: given.byteOrder }),
  };

  let characterCount: number;
  let characters: () => Character[];
  if (stored !== null) {
    // How many characters the bytes are, from the text's length: nothing is decoded for a set that is too large.
    const perCharacter = bytesPerCharacter(config);
    const padding = stored.endsWith("==") ? 2 : stored.endsWith("=") ? 1 : 0;
    const tooLarge = sizeProblem(Math.floor(((stored.length * 3) / 4 - padding) / perCharacter), width, height);
    if (tooLarge) return skipped(name, tooLarge);
    const bytes = tryBase64ToBytes(stored);
    if (!bytes) return skipped(name, "Its character data cannot be read.");
    characterCount = Math.floor(bytes.length / perCharacter);
    if (characterCount === 0) return skipped(name, "It has no character data.");
    characters = () => parseCharacterRom(bytes, config);
  } else {
    const entries = drawn!;
    const tooLarge = sizeProblem(entries.length, width, height);
    if (tooLarge) return skipped(name, tooLarge);
    const rows: boolean[][][] = [];
    for (const [index, character] of entries.entries()) {
      const pixels = pixelsOf(character, width, height);
      if (!pixels) return skipped(name, `Character ${index + 1} is not ${width}x${height} pixels, as the set's characters are.`);
      rows.push(pixels);
    }
    characterCount = rows.length;
    characters = () => rows.map((pixels) => ({ pixels: pixels.map((row) => [...row]) }));
  }

  return {
    position,
    name,
    config,
    characterCount,
    build: () => {
      const metadata = metadataOf(entry.metadata, name);
      return {
        metadata: { ...metadata, id: newId(), ...(metadata.notes && { notes: metadata.notes.map((note) => ({ ...note, id: newId() })) }) },
        config,
        characters: characters(),
      };
    },
  };
}

/**
 * The character sets a JSON export holds.
 *
 * @param fileName - Names a set whose details the file does not carry.
 * @throws JsonImportError for a file that is not an export of character sets.
 */
export function parseCharacterSetsJson(json: string, fileName: string): JsonImportResult {
  let root: unknown;
  try {
    root = JSON.parse(json);
  } catch {
    throw new JsonImportError("This file is not JSON.");
  }
  if (isObject(root) && typeof root.format === "string" && root.format !== CHARSETS_JSON_FORMAT) {
    throw new JsonImportError(`This file is a "${root.format.slice(0, 60)}" export, not a character set export.`);
  }
  const entries = isObject(root) ? root.characterSets : null;
  if (!Array.isArray(entries)) throw new JsonImportError("This JSON is not a character set export: it has no list of character sets.");
  if (entries.length === 0) throw new JsonImportError("This export holds no character sets.");
  if (entries.length > MAX_JSON_IMPORT_SETS) {
    throw new JsonImportError(`This export lists ${count(entries.length)} character sets; ${count(MAX_JSON_IMPORT_SETS)} at most can be imported from one file.`);
  }

  const stem = fileBaseName(fileName).trim().slice(0, MAX_NAME - 8) || "Imported";
  const result: JsonImportResult = { sets: [], skipped: [] };
  for (const [index, entry] of entries.entries()) {
    const read = readSet(entry, index + 1, entries.length === 1 ? stem : `${stem} ${index + 1}`);
    if ("reason" in read) result.skipped.push(read);
    else result.sets.push(read);
  }
  return result;
}

/**
 * The character sets of a JSON export file, as the importer's page and its
 * agent tool both read it.
 *
 * @throws for a file over the size limit, before it is read, and what `parseCharacterSetsJson` throws.
 */
export async function readJsonExportFile(file: File): Promise<JsonImportResult> {
  if (file.size > MAX_JSON_IMPORT_SIZE) throw new JsonImportError(fileTooLargeMessage(MAX_JSON_IMPORT_SIZE));
  return parseCharacterSetsJson(await file.text(), file.name);
}
