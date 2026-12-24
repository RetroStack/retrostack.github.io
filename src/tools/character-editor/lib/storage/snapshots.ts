/**
 * Character ROM Editor - Snapshots Storage
 *
 * Provides IndexedDB storage for named snapshots of character sets.
 * Snapshots allow users to save multiple versions of their work.
 */

import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { serializeCharacterRom, binaryToBase64, base64ToBinary, parseCharacterRom } from "@/tools/character-editor/lib/import/binary";
import { getSharedDatabase } from "./storage";
import { CHARACTER_EDITOR_SNAPSHOTS_STORE } from "./keys";
import type { Snapshot, ISnapshotStorage } from "./interfaces";
import { createIndexedDBSnapshotStorage } from "@/core/lib/storage/snapshotStorage";
import { newId } from "@/core/lib/id";

// Re-export Snapshot type for backward compatibility
export type { Snapshot };

const SNAPSHOTS_STORE = CHARACTER_EDITOR_SNAPSHOTS_STORE;

/**
 * Get the IndexedDB database (uses shared database from storage.ts)
 * Returns null if database or snapshots store is not available
 */
async function getDatabase(): Promise<IDBDatabase | null> {
  const db = await getSharedDatabase();
  if (!db) {
    return null;
  }
  // Verify the snapshots store exists
  if (!db.objectStoreNames.contains(SNAPSHOTS_STORE)) {
    console.warn("Snapshots store not found in database. Please refresh the page to trigger database migration.");
    return null;
  }
  return db;
}

/**
 * Create a snapshot from characters
 */
export function createSnapshot(
  characterSetId: string,
  name: string,
  characters: Character[],
  config: CharacterSetConfig,
): Snapshot {
  const binaryData = binaryToBase64(serializeCharacterRom(characters, config));

  return {
    id: newId(),
    characterSetId,
    name,
    createdAt: Date.now(),
    binaryData,
    config,
    characterCount: characters.length,
  };
}

/**
 * Restore characters from a snapshot
 */
export function restoreSnapshot(snapshot: Snapshot): Character[] {
  const binary = base64ToBinary(snapshot.binaryData);
  return parseCharacterRom(binary, snapshot.config);
}

/**
 * Default snapshot storage implementation: the shared store over this tool's
 * object store, under the base interface's names and the character editor's own.
 */
const store = createIndexedDBSnapshotStorage<Snapshot>({
  storeName: SNAPSHOTS_STORE,
  indexName: "by-character-set",
  getEntityId: (snapshot) => snapshot.characterSetId,
  entityNoun: "character set",
  openDatabase: getDatabase,
});

/** Get all snapshots for a character set, newest first */
export const getSnapshotsForCharacterSet = store.getForEntity;

export const indexedDBSnapshotStorage: ISnapshotStorage = {
  ...store,
  getForCharacterSet: getSnapshotsForCharacterSet,
  deleteAllForCharacterSet: store.deleteAllForEntity,
};
