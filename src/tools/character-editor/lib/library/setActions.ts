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
import { generateId, type Character, type CharacterSet, type CharacterSetConfig, type CharacterSetMetadata } from "@/tools/character-editor/lib/types";

export const CHARACTER_EDITOR_PATH = "/tools/character-rom-editor";

/** Where Edit opens a set. */
export const editHref = (id: string) => `${CHARACTER_EDITOR_PATH}/edit?id=${id}`;

/** Where Export, and Export Selected, open sets: the ROM Export wizard, with them chosen. */
export const exportHref = (ids: readonly string[]) => `/tools/rom-export?ids=${ids.join(",")}&source=character-rom-editor`;

/** Copies a set as a new one named "<name> (Copy)" unless named otherwise. Null when the set is gone. */
export async function duplicateSet(library: Pick<UseCharacterLibraryResult, "getById" | "saveAs">, id: string, name?: string): Promise<string | null> {
  const characterSet = await library.getById(id);
  return characterSet ? library.saveAs(characterSet, name ?? `${characterSet.metadata.name} (Copy)`) : null;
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
      id: generateId(),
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
