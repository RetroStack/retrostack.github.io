/**
 * What the Character ROM Editor's import tools do. Each reads its input the
 * way its importer page does, through the same parsers and `importFiles`, then
 * either returns a preview or saves the set as the page's save buttons do.
 *
 * @module tools/character-editor/lib/agent/imports
 */

import { NAME_REQUIRED } from "@/tools/character-editor/lib/messages";
import { readFileArgument, type FileArgument, asFile } from "@/core/agent/lib/files";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { AnchorPoint } from "@/core/lib/grid/types";
import { createDefaultConfig } from "@/core/lib/rom/types";
import { glyphPage } from "@/tools/character-editor/lib/glyphText";
import { parseCharacterRom } from "@/core/lib/rom/codec";
import { bdfToCharacters, getBdfCodeRange, getDefaultBdfImportOptions, type BdfImportOptions } from "@/tools/character-editor/lib/import/bdfImport";
import type { FontParseController } from "@/tools/character-editor/lib/import/fontImport";
import { getDefaultFontImportOptions } from "@/tools/character-editor/lib/import/fontImportUtils";
import { getDefaultImageImportOptions, parseImageToCharacters, type ImageImportOptions, type ReadingOrder, suggestCharacterSizes } from "@/tools/character-editor/lib/import/imageImport";
import {
  EXAMPLE_FILES,
  fetchExample,
  fileBaseName,
  binaryFileProblem,
  fontConfig,
  fontFileProblem,
  imageConfig,
  imageFileProblem,
  readBdfFile,
  readImageFile,
  readPsfFile,
  skipLeadingBytes,
  suggestedSkipBytes,
} from "@/tools/character-editor/lib/import/importFiles";
import { getDefaultPsfImportOptions, getPsfFontInfo, psfToCharacters, type PsfImportOptions, type PsfMapping } from "@/tools/character-editor/lib/import/psfImport";
import { getDefaultTextImportOptions, parseTextToCharacters } from "@/tools/character-editor/lib/import/textImport";
import { importedSet, detailsWithDefaults } from "@/tools/character-editor/lib/library/newSets";
import { CHARACTER_EDITOR_PATH, editHref, saveImportedSets, saveUnderFreeName } from "@/tools/character-editor/lib/library/setActions";
import { readJsonExportFile } from "@/tools/character-editor/lib/import/jsonImport";
import { formatCount } from "@/core/lib/utils/formatting";
import type { BitDirection, ByteOrder, Character, CharacterSet, CharacterSetConfig, CharacterSetOrigin, PaddingDirection } from "@/tools/character-editor/lib/types";
import { errorMessage } from "@/core/lib/errors";

/** The metadata step, previewing and where a save goes: what every import call carries. */
export interface ImportCommonInput {
  name?: string;
  description?: string;
  manufacturer?: string;
  system?: string;
  chip?: string;
  locale?: string;
  source?: string;
  tags?: string[];
  preview?: boolean;
  glyphOffset?: number;
  glyphLimit?: number;
  open?: boolean;
}

export interface ImportDeps {
  save(set: CharacterSet): Promise<string>;
  nameExists(name: string): Promise<boolean>;
  push(href: string): void;
}

/**
 * The page's save, name check and navigation as they are when each is used,
 * not when the call began: an import awaits its file before it saves, and
 * the page may have rendered again by then.
 */
export const latestDeps = (latest: { readonly current: ImportDeps }): ImportDeps => ({
  save: (set) => latest.current.save(set),
  nameExists: (name) => latest.current.nameExists(name),
  push: (href) => latest.current.push(href),
});

/** What an importer read, before it is previewed or saved. */
interface ImportRead {
  origin: CharacterSetOrigin;
  characters: Character[];
  config: CharacterSetConfig;
  /** The name the page would fill in. */
  suggestedName: string;
  /** What the page shows about the source. */
  info?: Record<string, unknown>;
}

const IMAGE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };

/** A file argument as the File a page's drop zone would have given, typed by its extension. */
async function fileFrom(argument: FileArgument): Promise<File> {
  const read = await readFileArgument(argument);
  return asFile(read, IMAGE_TYPES[read.name.toLowerCase().split(".").pop() ?? ""] ?? "");
}

/** Run an importer's own reading, turning what it throws into a refusal of the input. */
async function reading<T>(read: () => Promise<T> | T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof AgentToolError) throw error;
    throw new AgentToolError("invalid-input", errorMessage(error));
  }
}

function checkRange(first: number, last: number, what: string) {
  if (first > last) throw new AgentToolError("invalid-input", `The first ${what} (${first}) is after the last (${last}).`);
}

/** Preview what was read, or save it and go where Save & Edit or Save to Library go. */
async function finish(input: ImportCommonInput, read: ImportRead, deps: ImportDeps) {
  const { characters, config } = read;
  if (characters.length === 0) throw new AgentToolError("invalid-input", "The importer found no characters to import with these settings.");
  const name = input.name ?? read.suggestedName;
  const summary = { characters: characters.length, width: config.width, height: config.height, ...read.info };
  if (input.preview) {
    return { name, ...summary, glyphs: glyphPage(characters, input.glyphOffset ?? 0, input.glyphLimit ?? 16) };
  }
  if (!name.trim()) throw new AgentToolError("invalid-input", NAME_REQUIRED);
  const set = importedSet(detailsWithDefaults({ ...input, name }), read.origin, characters, config);
  const saved = await saveUnderFreeName(deps, set);
  return navigateAfterCall(deps.push, input.open === false ? CHARACTER_EDITOR_PATH : editHref(saved.id), { ...saved, ...summary });
}

interface EncodingInput {
  width?: number;
  height?: number;
  padding?: PaddingDirection;
  bitDirection?: BitDirection;
  byteOrder?: ByteOrder;
}

const encodingConfig = (input: EncodingInput, start: CharacterSetConfig): CharacterSetConfig => ({
  ...start,
  width: input.width ?? start.width,
  height: input.height ?? start.height,
  padding: input.padding ?? start.padding,
  bitDirection: input.bitDirection ?? start.bitDirection,
  byteOrder: input.byteOrder ?? start.byteOrder,
});

/** Bytes the Binary ROM Editor sent to the importer, with the size it detected. */
export interface HandedOffBytes {
  bytes: ArrayBuffer;
  name: string;
  width: number;
  height: number;
}

export interface BinaryImportInput extends ImportCommonInput, EncodingInput {
  file?: FileArgument;
  example?: string;
  /** Bytes before the ROM to leave out; a file's name suggests them when not given. */
  skipBytes?: number;
}

export async function importBinary(input: BinaryImportInput, deps: ImportDeps & { handedOff: HandedOffBytes | null }) {
  if (input.file && input.example) throw new AgentToolError("invalid-input", "Give a file or an example, not both.");
  let bytes: ArrayBuffer;
  let suggestedName: string;
  let start = createDefaultConfig();
  let description = input.description;
  let skip = input.skipBytes ?? 0;
  if (input.file) {
    const file = await fileFrom(input.file);
    // As the page's drop zone refuses it.
    const problem = binaryFileProblem(file);
    if (problem) throw new AgentToolError("invalid-input", problem);
    bytes = await file.arrayBuffer();
    suggestedName = fileBaseName(file.name);
    skip = input.skipBytes ?? suggestedSkipBytes(file.name);
  } else if (input.example) {
    const example = EXAMPLE_FILES.find((entry) => entry.name === input.example)!;
    bytes = await reading(() => fetchExample(example));
    suggestedName = example.suggestedName;
    description ??= example.suggestedDescription;
    start = { ...start, width: example.suggestedWidth, height: example.suggestedHeight };
  } else if (deps.handedOff) {
    ({ bytes, name: suggestedName } = deps.handedOff);
    start = { ...start, width: deps.handedOff.width, height: deps.handedOff.height };
  } else {
    throw new AgentToolError("invalid-input", "Give a file or an example; no bytes were sent here from the Binary ROM Editor.");
  }
  const config = encodingConfig(input, start);
  // As the page's Skip Leading Bytes does.
  const rom = skipLeadingBytes(bytes, skip);
  const characters = await reading(() => parseCharacterRom(rom, config));
  return finish({ ...input, description }, { origin: "binary", characters, config, suggestedName, info: { bytes: rom.byteLength } }, deps);
}

export interface TextImportInput extends ImportCommonInput, EncodingInput {
  text: string;
}

export async function importText(input: TextImportInput, deps: ImportDeps) {
  const defaults = getDefaultTextImportOptions();
  const result = parseTextToCharacters(input.text, {
    charWidth: input.width ?? defaults.charWidth,
    charHeight: input.height ?? defaults.charHeight,
    padding: input.padding ?? defaults.padding,
    bitDirection: input.bitDirection ?? defaults.bitDirection,
    byteOrder: input.byteOrder ?? defaults.byteOrder,
  });
  if (result.error) throw new AgentToolError("invalid-input", result.error);
  return finish(
    input,
    { origin: "text", characters: result.characters, config: result.config, suggestedName: "Imported Character Set", info: { bytes: result.bytes.length, detectedFormat: result.detectedFormat, invalidValues: result.invalidCount } },
    deps,
  );
}

export interface BdfImportInput extends ImportCommonInput {
  file: FileArgument;
  width?: number;
  height?: number;
  startCode?: number;
  endCode?: number;
  centerGlyphs?: boolean;
  preserveOffset?: boolean;
}

export async function importBdf(input: BdfImportInput, deps: ImportDeps) {
  const file = await fileFrom(input.file);
  const read = await reading(() => readBdfFile(file));
  const start = { ...getDefaultBdfImportOptions(), ...read.options };
  const options: BdfImportOptions = {
    charWidth: input.width ?? start.charWidth,
    charHeight: input.height ?? start.charHeight,
    startCode: input.startCode ?? start.startCode,
    endCode: input.endCode ?? start.endCode,
    centerGlyphs: input.centerGlyphs ?? start.centerGlyphs,
    preserveOffset: input.preserveOffset ?? start.preserveOffset,
  };
  checkRange(options.startCode, options.endCode, "code");
  const result = bdfToCharacters(read.font, options);
  const codeRange = getBdfCodeRange(read.font);
  return finish(
    input,
    { origin: "font", characters: result.characters, config: result.config, suggestedName: read.name, info: { imported: result.importedCount, missing: result.missingCount, fontCodes: codeRange } },
    deps,
  );
}

export interface PsfImportInput extends ImportCommonInput {
  file: FileArgument;
  width?: number;
  height?: number;
  startGlyph?: number;
  endGlyph?: number;
  /** As the other tools take an anchor (tl…br), or by the PSF page's own names. */
  anchor?: AnchorPoint | PsfImportOptions["anchor"];
  /** Where each glyph lands: its place in the font, or the code its Unicode table gives it. */
  mapping?: PsfMapping;
}

const PSF_ANCHOR_OF: Record<AnchorPoint, PsfImportOptions["anchor"]> = {
  tl: "top-left",
  tc: "top-center",
  tr: "top-right",
  ml: "middle-left",
  mc: "middle-center",
  mr: "middle-right",
  bl: "bottom-left",
  bc: "bottom-center",
  br: "bottom-right",
};
const isShortAnchor = (anchor: string): anchor is AnchorPoint => anchor in PSF_ANCHOR_OF;

export async function importPsf(input: PsfImportInput, deps: ImportDeps) {
  const file = await fileFrom(input.file);
  const read = await reading(() => readPsfFile(file));
  const start = { ...getDefaultPsfImportOptions(), ...read.options };
  const byUnicode = input.mapping === "unicode";
  if (byUnicode && !read.font.unicodeMap?.size) throw new AgentToolError("invalid-input", "This font has no Unicode table to place its glyphs by.");
  const options: PsfImportOptions = {
    targetWidth: input.width ?? start.targetWidth,
    targetHeight: input.height ?? start.targetHeight,
    startGlyph: input.startGlyph ?? start.startGlyph,
    // By the table the range is of codes, and starts as the page's does: the first 256.
    endGlyph: input.endGlyph ?? (byUnicode ? 255 : start.endGlyph),
    anchor: input.anchor === undefined ? start.anchor : isShortAnchor(input.anchor) ? PSF_ANCHOR_OF[input.anchor] : input.anchor,
    mapping: input.mapping ?? "glyph-index",
  };
  checkRange(options.startGlyph, options.endGlyph, byUnicode ? "code" : "glyph");
  const last = byUnicode ? 0xffff : read.font.header.glyphCount - 1;
  if (options.endGlyph > last) throw new AgentToolError("invalid-input", byUnicode ? "The last code is 65535." : `The font's last glyph is ${last}.`);
  const result = psfToCharacters(read.font, options);
  const info = { imported: result.importedCount, ...(byUnicode && { missing: result.missingCount }), font: getPsfFontInfo(read.font) };
  return finish(input, { origin: "font", characters: result.characters, config: result.config, suggestedName: read.name, info }, deps);
}

export interface FontImportInput extends ImportCommonInput {
  file: FileArgument;
  width?: number;
  height?: number;
  startCode?: number;
  endCode?: number;
  fontSize?: number;
  threshold?: number;
  centerGlyphs?: boolean;
  baselineOffset?: number;
}

export async function importFont(input: FontImportInput, deps: ImportDeps & { parser?: Pick<FontParseController, "parse"> }) {
  const file = await fileFrom(input.file);
  const problem = fontFileProblem(file);
  if (problem) throw new AgentToolError("invalid-input", problem);
  const defaults = getDefaultFontImportOptions();
  const options = {
    charWidth: input.width ?? defaults.charWidth,
    charHeight: input.height ?? defaults.charHeight,
    startCode: input.startCode ?? defaults.startCode,
    endCode: input.endCode ?? defaults.endCode,
    fontSize: input.fontSize ?? defaults.fontSize,
    threshold: input.threshold ?? defaults.threshold,
    centerGlyphs: input.centerGlyphs ?? defaults.centerGlyphs,
    baselineOffset: input.baselineOffset ?? defaults.baselineOffset,
  };
  checkRange(options.startCode, options.endCode, "code");
  // Loaded here, so the other importers do not carry the font rasterizer and its worker.
  const parser = deps.parser ?? new (await import("@/tools/character-editor/lib/import/fontImport")).FontParseController();
  const result = await reading(() => parser.parse(file, options));
  return finish(
    input,
    { origin: "font", characters: result.characters, config: fontConfig(options), suggestedName: result.fontFamily || fileBaseName(file.name), info: { fontFamily: result.fontFamily, imported: result.importedCount, missing: result.missingCount } },
    deps,
  );
}

export interface ImageImportInput extends ImportCommonInput {
  file: FileArgument;
  width?: number;
  height?: number;
  offsetX?: number;
  offsetY?: number;
  gapX?: number;
  gapY?: number;
  pixelWidth?: number;
  pixelHeight?: number;
  columns?: number;
  rows?: number;
  threshold?: number;
  invert?: boolean;
  rotation?: number;
  readingOrder?: ReadingOrder;
}

export async function importImage(input: ImageImportInput, deps: ImportDeps) {
  const file = await fileFrom(input.file);
  const problem = imageFileProblem(file);
  if (problem) throw new AgentToolError("invalid-input", problem);
  const read = await reading(() => readImageFile(file));
  // A PNG this tool exported starts from the grid it was drawn with, as on the page.
  const start = read.fromExport ?? getDefaultImageImportOptions();
  const options: ImageImportOptions = {
    ...start,
    charWidth: input.width ?? start.charWidth,
    charHeight: input.height ?? start.charHeight,
    offsetX: input.offsetX ?? start.offsetX,
    offsetY: input.offsetY ?? start.offsetY,
    gapX: input.gapX ?? start.gapX,
    gapY: input.gapY ?? start.gapY,
    pixelWidth: input.pixelWidth ?? start.pixelWidth,
    pixelHeight: input.pixelHeight ?? start.pixelHeight,
    forceColumns: input.columns ?? start.forceColumns,
    forceRows: input.rows ?? start.forceRows,
    threshold: input.threshold ?? start.threshold,
    invert: input.invert ?? start.invert,
    rotation: input.rotation ?? start.rotation,
    readingOrder: input.readingOrder ?? start.readingOrder,
  };
  const result = parseImageToCharacters(read.imageData, options);
  if (result.error) throw new AgentToolError("invalid-input", result.error);
  return finish(
    input,
    {
      origin: "image",
      characters: result.characters,
      config: imageConfig(options),
      suggestedName: read.name,
      info: {
        columns: result.columns,
        rows: result.rows,
        imageWidth: result.imageWidth,
        imageHeight: result.imageHeight,
        settingsFromFile: read.fromExport !== null,
        // What the page offers as chips, for a sheet that does not say how it was drawn. None was applied.
        ...(read.fromExport === null && { suggestedSizes: suggestCharacterSizes(result, options) }),
      },
    },
    deps,
  );
}

export interface JsonImportInput {
  file: FileArgument;
  /** The places, in the file, of the sets to import; all that can be when left out. */
  sets?: number[];
  preview?: boolean;
}

/** The JSON importer: lists what an export holds, or saves its sets as the page's Import does and goes to the library. */
export async function importJson(input: JsonImportInput, deps: ImportDeps) {
  const file = await fileFrom(input.file);
  const read = await reading(() => readJsonExportFile(file));
  if (input.preview) {
    return { sets: read.sets.map((set) => ({ position: set.position, name: set.name, characters: set.characterCount, width: set.config.width, height: set.config.height })), skipped: read.skipped };
  }
  let chosen = read.sets;
  if (input.sets) {
    const listed = read.sets.length + read.skipped.length;
    chosen = input.sets.map((position) => {
      const set = read.sets.find((candidate) => candidate.position === position);
      if (set) return set;
      const skipped = read.skipped.find((candidate) => candidate.position === position);
      if (skipped) throw new AgentToolError("invalid-input", `Set ${position} (${skipped.name}) cannot be imported: ${skipped.reason}`);
      throw new AgentToolError("not-found", `This file lists ${formatCount(listed, "character set")}; there is no set ${position}.`);
    });
  }
  if (chosen.length === 0) throw new AgentToolError("invalid-input", `None of this file's sets can be imported. ${read.skipped[0]?.reason ?? ""}`.trim());
  const { saved, failed } = await saveImportedSets(deps, chosen);
  if (saved.length === 0) throw new AgentToolError("failed", `No set could be saved. ${failed[0]?.reason ?? ""}`.trim());
  return navigateAfterCall(deps.push, CHARACTER_EDITOR_PATH, { imported: saved, skipped: read.skipped, ...(failed.length > 0 && { failed }) });
}
