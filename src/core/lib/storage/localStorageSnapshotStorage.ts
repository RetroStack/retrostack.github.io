/**
 * Generic localStorage Snapshot Storage
 *
 * Provides a localStorage-backed implementation of ISnapshotStorageBase.
 * Used as a fallback when IndexedDB is unavailable (e.g., private browsing mode).
 *
 * Design:
 * - Uses per-snapshot keys for efficient single-snapshot operations
 * - Maintains a lightweight index for listing/sorting without loading all snapshots
 * - Respects maxSnapshots limit per entity
 *
 * @module lib/storage/localStorageSnapshotStorage
 */

import type { SnapshotBase, ISnapshotStorageBase } from "./snapshotInterfaces";
import type { IEnumerableKeyValueStorage, IKeyValueStorage } from "./interfaces";
import { createLocalStorageWrapper } from "./interfaces";
import { createStorageKey } from "./keyGenerator";
import { readStoredJson } from "@/core/lib/storage/storedJson";
import { DEFAULT_MAX_SNAPSHOTS, getCapacityErrorMessage } from "./snapshotUtils";

// =============================================================================
// Types
// =============================================================================

/**
 * Lightweight index entry for snapshots
 */
interface SnapshotIndexEntry {
  id: string;
  name: string;
  entityId: string;
  createdAt: number;
}

/**
 * Configuration for localStorage snapshot storage
 */
export interface LocalStorageSnapshotConfig<TSnapshot extends SnapshotBase> {
  /** Tool name for key prefixes (e.g., "character-editor") */
  toolName: string;

  /** Extract entity ID from snapshot */
  getEntityId: (snapshot: TSnapshot) => string;

  /** Maximum snapshots allowed per entity */
  maxSnapshots?: number;

  /** The entity's noun, for the message at the limit: "document". */
  entityNoun?: string;

  /** Serialize snapshot to JSON string */
  serialize: (snapshot: TSnapshot) => string;

  /** Deserialize snapshot from JSON string */
  deserialize: (data: string) => TSnapshot;
}

// =============================================================================
// LocalStorageSnapshotStorage Class
// =============================================================================

/**
 * localStorage-backed snapshot storage implementation
 *
 * Uses a per-snapshot key structure:
 * - Index: `retrostack-<tool>-ls-snapshot-index` (array of SnapshotIndexEntry)
 * - Snapshot: `retrostack-<tool>-ls-snapshot-<id>` (individual snapshot data)
 *
 * @template TSnapshot - The snapshot type, must extend SnapshotBase
 */
export class LocalStorageSnapshotStorage<TSnapshot extends SnapshotBase>
  implements ISnapshotStorageBase<TSnapshot>
{
  private config: LocalStorageSnapshotConfig<TSnapshot>;
  private kvStorage: IKeyValueStorage;
  private maxSnapshots: number;

  constructor(
    config: LocalStorageSnapshotConfig<TSnapshot>,
    kvStorage?: IKeyValueStorage
  ) {
    this.config = config;
    this.kvStorage = kvStorage ?? createLocalStorageWrapper();
    this.maxSnapshots = config.maxSnapshots ?? DEFAULT_MAX_SNAPSHOTS;
  }

  // ===========================================================================
  // Key Generation
  // ===========================================================================

  private getIndexKey(): string {
    return createStorageKey(this.config.toolName, "ls-snapshot-index");
  }

  private getSnapshotKey(id: string): string {
    return createStorageKey(this.config.toolName, `ls-snapshot-${id}`);
  }

  // ===========================================================================
  // Index Management
  // ===========================================================================

  private loadIndex(): SnapshotIndexEntry[] {
    // An unreadable index is kept aside by the read: the next save writes a
    // new one over it, and everything it listed can no longer be found.
    const isIndex = (value: unknown): value is SnapshotIndexEntry[] => Array.isArray(value);
    return readStoredJson(this.kvStorage, this.getIndexKey(), isIndex) ?? [];
  }

  private saveIndex(index: SnapshotIndexEntry[]): void {
    this.kvStorage.setItem(this.getIndexKey(), JSON.stringify(index));
  }

  private updateIndex(snapshot: TSnapshot): void {
    const index = this.loadIndex();
    const existingIdx = index.findIndex((e) => e.id === snapshot.id);

    const entry: SnapshotIndexEntry = {
      id: snapshot.id,
      name: snapshot.name,
      entityId: this.config.getEntityId(snapshot),
      createdAt: snapshot.createdAt,
    };

    if (existingIdx >= 0) {
      index[existingIdx] = entry;
    } else {
      index.push(entry);
    }

    this.saveIndex(index);
  }

  private removeFromIndex(id: string): void {
    const index = this.loadIndex();
    const filtered = index.filter((e) => e.id !== id);
    this.saveIndex(filtered);
  }

  // ===========================================================================
  // Snapshot Storage
  // ===========================================================================

  private loadSnapshot(id: string): TSnapshot | null {
    const data = this.kvStorage.getItem(this.getSnapshotKey(id));
    if (!data) return null;
    try {
      return this.config.deserialize(data);
    } catch {
      console.warn(`Failed to deserialize snapshot ${id}`);
      return null;
    }
  }

  private saveSnapshot(snapshot: TSnapshot): void {
    const data = this.config.serialize(snapshot);
    this.kvStorage.setItem(this.getSnapshotKey(snapshot.id), data);
  }

  private deleteSnapshot(id: string): void {
    this.kvStorage.removeItem(this.getSnapshotKey(id));
  }

  // ===========================================================================
  // ISnapshotStorageBase Implementation
  // ===========================================================================

  async save(snapshot: TSnapshot): Promise<void> {
    const entityId = this.config.getEntityId(snapshot);

    // The snapshot over the limit is refused, as every snapshot store refuses
    // it. This one used to make room by deleting the oldest, without a word.
    if ((await this.getCount(entityId)) >= this.maxSnapshots) {
      throw new Error(getCapacityErrorMessage(this.maxSnapshots, this.config.entityNoun));
    }

    this.saveSnapshot(snapshot);
    this.updateIndex(snapshot);
  }

  async getForEntity(entityId: string): Promise<TSnapshot[]> {
    const index = this.loadIndex();
    const entityEntries = index.filter((e) => e.entityId === entityId);

    // Sort by createdAt (newest first)
    entityEntries.sort((a, b) => b.createdAt - a.createdAt);

    const snapshots: TSnapshot[] = [];
    for (const entry of entityEntries) {
      const snapshot = this.loadSnapshot(entry.id);
      if (snapshot) {
        snapshots.push(snapshot);
      }
    }

    return snapshots;
  }

  async getById(id: string): Promise<TSnapshot | null> {
    return this.loadSnapshot(id);
  }

  async delete(id: string): Promise<void> {
    this.deleteSnapshot(id);
    this.removeFromIndex(id);
  }

  async deleteAllForEntity(entityId: string): Promise<void> {
    const snapshots = await this.getForEntity(entityId);
    for (const snapshot of snapshots) {
      await this.delete(snapshot.id);
    }
  }

  async rename(id: string, newName: string): Promise<void> {
    const snapshot = await this.getById(id);
    if (!snapshot) {
      throw new Error("Snapshot not found");
    }

    // Create updated snapshot with new name
    const updatedSnapshot = { ...snapshot, name: newName };
    this.saveSnapshot(updatedSnapshot);
    this.updateIndex(updatedSnapshot);
  }

  async getCount(entityId: string): Promise<number> {
    const index = this.loadIndex();
    return index.filter((e) => e.entityId === entityId).length;
  }

  async isAtCapacity(entityId: string): Promise<boolean> {
    const count = await this.getCount(entityId);
    return count >= this.maxSnapshots;
  }

  getMaxSnapshots(): number {
    return this.maxSnapshots;
  }

  // ===========================================================================
  // Additional Utility Methods
  // ===========================================================================

  /**
   * Every key this store has written, for a reset to remove: the index, each
   * snapshot it lists and, where the storage can list its keys, whatever else
   * sits under the store's prefix: a snapshot a lost index no longer lists, an
   * unreadable index that was kept aside.
   */
  storageKeys(): string[] {
    const prefix = createStorageKey(this.config.toolName, "ls-snapshot-");
    const listed = [this.getIndexKey(), ...this.loadIndex().map((entry) => this.getSnapshotKey(entry.id))];
    const storage: IKeyValueStorage & Partial<Pick<IEnumerableKeyValueStorage, "keys">> = this.kvStorage;
    const found = storage.keys?.().filter((key) => key.startsWith(prefix)) ?? [];
    return [...new Set([...listed, ...found])];
  }

  /**
   * Clear all snapshots (for testing)
   */
  async clear(): Promise<void> {
    const index = this.loadIndex();
    for (const entry of index) {
      this.deleteSnapshot(entry.id);
    }
    this.saveIndex([]);
  }

  /**
   * Get the storage backend type (for debugging)
   */
  getStorageType(): string {
    return "localStorage";
  }
}
