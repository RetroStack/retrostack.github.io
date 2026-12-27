/**
 * Song storage.
 *
 * A song is a file in the file store (`vfsSongs.ts`), where Files shows it
 * and a song file put there is in the library. In a browser with no usable
 * IndexedDB at all the file store lasts only the visit, so there the songs
 * stay in localStorage, as they were before they were files. A blocked or
 * errored open throws instead, so the UI can offer a retry rather than
 * silently moving a user's library to a smaller, more fragile store.
 *
 * The first use brings across what an earlier release saved in the shared
 * database's own store (`legacyAdoption.ts`).
 *
 * Saves resolve once the file store has committed the write. Resolving early
 * would let the editor mark itself clean and clear its autosave before the
 * data was durable.
 */

import { openSharedDatabase, resetToolStores, StorageInitError } from "@/core/lib/storage/database";
import { isVfsError } from "@/core/vfs/lib/errors";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { getFileSystem } from "@/core/vfs/lib/instance";
import {
  createLocalStorageWrapper,
  type IKeyValueStorage,
} from "@/core/lib/storage/interfaces";
import { sharedDatabaseCorruption, type CorruptionCallback, type CorruptionState } from "@/core/lib/storage/corruption";
import { readStoredJson } from "@/core/lib/storage/storedJson";
import type { IChiptuneStorage, SerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { chipsKeyFor, toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { CHIPTUNE_SNAPSHOTS_STORE, CHIPTUNE_STORAGE_KEY_AUTOSAVE, CHIPTUNE_STORAGE_KEY_FALLBACK } from "@/tools/chiptune/lib/storage/keys";
import { adoptLegacySongs, browserLegacySource, type LegacySongSource } from "@/tools/chiptune/lib/storage/legacyAdoption";
import { createVfsSongStore, type VfsSongStore } from "@/tools/chiptune/lib/storage/vfsSongs";
import { newId } from "@/core/lib/id";

const isSongList = (value: unknown): value is SerializedSong[] => Array.isArray(value);

export interface ChiptuneStorageOptions {
  /** The file store the songs are kept in; the app's own unless a test gives one held in memory. */
  fileSystem?: () => Promise<FileSystem>;
  /** Where an earlier release's songs are read from, for the adoption. */
  legacySource?: LegacySongSource;
}

export class ChiptuneStorage implements IChiptuneStorage {
  /** The songs in the file store, or null where there is no IndexedDB and they are in localStorage. */
  private files: VfsSongStore | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private readonly kvStorage: IKeyValueStorage;
  private readonly options: ChiptuneStorageOptions;

  constructor(kvStorage?: IKeyValueStorage, options: ChiptuneStorageOptions = {}) {
    this.kvStorage = kvStorage ?? createLocalStorageWrapper();
    this.options = options;
  }

  get backend(): "indexeddb" | "localstorage" {
    return this.files === null ? "localstorage" : "indexeddb";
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
    // The shared database is still what says whether this browser has IndexedDB at all, and it is
    // where the snapshots are and where an earlier release's songs are read from.
    const { db, success, error, reason } = await openSharedDatabase();
    if (!(success && db)) {
      if (reason === "unavailable") {
        this.files = null;
        this.initialized = true;
        return;
      }
      throw new StorageInitError(reason ?? "failed", error ?? "Could not open the song database.");
    }

    let fs: FileSystem;
    try {
      fs = await (this.options.fileSystem ?? getFileSystem)();
    } catch (cause) {
      // The library names a blocked open, which clears once the other tab closes: the file store's is one too.
      if (isVfsError(cause, "BLOCKED")) throw new StorageInitError("blocked", cause.message);
      throw cause;
    }
    // What an earlier release saved is adopted before the first read, so a returning user's library
    // is whole the first time it is listed. The adoption reports its own failures and is tried again
    // on the next visit; it never keeps the library from opening.
    await adoptLegacySongs({ fs, source: this.options.legacySource ?? browserLegacySource(this.kvStorage), kvStorage: this.kvStorage });
    this.files = createVfsSongStore(fs);
    this.initialized = true;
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
    return ChiptuneStorage.sort(this.files ? await this.files.all() : this.fallbackGetAll());
  }

  async getById(id: string): Promise<SerializedSong | null> {
    await this.initialize();
    if (this.files) return this.files.load(id);
    return this.fallbackGetAll().find((song) => song.metadata.id === id) ?? null;
  }

  async save(song: SerializedSong): Promise<string> {
    await this.initialize();
    // Recompute the derived index rather than trusting the caller's copy.
    const record = { ...song, chipsKey: chipsKeyFor(song) };

    if (this.files) {
      await this.files.save(record);
      return record.metadata.id;
    }

    const songs = this.fallbackGetAll();
    const index = songs.findIndex((entry) => entry.metadata.id === record.metadata.id);
    if (index >= 0) songs[index] = record;
    else songs.push(record);
    this.fallbackSaveAll(songs);
    return record.metadata.id;
  }

  async saveAs(song: SerializedSong, newName: string): Promise<string> {
    const now = Date.now();
    const copy = toSerializedSong({
      ...song,
      metadata: {
        ...song.metadata,
        id: newId(),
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
    if (this.files) return this.files.remove(id);
    this.fallbackSaveAll(this.fallbackGetAll().filter((song) => song.metadata.id !== id));
  }

  async clear(): Promise<void> {
    await this.initialize();
    if (this.files) {
      for (const song of await this.files.all()) await this.files.remove(song.metadata.id);
      return;
    }
    this.fallbackSaveAll([]);
  }

  async togglePinned(id: string): Promise<boolean> {
    await this.initialize();
    // On the file, where Files shows it: the song itself is not written again.
    if (this.files) return (await this.files.togglePinned(id)) ?? false;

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

// ---------------------------------------------------------------------------
// Database corruption handlers, wired into ToolConfig
// ---------------------------------------------------------------------------

export function onDatabaseCorruption(callback: CorruptionCallback): () => void {
  return sharedDatabaseCorruption.subscribe(callback);
}

export function getDatabaseCorruptionState(): CorruptionState {
  return sharedDatabaseCorruption.getState();
}

/**
 * Recover from a corrupted database.
 *
 * Clears what is this tool's alone in the shared database: the snapshots,
 * and with them the copy of unsaved changes kept for recovery. The songs are
 * files now, in stores that are every tool's, and are not touched: a song
 * that has to go is deleted in the library or in Files. Nor are the store and
 * the localStorage list an earlier release kept its songs in. They are the
 * only copy of a returning user's songs until `legacyAdoption.ts` has brought
 * them across, and they stay afterwards; the record of what was adopted stays
 * too. An example song that is missing comes back by itself (`seed.ts`).
 *
 * Deleting the whole shared database would take every other tool's data with
 * it, so that is the last resort and not the first move; see
 * `resetToolStores`.
 */
export async function resetDatabase(reload?: () => void): Promise<void> {
  await resetToolStores({
    stores: [CHIPTUNE_SNAPSHOTS_STORE],
    localKeys: [CHIPTUNE_STORAGE_KEY_AUTOSAVE],
    reload,
  });
}
