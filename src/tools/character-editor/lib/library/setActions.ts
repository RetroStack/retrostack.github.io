/**
 * What the Character ROM Editor's library does with a character set, apart
 * from the page that offers it: where a set opens, how it is duplicated, and
 * how Edit Metadata's form becomes the details saved.
 *
 * The library page and its agent tools both act through here.
 *
 * @module tools/character-editor/lib/library/setActions
 */

import type { UseCharacterLibraryResult } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { type Character, type CharacterSet, type CharacterSetConfig, type CharacterSetMetadata } from "@/tools/character-editor/lib/types";
import { newId } from "@/core/lib/id";
import { errorMessage } from "@/core/lib/errors";
import { formatCount } from "@/core/lib/utils/formatting";

export const CHARACTER_EDITOR_PATH = "/tools/character-rom-editor";

/** Where Edit opens a set. An id is written as one value of the address, whatever is in it. */
export const editHref = (id: string) => `${CHARACTER_EDITOR_PATH}/edit?id=${encodeURIComponent(id)}`;

/** Where Export, and Export Selected, open sets: the ROM Export wizard, with them chosen. */
export const exportHref = (ids: readonly string[]) => `/tools/rom-export?ids=${ids.map(encodeURIComponent).join(",")}&source=character-rom-editor`;

/** A name no set in the library holds: the name itself, trimmed, else "name (2)", "name (3)" and so on. */
export async function freeSetName(name: string, nameExists: (name: string) => Promise<boolean>): Promise<string> {
  const base = name.trim();
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? base : `${base} (${n})`;
    if (!(await nameExists(candidate))) return candidate;
  }
}

/**
 * Saves a set that is new to the library under a name nothing there holds yet.
 *
 * For imports and share links, where the name comes from a file or a link and
 * nobody is asked to choose another: a taken name gets a counter instead of
 * failing, and never replaces the set that has it. Returns the id storage
 * assigned and the name the set was saved under.
 */
export async function saveUnderFreeName(library: Pick<UseCharacterLibraryResult, "save" | "nameExists">, set: CharacterSet): Promise<{ id: string; name: string }> {
  const name = await freeSetName(set.metadata.name, library.nameExists);
  const id = await library.save({ ...set, metadata: { ...set.metadata, name } });
  return { id, name };
}

/** A set read from a file, built when it is saved. */
interface ReadSet {
  position: number;
  name: string;
  build(): CharacterSet;
}

/**
 * Saves the sets read from a JSON export, in the file's order, each as a new
 * set under a free name. One that cannot be saved is reported and the rest go
 * on: a backup is not all or nothing. Each is built only when its turn comes.
 */
export async function saveImportedSets(
  library: Pick<UseCharacterLibraryResult, "save" | "nameExists">,
  sets: readonly ReadSet[],
): Promise<{ saved: { position: number; id: string; name: string }[]; failed: { position: number; name: string; reason: string }[] }> {
  const saved: { position: number; id: string; name: string }[] = [];
  const failed: { position: number; name: string; reason: string }[] = [];
  for (const set of sets) {
    try {
      saved.push({ position: set.position, ...(await saveUnderFreeName(library, set.build())) });
    } catch (error) {
      failed.push({ position: set.position, name: set.name, reason: errorMessage(error, "It could not be saved") });
    }
  }
  return { saved, failed };
}

/** What the JSON importer says once it has saved sets. */
export const importedSetsMessage = (count: number) => `Imported ${formatCount(count, "character set")}`;

/** The name a copy of a set is offered: the library's duplicate, the editor's Save As and Duplicate, and the agent's. */
export const copyName = (name: string) => `${name} (Copy)`;

/**
 * Copies a set as a new one. Named "<name> (Copy)", with a counter when that is
 * taken, unless named otherwise; a name given is used as it is, and fails when
 * a set already has it. Null when the set is gone.
 */
export async function duplicateSet(library: Pick<UseCharacterLibraryResult, "getById" | "saveAs" | "nameExists">, id: string, name?: string): Promise<string | null> {
  const characterSet = await library.getById(id);
  if (!characterSet) return null;
  return library.saveAs(characterSet, name ?? (await freeSetName(copyName(characterSet.metadata.name), library.nameExists)));
}

/**
 * The editor's Save As and Duplicate: a new set with the editor's characters
 * and size, the open set's details, and the name given, recorded as copied
 * from the open set.
 */
export function copiedSet(from: CharacterSet, editor: { characters: Character[]; config: CharacterSetConfig }, name: string): CharacterSet {
  const now = Date.now();
  return {
    metadata: {
      ...from.metadata,
      id: newId(),
      name: name.trim(),
      createdAt: now,
      updatedAt: now,
      isBuiltIn: false,
      origin: "copied",
      copiedFromId: from.metadata.id,
      copiedFromName: from.metadata.name,
    },
    config: editor.config,
    characters: editor.characters,
  };
}

/** The details Edit Metadata lets the user change. */
export interface MetadataEdit {
  name: string;
  description: string;
  source: string;
  manufacturer: string;
  system: string;
  chip: string;
  locale: string;
  tags: string[];
  isPinned: boolean;
}

/** The details Edit Metadata saves: name, description and locale trimmed, the source defaulting to "yourself". */
export function metadataFromEdit(edit: MetadataEdit): Partial<CharacterSetMetadata> {
  return {
    name: edit.name.trim(),
    description: edit.description.trim(),
    source: edit.source.trim() || "yourself",
    manufacturer: edit.manufacturer,
    system: edit.system,
    chip: edit.chip,
    locale: edit.locale.trim(),
    tags: edit.tags,
    isPinned: edit.isPinned,
  };
}

/** A set's details with a partial edit laid over them, as Edit Metadata would save the result. */
export function mergeDetails(metadata: CharacterSetMetadata, details: Partial<Omit<MetadataEdit, "isPinned">>, pinned?: boolean): Partial<CharacterSetMetadata> {
  return metadataFromEdit({
    name: details.name ?? metadata.name,
    description: details.description ?? metadata.description,
    source: details.source ?? metadata.source,
    manufacturer: details.manufacturer ?? metadata.manufacturer,
    system: details.system ?? metadata.system,
    chip: details.chip ?? metadata.chip,
    locale: details.locale ?? metadata.locale,
    tags: details.tags ?? metadata.tags ?? [],
    isPinned: pinned ?? metadata.isPinned ?? false,
  });
}
