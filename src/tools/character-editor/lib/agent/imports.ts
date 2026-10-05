/**
 * What the Character ROM Editor's import tools do. Each reads its input the
 * way its importer page does, through the same parsers and `importFiles`, then
 * either returns a preview or saves the set as the page's save buttons do.
 *
 * @module tools/character-editor/lib/agent/imports
 */

import { readFileArgument, type FileArgument } from "@/core/agent/lib/files";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { createDefaultConfig } from "@/core/lib/rom/types";
import { characterRows } from "@/tools/character-editor/lib/glyphText";
import { parseCharacterRom } from "@/tools/character-editor/lib/import/binary";
import { EXAMPLE_FILES, fetchExample, fileBaseName } from "@/tools/character-editor/lib/import/importFiles";
import { getDefaultTextImportOptions, parseTextToCharacters } from "@/tools/character-editor/lib/import/textImport";
import { importedSet } from "@/tools/character-editor/lib/library/newSets";
import { CHARACTER_EDITOR_PATH, editHref } from "@/tools/character-editor/lib/library/setActions";
import type { BitDirection, ByteOrder, Character, CharacterSet, CharacterSetConfig, CharacterSetOrigin, PaddingDirection } from "@/tools/character-editor/lib/types";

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
  push(href: string): void;
}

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

/** A file argument as the File a page's drop zone would have given. */
async function fileFrom(argument: FileArgument): Promise<File> {
  const { name, bytes } = await readFileArgument(argument);
  return new File([new Uint8Array(bytes)], name);
}

/** Run an importer's own reading, turning what it throws into a refusal of the input. */
async function reading<T>(read: () => Promise<T> | T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof AgentToolError) throw error;
    throw new AgentToolError("invalid-input", error instanceof Error ? error.message : String(error));
  }
}

/** Preview what was read, or save it and go where Save & Edit or Save to Library go. */
async function finish(input: ImportCommonInput, read: ImportRead, deps: ImportDeps) {
  const { characters, config } = read;
  if (characters.length === 0) throw new AgentToolError("invalid-input", "The importer found no characters to import with these settings.");
  const name = input.name ?? read.suggestedName;
  const summary = { characters: characters.length, width: config.width, height: config.height, ...read.info };
  if (input.preview) {
    const offset = input.glyphOffset ?? 0;
    const glyphs = characters.slice(offset, offset + (input.glyphLimit ?? 16)).map((character, index) => ({ index: offset + index, rows: characterRows(character) }));
    return { name, ...summary, glyphs };
  }
  if (!name.trim()) throw new AgentToolError("invalid-input", "Please provide a name for the character set");
  const details = {
    name,
    description: input.description ?? "",
    source: input.source ?? "",
    manufacturer: input.manufacturer ?? "",
    system: input.system ?? "",
    chip: input.chip ?? "",
    locale: input.locale ?? "",
    tags: input.tags ?? [],
  };
  const set = importedSet(details, read.origin, characters, config);
  const id = await deps.save(set);
  return navigateAfterCall(deps.push, input.open === false ? CHARACTER_EDITOR_PATH : editHref(id), { id, name: set.metadata.name, ...summary });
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
}

export async function importBinary(input: BinaryImportInput, deps: ImportDeps & { handedOff: HandedOffBytes | null }) {
  if (input.file && input.example) throw new AgentToolError("invalid-input", "Give a file or an example, not both.");
  let bytes: ArrayBuffer;
  let suggestedName: string;
  let start = createDefaultConfig();
  let description = input.description;
  if (input.file) {
    const file = await fileFrom(input.file);
    bytes = await file.arrayBuffer();
    suggestedName = fileBaseName(file.name);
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
  const characters = await reading(() => parseCharacterRom(bytes, config));
  return finish({ ...input, description }, { origin: "binary", characters, config, suggestedName, info: { bytes: bytes.byteLength } }, deps);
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
