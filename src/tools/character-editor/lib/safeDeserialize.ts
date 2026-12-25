/**
 * A stored character set's characters, for the places that draw a set they
 * were handed and cannot stop for one that does not read.
 *
 * @module tools/character-editor/lib/safeDeserialize
 */

import { createLogger } from "@/core/lib/log";
import { deserializeCharacterSet } from "@/core/lib/rom/codec";
import type { Character, SerializedCharacterSet } from "@/tools/character-editor/lib/types";

const log = createLogger("character-editor");

/**
 * The set's characters, or none when its stored bytes do not read.
 *
 * A card, a preview and a search each go on without the set, so they are
 * given an empty list. That looked like an empty set and nothing said
 * otherwise: the set is warned of here, once a session however many places
 * and renders ask for it.
 */
export function safeDeserializeCharacters(set: SerializedCharacterSet): Character[] {
  try {
    return deserializeCharacterSet(set).characters;
  } catch (error) {
    log.warnOnce(
      `unreadable-set:${set.metadata.id}`,
      `character set "${set.metadata.name}" (${set.metadata.id}) could not be read and is shown with no characters:`,
      error,
    );
    return [];
  }
}
