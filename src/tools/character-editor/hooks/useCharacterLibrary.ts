/**
 * Character Library Management Hook
 *
 * Manages the IndexedDB-backed library of character sets. Handles:
 * - CRUD operations (create, read, update, delete)
 * - Search and filtering (by name, size, manufacturer, system)
 * - Pinned items management
 * - Auto-initialization of built-in and external character sets
 *
 * On first load, imports built-in character sets (C64, Apple II, etc.)
 * and fetches external character sets from the data directory.
 *
 * Supports dependency injection for testing via ICharacterSetStorage.
 *
 * @module hooks/character-editor/useCharacterLibrary
 */
"use client";

import { couldNot } from "@/core/lib/storage/storageErrors";
import { SET_NOT_DELETED, SET_NOT_SAVED } from "@/tools/character-editor/lib/messages";
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  SerializedCharacterSet,
  CharacterSet,
  CharacterSetMetadata,
} from "@/tools/character-editor/lib/types";
import { characterStorage } from "@/tools/character-editor/lib/storage/characterStorage";
import type { CharacterSetSaveWhere, ICharacterSetStorage, ISnapshotStorage } from "@/tools/character-editor/lib/storage/interfaces";
import { indexedDBSnapshotStorage } from "@/tools/character-editor/lib/storage/snapshots";
import {
  deserializeCharacterSet,
  serializeCharacterSet,
} from "@/core/lib/rom/codec";
import { asError, errorMessage } from "@/core/lib/errors";
import { createLogger } from "@/core/lib/log";
import { newId } from "@/core/lib/id";

const log = createLogger("character-editor");

/**
 * Options for useCharacterLibrary hook
 */
export interface UseCharacterLibraryOptions {
  /**
   * Storage implementation to use.
   * Defaults to the real IndexedDB storage singleton.
   * Pass a mock implementation for testing.
   */
  storage?: ICharacterSetStorage;
  /**
   * Where a deleted set's snapshots are removed from.
   * Defaults to the browser's snapshot store.
   */
  snapshotStorage?: Pick<ISnapshotStorage, "deleteAllForEntity">;
}

export interface UseCharacterLibraryResult {
  /** All character sets in the library */
  characterSets: SerializedCharacterSet[];
  /** Loading state */
  loading: boolean;
  /** Error state */
  error: string | null;
  /** Where the sets live once storage is initialised; "localstorage" means IndexedDB was unavailable */
  storageBackend: "indexeddb" | "localstorage" | "memory" | null;
  /** Refresh the library */
  refresh: () => Promise<void>;
  /** Get a character set by ID */
  /**
   * Null means "not there". A store that could not be read answers null too,
   * unless asked with `rethrow`: the edit page asks that way, so it can say
   * the set exists and could not be read instead of "not found".
   */
  getById: (id: string, options?: { rethrow?: boolean }) => Promise<CharacterSet | null>;
  /** Save a character set */
  save: (characterSet: CharacterSet, where?: CharacterSetSaveWhere) => Promise<string>;
  /** Save as a new character set with new name */
  saveAs: (characterSet: CharacterSet, newName: string) => Promise<string>;
  /** Rename a character set */
  rename: (id: string, newName: string) => Promise<void>;
  /** Update metadata for a character set */
  updateMetadata: (id: string, metadata: Partial<CharacterSetMetadata>) => Promise<void>;
  /** Delete a character set */
  deleteSet: (id: string) => Promise<void>;
  /** Toggle pinned state of a character set */
  togglePinned: (id: string) => Promise<void>;
  /** Get available sizes for filtering */
  availableSizes: { width: number; height: number }[];
  /** Check if name exists */
  nameExists: (name: string, excludeId?: string) => Promise<boolean>;
}

/**
 * Hook for managing the character set library
 *
 * Handles CRUD operations, search, filtering, and initialization
 * of default character sets.
 *
 * @param options - Optional configuration including storage dependency injection
 */
export function useCharacterLibrary(
  options?: UseCharacterLibraryOptions,
): UseCharacterLibraryResult {
  // Use injected storage or default to singleton
  const storage = useMemo(() => options?.storage ?? characterStorage, [options?.storage]);
  const snapshotStorage = useMemo(() => options?.snapshotStorage ?? indexedDBSnapshotStorage, [options?.snapshotStorage]);

  const [characterSets, setCharacterSets] = useState<SerializedCharacterSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [storageBackend, setStorageBackend] = useState<"indexeddb" | "localstorage" | "memory" | null>(null);
  const [availableSizes, setAvailableSizes] = useState<{ width: number; height: number }[]>([]);

  // Load library on mount
  const loadLibrary = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Initialize storage
      await storage.initialize();
      setStorageBackend(storage.backend ?? null);

      // Bundled and external sets. `seedBuiltin` owns the reconciliation the
      // three blocks that used to live here did by hand - what is missing, what
      // is stale, and carrying the user's pin and notes onto a replacement. A
      // test double offers none of that and simply does not implement it.
      try {
        await storage.seedProvidedContent?.();
      } catch (e) {
        // Bundled content is not the user's data. If it could not be stored -
        // a full disk - the sets they saved must still be listed.
        log.warn("the bundled character sets could not be stored:", e);
      }

      setCharacterSets(await storage.getAll());

      // Get available sizes for filtering
      const sizes = await storage.getAvailableSizes();
      setAvailableSizes(sizes);
    } catch (e) {
      log.error("the library could not be loaded:", e);
      setError(errorMessage(e, "Failed to load library"));
    } finally {
      setLoading(false);
    }
  }, [storage]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  // Refresh library
  const refresh = useCallback(async () => {
    await loadLibrary();
  }, [loadLibrary]);

  // Get character set by ID
  const getById = useCallback(
    async (id: string, options?: { rethrow?: boolean }): Promise<CharacterSet | null> => {
      try {
        const serialized = await storage.getById(id);
        if (!serialized) return null;
        return deserializeCharacterSet(serialized);
      } catch (e) {
        if (options?.rethrow) throw e;
        log.error(`character set "${id}" could not be read:`, e);
        return null;
      }
    },
    [storage],
  );

  // Save character set
  const save = useCallback(
    async (characterSet: CharacterSet, where?: CharacterSetSaveWhere): Promise<string> => {
      try {
        const serialized = serializeCharacterSet(characterSet);
        const id = await storage.save(serialized, where);
        await refresh();
        return id;
      } catch (e) {
        throw asError(e, SET_NOT_SAVED);
      }
    },
    [storage, refresh],
  );

  // Save as new character set
  const saveAs = useCallback(
    async (characterSet: CharacterSet, newName: string): Promise<string> => {
      try {
        // One reading of the clock: a copy nobody has touched was not updated after it was made.
        const now = Date.now();
        const newSet: CharacterSet = {
          ...characterSet,
          metadata: {
            ...characterSet.metadata,
            id: newId(),
            name: newName,
            createdAt: now,
            updatedAt: now,
            isBuiltIn: false,
            source: "yourself",
            origin: "copied",
            copiedFromId: characterSet.metadata.id,
            copiedFromName: characterSet.metadata.name,
          },
        };
        const serialized = serializeCharacterSet(newSet);
        const id = await storage.save(serialized);
        await refresh();
        return id;
      } catch (e) {
        throw asError(e, SET_NOT_SAVED);
      }
    },
    [storage, refresh],
  );

  // Rename character set
  const rename = useCallback(
    async (id: string, newName: string): Promise<void> => {
      try {
        const serialized = await storage.getById(id);
        if (!serialized) {
          throw new Error("Character set not found");
        }
        const updated: SerializedCharacterSet = {
          ...serialized,
          metadata: {
            ...serialized.metadata,
            name: newName,
            updatedAt: Date.now(),
          },
        };
        await storage.save(updated);
        await refresh();
      } catch (e) {
        throw asError(e, couldNot("rename the character set"));
      }
    },
    [storage, refresh],
  );

  // Update metadata
  const updateMetadata = useCallback(
    async (id: string, metadata: Partial<CharacterSetMetadata>): Promise<void> => {
      try {
        const serialized = await storage.getById(id);
        if (!serialized) {
          throw new Error("Character set not found");
        }
        const updated: SerializedCharacterSet = {
          ...serialized,
          metadata: {
            ...serialized.metadata,
            ...metadata,
            updatedAt: Date.now(),
          },
        };
        await storage.save(updated);
        await refresh();
      } catch (e) {
        throw asError(e, "Failed to update metadata");
      }
    },
    [storage, refresh],
  );

  // Delete character set
  const deleteSet = useCallback(
    async (id: string): Promise<void> => {
      try {
        await storage.delete(id);
        // The set's snapshots go with it. They are kept apart, by the set's id, and left
        // behind nothing lists them again. The set is what was asked for, so a snapshot
        // that will not go is logged and the deletion stands.
        await snapshotStorage.deleteAllForEntity(id).catch((error: unknown) => {
          log.warn(`the snapshots of deleted set "${id}" could not be removed:`, error);
        });
        await refresh();
      } catch (e) {
        throw asError(e, SET_NOT_DELETED);
      }
    },
    [storage, snapshotStorage, refresh],
  );

  // Toggle pinned state
  const togglePinned = useCallback(
    async (id: string): Promise<void> => {
      try {
        await storage.togglePinned(id);
        await refresh();
      } catch (e) {
        throw asError(e, "Failed to toggle pinned state");
      }
    },
    [storage, refresh],
  );

  // Check if name exists
  const nameExists = useCallback(
    async (name: string, excludeId?: string): Promise<boolean> => {
      return storage.nameExists(name, excludeId);
    },
    [storage],
  );

  return {
    characterSets,
    loading,
    error,
    storageBackend,
    refresh,
    getById,
    save,
    saveAs,
    rename,
    updateMetadata,
    deleteSet,
    togglePinned,
    availableSizes,
    nameExists,
  };
}
