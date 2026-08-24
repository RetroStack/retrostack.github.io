/**
 * localStorage-backed Character Set Storage
 *
 * Implements ICharacterSetStorage using localStorage as a fallback
 * when IndexedDB is unavailable. Uses per-entity keys for efficiency.
 *
 * @module lib/character-editor/storage/localStorageCharacterSetStorage
 */

import type { SerializedCharacterSet, CharacterSetNote } from "@/tools/character-editor/lib/types";
import { generateId } from "@/tools/character-editor/lib/types";
import type { ICharacterSetStorage } from "./interfaces";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { LocalStorageEntityStorage, type LocalStorageEntityConfig } from "@/core/lib/storage/localStorageEntityStorage";

// =============================================================================
// localStorage Key Prefix
// =============================================================================

const TOOL_NAME = "character-editor";

// =============================================================================
// Entity Configuration
// =============================================================================

/**
 * Configuration for character set entity storage
 */
function createCharacterSetConfig(): LocalStorageEntityConfig<SerializedCharacterSet> {
  return {
    toolName: TOOL_NAME,

    getId: (entity) => entity.metadata.id,
    getName: (entity) => entity.metadata.name,
    getUpdatedAt: (entity) => entity.metadata.updatedAt,
    getCreatedAt: (entity) => entity.metadata.createdAt,
    getIsPinned: (entity) => entity.metadata.isPinned ?? false,

    setIsPinned: (entity, isPinned) => ({
      ...entity,
      metadata: { ...entity.metadata, isPinned },
    }),

    setUpdatedAt: (entity, timestamp) => ({
      ...entity,
      metadata: { ...entity.metadata, updatedAt: timestamp },
    }),

    createCopy: (entity, newId, newName) => ({
      ...entity,
      metadata: {
        ...entity.metadata,
        id: newId,
        name: newName,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isBuiltIn: false,
        source: "yourself",
      },
    }),

    serialize: (entity) => JSON.stringify(entity),

    deserialize: (data) => {
      const entity = JSON.parse(data) as SerializedCharacterSet;
      // Ensure all required fields exist (migration)
      return {
        ...entity,
        metadata: {
          ...entity.metadata,
          manufacturer: entity.metadata.manufacturer ?? "",
          system: entity.metadata.system ?? "",
          locale: entity.metadata.locale ?? "",
          isPinned: entity.metadata.isPinned ?? false,
          notes: entity.metadata.notes ?? [],
          origin: migrateOrigin(entity.metadata.origin, entity.metadata.isBuiltIn),
        },
      };
    },
  };
}

/**
 * Migrate legacy origin values
 */
function migrateOrigin(origin: string | undefined, isBuiltIn: boolean): SerializedCharacterSet["metadata"]["origin"] {
  if (origin === undefined) {
    return isBuiltIn ? "binary" : "created";
  }
  // Convert legacy "imported" to "binary"
  if ((origin as string) === "imported") {
    return "binary";
  }
  return origin as SerializedCharacterSet["metadata"]["origin"];
}

// =============================================================================
// LocalStorageCharacterSetStorage Class
// =============================================================================

/**
 * localStorage-backed character set storage
 *
 * Implements ICharacterSetStorage using LocalStorageEntityStorage
 * for basic CRUD operations, with additional character-specific methods.
 */
export class LocalStorageCharacterSetStorage implements ICharacterSetStorage {
  private baseStorage: LocalStorageEntityStorage<SerializedCharacterSet>;

  constructor(kvStorage?: IKeyValueStorage) {
    this.baseStorage = new LocalStorageEntityStorage(
      createCharacterSetConfig(),
      kvStorage ?? createLocalStorageWrapper(),
    );
  }

  // ===========================================================================
  // IEntityStorageBase Implementation (delegated to base)
  // ===========================================================================

  async initialize(): Promise<void> {
    return this.baseStorage.initialize();
  }

  async getById(id: string): Promise<SerializedCharacterSet | null> {
    return this.baseStorage.getById(id);
  }

  async save(characterSet: SerializedCharacterSet): Promise<string> {
    // Add size key for consistency with IndexedDB version
    const setWithSizeKey = {
      ...characterSet,
      sizeKey: `${characterSet.config.width}x${characterSet.config.height}`,
    };
    return this.baseStorage.save(setWithSizeKey);
  }

  async delete(id: string): Promise<void> {
    return this.baseStorage.delete(id);
  }

  async clear(): Promise<void> {
    return this.baseStorage.clear();
  }

  // ===========================================================================
  // IEntityStorageExtended Implementation
  // ===========================================================================

  async getAll(): Promise<SerializedCharacterSet[]> {
    const all = await this.baseStorage.getAll();
    // Sort by pinned first, then by updated date (newest first)
    return all.sort((a, b) => {
      const aPinned = a.metadata.isPinned ? 1 : 0;
      const bPinned = b.metadata.isPinned ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      return b.metadata.updatedAt - a.metadata.updatedAt;
    });
  }

  async saveAs(characterSet: SerializedCharacterSet, newName: string): Promise<string> {
    return this.baseStorage.saveAs(characterSet, newName);
  }

  async togglePinned(id: string): Promise<boolean> {
    return this.baseStorage.togglePinned(id);
  }

  async nameExists(name: string, excludeId?: string): Promise<boolean> {
    return this.baseStorage.nameExists(name, excludeId);
  }

  async count(): Promise<number> {
    return this.baseStorage.count();
  }

  async isEmpty(): Promise<boolean> {
    return this.baseStorage.isEmpty();
  }

  // ===========================================================================
  // Notes Operations (character-editor specific)
  // ===========================================================================

  async addNote(id: string, text: string): Promise<CharacterSetNote> {
    const set = await this.getById(id);
    if (!set) {
      throw new Error("Character set not found");
    }

    const now = Date.now();
    const note: CharacterSetNote = {
      id: generateId(),
      text,
      createdAt: now,
      updatedAt: now,
    };

    const updated: SerializedCharacterSet = {
      ...set,
      metadata: {
        ...set.metadata,
        notes: [...(set.metadata.notes ?? []), note],
      },
    };

    await this.save(updated);
    return note;
  }

  async updateNote(id: string, noteId: string, text: string): Promise<CharacterSetNote> {
    const set = await this.getById(id);
    if (!set) {
      throw new Error("Character set not found");
    }

    const notes = set.metadata.notes ?? [];
    const noteIndex = notes.findIndex((n) => n.id === noteId);
    if (noteIndex === -1) {
      throw new Error("Note not found");
    }

    const updatedNote: CharacterSetNote = {
      ...notes[noteIndex],
      text,
      updatedAt: Date.now(),
    };

    const updatedNotes = [...notes];
    updatedNotes[noteIndex] = updatedNote;

    const updated: SerializedCharacterSet = {
      ...set,
      metadata: {
        ...set.metadata,
        notes: updatedNotes,
      },
    };

    await this.save(updated);
    return updatedNote;
  }

  async deleteNote(id: string, noteId: string): Promise<void> {
    const set = await this.getById(id);
    if (!set) {
      throw new Error("Character set not found");
    }

    const notes = set.metadata.notes ?? [];
    const updatedNotes = notes.filter((n) => n.id !== noteId);

    const updated: SerializedCharacterSet = {
      ...set,
      metadata: {
        ...set.metadata,
        notes: updatedNotes,
      },
    };

    await this.save(updated);
  }

  async getNotes(id: string): Promise<CharacterSetNote[]> {
    const set = await this.getById(id);
    if (!set) {
      throw new Error("Character set not found");
    }
    return set.metadata.notes ?? [];
  }

  // ===========================================================================
  // Search and Filter (character-editor specific)
  // ===========================================================================

  async search(query: string): Promise<SerializedCharacterSet[]> {
    const all = await this.getAll();
    const lowerQuery = query.toLowerCase();

    return all.filter(
      (set) =>
        set.metadata.name.toLowerCase().includes(lowerQuery) ||
        set.metadata.description.toLowerCase().includes(lowerQuery) ||
        set.metadata.source.toLowerCase().includes(lowerQuery) ||
        set.metadata.manufacturer.toLowerCase().includes(lowerQuery) ||
        set.metadata.system.toLowerCase().includes(lowerQuery) ||
        set.metadata.locale.toLowerCase().includes(lowerQuery),
    );
  }

  async filterBySize(width: number | null, height: number | null): Promise<SerializedCharacterSet[]> {
    const all = await this.getAll();

    return all.filter((set) => {
      if (width !== null && set.config.width !== width) return false;
      if (height !== null && set.config.height !== height) return false;
      return true;
    });
  }

  async filterByManufacturers(manufacturers: string[]): Promise<SerializedCharacterSet[]> {
    if (manufacturers.length === 0) {
      return this.getAll();
    }
    const all = await this.getAll();
    const lowerManufacturers = manufacturers.map((m) => m.toLowerCase());
    return all.filter((set) => lowerManufacturers.includes(set.metadata.manufacturer.toLowerCase()));
  }

  async filterBySystems(systems: string[]): Promise<SerializedCharacterSet[]> {
    if (systems.length === 0) {
      return this.getAll();
    }
    const all = await this.getAll();
    const lowerSystems = systems.map((s) => s.toLowerCase());
    return all.filter((set) => lowerSystems.includes(set.metadata.system.toLowerCase()));
  }

  // ===========================================================================
  // Aggregation Queries (character-editor specific)
  // ===========================================================================

  async getAvailableManufacturers(): Promise<string[]> {
    const all = await this.getAll();
    const manufacturers = new Set<string>();
    for (const set of all) {
      if (set.metadata.manufacturer) {
        manufacturers.add(set.metadata.manufacturer);
      }
    }
    return Array.from(manufacturers).sort();
  }

  async getAvailableSystems(): Promise<string[]> {
    const all = await this.getAll();
    const systems = new Set<string>();
    for (const set of all) {
      if (set.metadata.system) {
        systems.add(set.metadata.system);
      }
    }
    return Array.from(systems).sort();
  }

  async getAvailableSizes(): Promise<{ width: number; height: number }[]> {
    const all = await this.getAll();
    const sizeMap = new Map<string, { width: number; height: number }>();

    for (const set of all) {
      const key = `${set.config.width}x${set.config.height}`;
      if (!sizeMap.has(key)) {
        sizeMap.set(key, {
          width: set.config.width,
          height: set.config.height,
        });
      }
    }

    return Array.from(sizeMap.values()).sort((a, b) => {
      if (a.width !== b.width) return a.width - b.width;
      return a.height - b.height;
    });
  }

  // ===========================================================================
  // Utility Methods
  // ===========================================================================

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
 * Create a localStorage-backed character set storage
 *
 * @param kvStorage - Optional key-value storage (for testing)
 * @returns LocalStorageCharacterSetStorage instance
 */
export function createLocalStorageCharacterSetStorage(kvStorage?: IKeyValueStorage): LocalStorageCharacterSetStorage {
  return new LocalStorageCharacterSetStorage(kvStorage);
}
