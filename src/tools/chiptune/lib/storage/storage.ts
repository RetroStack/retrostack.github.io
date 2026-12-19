/**
 * Song storage.
 *
 * IndexedDB through the shared database, with a localStorage fallback for the
 * one failure that warrants it: no usable IndexedDB at all. A blocked or errored
 * open throws instead, so the UI can offer a retry rather than silently moving a
 * user's library to a smaller, more fragile store.
 *
 * Saves resolve on **transaction commit**, not on request success. Resolving
 * early would let the editor mark itself clean and clear its autosave before the
 * data was durable.
 */

import { openSharedDatabase, resetToolStores, type DatabaseOpenFailureReason } from "@/core/lib/storage/database";
import { promisifyRequest, promisifyTransaction } from "@/core/lib/storage/idb";
import {
  createLocalStorageWrapper,
  type IKeyValueStorage,
} from "@/core/lib/storage/interfaces";
import { sharedDatabaseCorruption, type DatabaseCorruptionState } from "@/core/lib/storage/corruption";
import { readStoredJson } from "@/core/lib/storage/storedJson";
import type { IChiptuneStorage, SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { chipsKeyFor, toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import {
  CHIPTUNE_SNAPSHOTS_STORE,
  CHIPTUNE_STORAGE_KEY_AUTOSAVE,
  CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION,
  CHIPTUNE_STORAGE_KEY_FALLBACK,
  CHIPTUNE_STORE_NAME,
} from "@/tools/chiptune/lib/storage/keys";
import { generateId } from "@/tools/chiptune/lib/model/defaults";

const isSongList = (value: unknown): value is SerializedSong[] => Array.isArray(value);

export type StorageInitFailureReason = DatabaseOpenFailureReason;

/** Distinguishes "retry might work" from "fall back to localStorage". */
export class StorageInitError extends Error {
  constructor(
    readonly reason: StorageInitFailureReason,
    message: string,
  ) {
    super(message);
    this.name = "StorageInitError";
  }
}

export class ChiptuneStorage implements IChiptuneStorage {
  private db: IDBDatabase | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private readonly kvStorage: IKeyValueStorage;

  constructor(kvStorage?: IKeyValueStorage) {
    this.kvStorage = kvStorage ?? createLocalStorageWrapper();
  }

  get backend(): "indexeddb" | "localstorage" {
    return this.db === null ? "localstorage" : "indexeddb";
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    // Memoised so concurrent callers share one open, and cleared on failure so a
    // retry actually retries.
    if (!this.initPromise) {
      this.initPromise = this.openDatabase().catch((error) => {
        this.initPromise = null;
        throw error;
      });
    }
    await this.initPromise;
  }

  private async openDatabase(): Promise<void> {
    const { db, success, error, reason } = await openSharedDatabase();
    if (success && db) {
      this.db = db;
      this.initialized = true;
      return;
    }
    if (reason === "unavailable") {
      this.db = null;
      this.initialized = true;
      return;
    }
    throw new StorageInitError(reason ?? "failed", error ?? "Could not open the song database.");
  }

  private useFallback(): boolean {
    return this.db === null;
  }

  private fallbackGetAll(): SerializedSong[] {
    // An unreadable library is kept aside by the read, since every save here
    // writes the whole list back over it.
    return readStoredJson(this.kvStorage, CHIPTUNE_STORAGE_KEY_FALLBACK, isSongList) ?? [];
  }

  private fallbackSaveAll(songs: SerializedSong[]): void {
    this.kvStorage.setItem(CHIPTUNE_STORAGE_KEY_FALLBACK, JSON.stringify(songs));
  }

  /** Pinned songs first, then most recently updated. */
  private static sort(songs: SerializedSong[]): SerializedSong[] {
    return [...songs].sort((a, b) => {
      const pinned = Number(b.metadata.isPinned ?? false) - Number(a.metadata.isPinned ?? false);
      if (pinned !== 0) return pinned;
      return b.metadata.updatedAt - a.metadata.updatedAt;
    });
  }

  async getAll(): Promise<SerializedSong[]> {
    await this.initialize();
    if (this.useFallback()) return ChiptuneStorage.sort(this.fallbackGetAll());

    const transaction = this.db!.transaction([CHIPTUNE_STORE_NAME], "readonly");
    const songs = await promisifyRequest<SerializedSong[]>(
      transaction.objectStore(CHIPTUNE_STORE_NAME).getAll(),
    );
    return ChiptuneStorage.sort(songs);
  }

  async getById(id: string): Promise<SerializedSong | null> {
    await this.initialize();
    if (this.useFallback()) {
      return this.fallbackGetAll().find((song) => song.metadata.id === id) ?? null;
    }

    const transaction = this.db!.transaction([CHIPTUNE_STORE_NAME], "readonly");
    const song = await promisifyRequest<SerializedSong | undefined>(
      transaction.objectStore(CHIPTUNE_STORE_NAME).get(id),
    );
    return song ?? null;
  }

  async save(song: SerializedSong): Promise<string> {
    await this.initialize();
    // Recompute the derived index rather than trusting the caller's copy.
    const record = { ...song, chipsKey: chipsKeyFor(song) };

    if (this.useFallback()) {
      const songs = this.fallbackGetAll();
      const index = songs.findIndex((entry) => entry.metadata.id === record.metadata.id);
      if (index >= 0) songs[index] = record;
      else songs.push(record);
      this.fallbackSaveAll(songs);
      return record.metadata.id;
    }

    const transaction = this.db!.transaction([CHIPTUNE_STORE_NAME], "readwrite");
    transaction.objectStore(CHIPTUNE_STORE_NAME).put(record);
    await promisifyTransaction(transaction, "Save song");
    return record.metadata.id;
  }

  async saveAs(song: SerializedSong, newName: string): Promise<string> {
    const now = Date.now();
    const copy = toSerializedSong({
      ...song,
      metadata: {
        ...song.metadata,
        id: generateId(),
        name: newName,
        createdAt: now,
        updatedAt: now,
        // A copy of a built-in is the user's own, and must be editable.
        isBuiltIn: false,
        isPinned: false,
      },
    });
    return this.save(copy);
  }

  async delete(id: string): Promise<void> {
    await this.initialize();
    if (this.useFallback()) {
      this.fallbackSaveAll(this.fallbackGetAll().filter((song) => song.metadata.id !== id));
      return;
    }

    const transaction = this.db!.transaction([CHIPTUNE_STORE_NAME], "readwrite");
    transaction.objectStore(CHIPTUNE_STORE_NAME).delete(id);
    await promisifyTransaction(transaction, "Delete song");
  }

  async clear(): Promise<void> {
    await this.initialize();
    if (this.useFallback()) {
      this.fallbackSaveAll([]);
      return;
    }

    const transaction = this.db!.transaction([CHIPTUNE_STORE_NAME], "readwrite");
    transaction.objectStore(CHIPTUNE_STORE_NAME).clear();
    await promisifyTransaction(transaction, "Clear songs");
  }

  async togglePinned(id: string): Promise<boolean> {
    const song = await this.getById(id);
    if (!song) return false;

    const pinned = !(song.metadata.isPinned ?? false);
    await this.save({ ...song, metadata: { ...song.metadata, isPinned: pinned } });
    return pinned;
  }

  async nameExists(name: string, excludeId?: string): Promise<boolean> {
    const songs = await this.getAll();
    const target = name.trim().toLowerCase();
    return songs.some(
      (song) => song.metadata.id !== excludeId && song.metadata.name.trim().toLowerCase() === target,
    );
  }

  async count(): Promise<number> {
    return (await this.getAll()).length;
  }

  async isEmpty(): Promise<boolean> {
    return (await this.count()) === 0;
  }

  async search(query: string): Promise<SerializedSong[]> {
    const term = query.trim().toLowerCase();
    if (!term) return this.getAll();

    return (await this.getAll()).filter((song) => {
      const { name, description, author, tags } = song.metadata;
      return (
        name.toLowerCase().includes(term) ||
        (description ?? "").toLowerCase().includes(term) ||
        (author ?? "").toLowerCase().includes(term) ||
        (tags ?? []).some((tag) => tag.toLowerCase().includes(term))
      );
    });
  }

  async getAvailableChipKeys(): Promise<string[]> {
    const songs = await this.getAll();
    return [...new Set(songs.map((song) => song.chipsKey).filter(Boolean))].sort();
  }
}

/** Shared instance used by the app; tests inject their own. */
export const chiptuneStorage = new ChiptuneStorage();

/** Direct access for the snapshot store, which shares the connection. */
export async function getSharedDatabase(): Promise<IDBDatabase | null> {
  await chiptuneStorage.initialize();
  return chiptuneStorage.backend === "indexeddb" ? await openSharedDatabase().then((r) => r.db) : null;
}

// ---------------------------------------------------------------------------
// Database corruption handlers, wired into ToolConfig
// ---------------------------------------------------------------------------

export function onDatabaseCorruption(callback: (state: DatabaseCorruptionState) => void): () => void {
  return sharedDatabaseCorruption.subscribe(callback);
}

export function getDatabaseCorruptionState(): DatabaseCorruptionState {
  return sharedDatabaseCorruption.getState();
}

/**
 * Recover from a corrupted database.
 *
 * Clears only this tool's stores. Deleting the whole shared database would take
 * every other tool's data with it, so that is the last resort and not the first
 * move; see `resetToolStores`.
 *
 * The seeding marker goes too. Left behind, it told the next visit that the
 * example songs were all there, and they never came back.
 */
export async function resetDatabase(reload?: () => void): Promise<void> {
  await resetToolStores({
    stores: [CHIPTUNE_STORE_NAME, CHIPTUNE_SNAPSHOTS_STORE],
    localKeys: [CHIPTUNE_STORAGE_KEY_FALLBACK, CHIPTUNE_STORAGE_KEY_AUTOSAVE, CHIPTUNE_STORAGE_KEY_BUILTIN_VERSION],
    reload,
  });
}
