/**
 * How the Character ROM Editor makes a new character set: empty or copied on
 * the New page, read by an importer, and from a share link on the Shared page.
 *
 * Those pages and their agent tools both build sets through here.
 *
 * @module tools/character-editor/lib/library/newSets
 */

import type { AnchorPoint } from "@/core/lib/grid/types";
import { deserializeCharacterSet } from "@/tools/character-editor/lib/import/binary";
import { resizeCharacter } from "@/tools/character-editor/lib/transforms";
import {
  type Character,
  type CharacterSet,
  type CharacterSetConfig,
  type CharacterSetOrigin,
  type SerializedCharacterSet,
} from "@/tools/character-editor/lib/types";
import { newId } from "@/core/lib/id";

/** The details the New page's first step asks for. */
export interface NewSetDetails {
  name: string;
  description: string;
  source: string;
  manufacturer: string;
  system: string;
  chip: string;
  locale: string;
  tags: string[];
}

/** A new set's details from a name and whichever of the rest were given: what was left out is empty. */
export function detailsWithDefaults(given: { name: string } & Partial<Omit<NewSetDetails, "name">>): NewSetDetails {
  return {
    name: given.name,
    description: given.description ?? "",
    source: given.source ?? "",
    manufacturer: given.manufacturer ?? "",
    system: given.system ?? "",
    chip: given.chip ?? "",
    locale: given.locale ?? "",
    tags: given.tags ?? [],
  };
}

/** What the New page fills a set with: blank characters, or a copy of another set resized to the new dimensions. */
export type NewSetContent =
  | { mode: "new"; config: CharacterSetConfig; characterCount: number }
  | { mode: "copy"; config: CharacterSetConfig; from: SerializedCharacterSet; anchor: AnchorPoint };

/** The largest characters, and the most of them, the New page makes. */
export const MAX_NEW_DIMENSION = 16;
export const MAX_NEW_CHARACTERS = 512;

/** The sets the New page offers to copy: those whose name or description contains the search. */
export function copySources(all: readonly SerializedCharacterSet[], search: string): SerializedCharacterSet[] {
  if (!search.trim()) return [...all];
  const query = search.toLowerCase();
  return all.filter((set) => set.metadata.name.toLowerCase().includes(query) || set.metadata.description.toLowerCase().includes(query));
}

/** `count` blank characters of the given size. */
export const blankCharacters = (count: number, width: number, height: number): Character[] =>
  Array.from({ length: count }, () => ({ pixels: Array.from({ length: height }, () => Array(width).fill(false)) }));

/** The set the New page creates, its details trimmed and the user credited when no source is given. */
export function buildNewSet(details: NewSetDetails, content: NewSetContent): CharacterSet {
  const { config } = content;
  let characters: Character[];
  if (content.mode === "copy") {
    const sourceChars = deserializeCharacterSet(content.from).characters;
    const differs = config.width !== content.from.config.width || config.height !== content.from.config.height;
    characters = differs ? sourceChars.map((char) => resizeCharacter(char, config.width, config.height, content.anchor)) : sourceChars;
  } else {
    characters = blankCharacters(content.characterCount, config.width, config.height);
  }
  const now = Date.now();
  return {
    metadata: {
      id: newId(),
      name: details.name.trim(),
      description: details.description.trim(),
      source: details.source.trim() || "yourself",
      manufacturer: details.manufacturer.trim(),
      system: details.system.trim(),
      chip: details.chip.trim(),
      locale: details.locale.trim(),
      tags: details.tags,
      createdAt: now,
      updatedAt: now,
      isBuiltIn: false,
      origin: content.mode === "copy" ? "copied" : "created",
      ...(content.mode === "copy" && { copiedFromId: content.from.metadata.id, copiedFromName: content.from.metadata.name }),
    },
    config,
    characters,
  };
}

/** The set an importer saves: what it read, with the details its metadata step asks for. */
export function importedSet(details: NewSetDetails, origin: CharacterSetOrigin, characters: Character[], config: CharacterSetConfig): CharacterSet {
  const now = Date.now();
  return {
    metadata: {
      id: newId(),
      name: details.name.trim(),
      description: details.description.trim(),
      source: details.source.trim() || "yourself",
      manufacturer: details.manufacturer.trim(),
      system: details.system.trim(),
      chip: details.chip.trim(),
      locale: details.locale.trim(),
      tags: details.tags,
      createdAt: now,
      updatedAt: now,
      isBuiltIn: false,
      origin,
    },
    config,
    characters,
  };
}

/**
 * Characters taken from another set, as the editor's Import Characters adds
 * them: in the source's order, resized from the anchor when the sizes differ.
 */
export function charactersFromSet(from: SerializedCharacterSet, indices: Iterable<number>, config: CharacterSetConfig, anchor: AnchorPoint): Character[] {
  const source = deserializeCharacterSet(from).characters;
  const taken = [...new Set(indices)].sort((a, b) => a - b).map((index) => source[index]!);
  const differs = config.width !== from.config.width || config.height !== from.config.height;
  return differs ? taken.map((character) => resizeCharacter(character, config.width, config.height, anchor)) : taken;
}

/** What a share link carries. */
export interface SharedSet {
  name: string;
  description: string;
  characters: Character[];
  config: CharacterSetConfig;
}

/** The set Save to Library saves from a share link, under the name given or the link's own. */
export function buildSharedSet(shared: SharedSet, name: string): CharacterSet {
  const now = Date.now();
  return {
    metadata: {
      id: newId(),
      name: name.trim() || shared.name,
      description: shared.description,
      source: "Shared via URL",
      isBuiltIn: false,
      origin: "shared",
      createdAt: now,
      updatedAt: now,
      manufacturer: "",
      system: "",
      chip: "",
      locale: "",
      isPinned: false,
    },
    config: shared.config,
    characters: shared.characters,
  };
}
