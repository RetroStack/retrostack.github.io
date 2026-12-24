/**
 * Generic localStorage Entity Storage
 *
 * Provides a localStorage-backed implementation of IEntityStorageExtended.
 * Used as a fallback when IndexedDB is unavailable (e.g., private browsing mode).
 *
 * Design:
 * - Uses per-entity keys for efficient single-entity operations
 * - Maintains a lightweight index for listing/sorting without loading all entities
 * - Fully implements IEntityStorageExtended interface
 *
 * @module lib/storage/localStorageEntityStorage
 */

import type { IEntityStorageExtended } from "./entityStorageInterface";
import type { IKeyValueStorage } from "./interfaces";
import { createLocalStorageWrapper } from "./interfaces";
import { createStorageKey } from "./keyGenerator";
import { readStoredJson } from "@/core/lib/storage/storedJson";
import { newId } from "@/core/lib/id";

// =============================================================================
// Types
// =============================================================================

/**
 * Lightweight index entry for fast listing/sorting
 */
export interface EntityIndexEntry {
  id: string;
  name: string;
  updatedAt: number;
  createdAt: number;
  isPinned: boolean;
}

/**
 * Configuration for localStorage entity storage
 *
 * Provides the functions needed to extract/set entity properties.
 * This allows the generic storage to work with any entity type.
 */
export interface LocalStorageEntityConfig<TEntity> {
  /** Tool name for key prefixes (e.g., "character-editor") */
  toolName: string;

  /** Extract ID from entity */
  getId: (entity: TEntity) => string;

  /** Extract name from entity */
  getName: (entity: TEntity) => string;

  /** Extract updatedAt timestamp from entity */
  getUpdatedAt: (entity: TEntity) => number;

  /** Extract createdAt timestamp from entity */
  getCreatedAt: (entity: TEntity) => number;

  /** Check if entity is pinned */
  getIsPinned: (entity: TEntity) => boolean;

  /** Set pinned state on entity (returns new entity) */
  setIsPinned: (entity: TEntity, isPinned: boolean) => TEntity;

  /** Set updatedAt timestamp on entity (returns new entity) */
  setUpdatedAt: (entity: TEntity, timestamp: number) => TEntity;

  /** Create a copy with new ID and name */
  createCopy: (entity: TEntity, newId: string, newName: string) => TEntity;

  /** Serialize entity to JSON string */
  serialize: (entity: TEntity) => string;

  /** Deserialize entity from JSON string */
  deserialize: (data: string) => TEntity;
}

// =============================================================================
// LocalStorageEntityStorage Class
// =============================================================================

/**
 * localStorage-backed entity storage implementation
 *
 * Uses a per-entity key structure for efficient operations:
 * - Index: `retrostack-<tool>-ls-index` (array of EntityIndexEntry)
 * - Entity: `retrostack-<tool>-ls-entity-<id>` (individual entity data)
 *
 * @template TEntity - The entity type being stored
 */
export class LocalStorageEntityStorage<TEntity>
  implements IEntityStorageExtended<TEntity, string>
{
  private config: LocalStorageEntityConfig<TEntity>;
  private kvStorage: IKeyValueStorage;
  private initialized = false;

  constructor(
    config: LocalStorageEntityConfig<TEntity>,
    kvStorage?: IKeyValueStorage
  ) {
    this.config = config;
    this.kvStorage = kvStorage ?? createLocalStorageWrapper();
  }

  // ===========================================================================
  // Key Generation
  // ===========================================================================

  private getIndexKey(): string {
    return createStorageKey(this.config.toolName, "ls-index");
  }

  private getEntityKey(id: string): string {
    return createStorageKey(this.config.toolName, `ls-entity-${id}`);
  }

  // ===========================================================================
  // Index Management
  // ===========================================================================

  private loadIndex(): EntityIndexEntry[] {
    // An unreadable index is kept aside by the read: the next save writes a
    // new one over it, and everything it listed can no longer be found.
    const isIndex = (value: unknown): value is EntityIndexEntry[] => Array.isArray(value);
    return readStoredJson(this.kvStorage, this.getIndexKey(), isIndex) ?? [];
  }

  private saveIndex(index: EntityIndexEntry[]): void {
    this.kvStorage.setItem(this.getIndexKey(), JSON.stringify(index));
  }

  private updateIndex(entity: TEntity): void {
    const id = this.config.getId(entity);
    const index = this.loadIndex();
    const existingIdx = index.findIndex((e) => e.id === id);

    const entry: EntityIndexEntry = {
      id,
      name: this.config.getName(entity),
      updatedAt: this.config.getUpdatedAt(entity),
      createdAt: this.config.getCreatedAt(entity),
      isPinned: this.config.getIsPinned(entity),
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
  // Entity Storage
  // ===========================================================================

  private loadEntity(id: string): TEntity | null {
    const data = this.kvStorage.getItem(this.getEntityKey(id));
    if (!data) return null;
    try {
      return this.config.deserialize(data);
    } catch {
      console.warn(`Failed to deserialize entity ${id}`);
      return null;
    }
  }

  private saveEntity(entity: TEntity): void {
    const id = this.config.getId(entity);
    const data = this.config.serialize(entity);
    this.kvStorage.setItem(this.getEntityKey(id), data);
  }

  private deleteEntity(id: string): void {
    this.kvStorage.removeItem(this.getEntityKey(id));
  }

  // ===========================================================================
  // IEntityStorageBase Implementation
  // ===========================================================================

  async initialize(): Promise<void> {
    // No initialization needed for localStorage
    this.initialized = true;
  }

  async getById(id: string): Promise<TEntity | null> {
    return this.loadEntity(id);
  }

  async save(entity: TEntity): Promise<string> {
    const id = this.config.getId(entity);
    // Update the entity's updatedAt timestamp
    const updatedEntity = this.config.setUpdatedAt(entity, Date.now());
    this.saveEntity(updatedEntity);
    this.updateIndex(updatedEntity);
    return id;
  }

  async delete(id: string): Promise<void> {
    this.deleteEntity(id);
    this.removeFromIndex(id);
  }

  async clear(): Promise<void> {
    const index = this.loadIndex();
    // Delete all entities
    for (const entry of index) {
      this.deleteEntity(entry.id);
    }
    // Clear the index
    this.saveIndex([]);
  }

  // ===========================================================================
  // IEntityStorageExtended Implementation
  // ===========================================================================

  async getAll(): Promise<TEntity[]> {
    const index = this.loadIndex();
    const entities: TEntity[] = [];

    for (const entry of index) {
      const entity = this.loadEntity(entry.id);
      if (entity) {
        entities.push(entity);
      }
    }

    return entities;
  }

  async saveAs(entity: TEntity, newName: string): Promise<string> {
    const copyId = newId();
    const copy = this.config.createCopy(entity, copyId, newName);
    await this.save(copy);
    return copyId;
  }

  async togglePinned(id: string): Promise<boolean> {
    const entity = await this.getById(id);
    if (!entity) {
      throw new Error(`Entity with id ${id} not found`);
    }

    const currentPinned = this.config.getIsPinned(entity);
    const updatedEntity = this.config.setIsPinned(entity, !currentPinned);
    await this.save(updatedEntity);

    return !currentPinned;
  }

  async nameExists(name: string, excludeId?: string): Promise<boolean> {
    const index = this.loadIndex();
    return index.some(
      (entry) =>
        entry.name.toLowerCase() === name.toLowerCase() &&
        entry.id !== excludeId
    );
  }

  async count(): Promise<number> {
    const index = this.loadIndex();
    return index.length;
  }

  async isEmpty(): Promise<boolean> {
    const count = await this.count();
    return count === 0;
  }

  // ===========================================================================
  // Additional Utility Methods
  // ===========================================================================

  /**
   * Get all index entries (for listing without loading full entities)
   */
  async getAllIndexEntries(): Promise<EntityIndexEntry[]> {
    return this.loadIndex();
  }

  /**
   * Check if storage is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Get the storage backend type (for debugging)
   */
  getStorageType(): string {
    return "localStorage";
  }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create a localStorage entity storage instance
 *
 * @param config - Configuration for the entity type
 * @param kvStorage - Optional key-value storage (for testing)
 * @returns LocalStorageEntityStorage instance
 */
export function createLocalStorageEntityStorage<TEntity>(
  config: LocalStorageEntityConfig<TEntity>,
  kvStorage?: IKeyValueStorage
): LocalStorageEntityStorage<TEntity> {
  return new LocalStorageEntityStorage(config, kvStorage);
}
