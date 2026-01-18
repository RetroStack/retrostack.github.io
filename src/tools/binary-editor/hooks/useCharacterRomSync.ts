/**
 * Binary Editor - Character ROM Sync Hook
 *
 * Manages bidirectional synchronization between binary editor documents
 * and character sets in the character editor library.
 *
 * Features:
 * - Load character sets as binary documents
 * - Track unsaved changes to character ROMs
 * - Sync edits back to character library
 * - Handle sync conflicts
 *
 * @module hooks/binary-editor/useCharacterRomSync
 */
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import type { BinaryDocument, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import {
  type ICharacterStorageAdapter,
  CharacterRomAdapter,
  getLinkedCharacterSetId,
  isLinkedToCharacterSet,
} from "@/tools/binary-editor/lib/integration/characterRomAdapter";

/**
 * Character storage adapter interface (for dependency injection)
 */
export { ICharacterStorageAdapter };

/**
 * Options for useCharacterRomSync hook
 */
export interface UseCharacterRomSyncOptions {
  /**
   * Custom storage adapter (for testing)
   */
  storage?: ICharacterStorageAdapter;
}

/**
 * Sync state for a character ROM document
 */
export interface CharacterRomSyncState {
  /** Whether the document has unsynced changes */
  hasUnsyncedChanges: boolean;
  /** Whether sync is in progress */
  syncing: boolean;
  /** Last sync timestamp */
  lastSyncedAt: number | null;
  /** Sync error if any */
  syncError: string | null;
}

/**
 * Result of the useCharacterRomSync hook
 */
export interface UseCharacterRomSyncResult {
  /** Character ROMs as binary documents */
  characterRoms: SerializedBinaryDocument[];
  /** Loading state */
  loading: boolean;
  /** Error state */
  error: string | null;
  /** Refresh character ROM list */
  refresh: () => Promise<void>;
  /**
   * Load a character set as a binary document for editing
   * @param characterSetId - ID of the character set
   * @returns Binary document or null if not found
   */
  loadCharacterRom: (characterSetId: string) => Promise<BinaryDocument | null>;
  /**
   * Check if a document is linked to a character set
   */
  isLinked: (doc: BinaryDocument | SerializedBinaryDocument) => boolean;
  /**
   * Get the linked character set ID
   */
  getLinkedId: (doc: BinaryDocument | SerializedBinaryDocument) => string | null;
  /**
   * Sync edits back to character library
   * @param binaryDoc - The edited binary document
   * @returns Success status
   */
  syncToCharacterSet: (binaryDoc: BinaryDocument) => Promise<boolean>;
  /**
   * Check if document has unsynced changes
   */
  hasUnsyncedChanges: (binaryDoc: BinaryDocument) => Promise<boolean>;
  /**
   * Get sync state for a document
   */
  getSyncState: (documentId: string) => CharacterRomSyncState | null;
}

/**
 * Hook for managing character ROM synchronization
 */
export function useCharacterRomSync(options?: UseCharacterRomSyncOptions): UseCharacterRomSyncResult {
  // State
  const [characterRoms, setCharacterRoms] = useState<SerializedBinaryDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncStates, setSyncStates] = useState<Map<string, CharacterRomSyncState>>(new Map());

  // Create adapter (memoized to avoid re-creation)
  const [adapter, setAdapter] = useState<CharacterRomAdapter | null>(null);

  // Initialize adapter
  useEffect(() => {
    let mounted = true;

    const initAdapter = async () => {
      try {
        if (options?.storage) {
          // Use injected storage
          if (mounted) {
            setAdapter(new CharacterRomAdapter(options.storage));
          }
        } else {
          // Dynamic import to get the default storage
          const { characterStorage } = await import("@/tools/character-editor/lib/storage/storage");
          if (mounted) {
            setAdapter(
              new CharacterRomAdapter({
                getAll: () => characterStorage.getAll(),
                getById: (id) => characterStorage.getById(id),
                save: (set) => characterStorage.save(set),
              }),
            );
          }
        }
      } catch (e) {
        if (mounted) {
          setError(e instanceof Error ? e.message : "Failed to initialize character storage");
          setLoading(false);
        }
      }
    };

    initAdapter();

    return () => {
      mounted = false;
    };
  }, [options?.storage]);

  // Load character ROMs
  const loadCharacterRoms = useCallback(async () => {
    if (!adapter) return;

    try {
      setLoading(true);
      setError(null);

      const docs = await adapter.getAllAsSerializedBinaryDocuments();
      setCharacterRoms(docs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load character ROMs");
    } finally {
      setLoading(false);
    }
  }, [adapter]);

  // Load on adapter change
  useEffect(() => {
    if (adapter) {
      loadCharacterRoms();
    }
  }, [adapter, loadCharacterRoms]);

  // Refresh
  const refresh = useCallback(async () => {
    await loadCharacterRoms();
  }, [loadCharacterRoms]);

  // Load a specific character ROM for editing
  const loadCharacterRom = useCallback(
    async (characterSetId: string): Promise<BinaryDocument | null> => {
      if (!adapter) return null;

      try {
        return await adapter.getAsBinaryDocument(characterSetId);
      } catch (e) {
        console.error("Failed to load character ROM:", e);
        return null;
      }
    },
    [adapter],
  );

  // Check if linked
  const isLinked = useCallback((doc: BinaryDocument | SerializedBinaryDocument): boolean => {
    return isLinkedToCharacterSet(doc);
  }, []);

  // Get linked ID
  const getLinkedId = useCallback((doc: BinaryDocument | SerializedBinaryDocument): string | null => {
    return getLinkedCharacterSetId(doc);
  }, []);

  // Sync to character set
  const syncToCharacterSet = useCallback(
    async (binaryDoc: BinaryDocument): Promise<boolean> => {
      if (!adapter) return false;

      const documentId = binaryDoc.id;

      // Update sync state to syncing
      setSyncStates((prev) => {
        const newStates = new Map(prev);
        newStates.set(documentId, {
          ...prev.get(documentId),
          hasUnsyncedChanges: true,
          syncing: true,
          lastSyncedAt: prev.get(documentId)?.lastSyncedAt ?? null,
          syncError: null,
        });
        return newStates;
      });

      try {
        await adapter.syncToCharacterSet(binaryDoc);

        // Update sync state to success
        setSyncStates((prev) => {
          const newStates = new Map(prev);
          newStates.set(documentId, {
            hasUnsyncedChanges: false,
            syncing: false,
            lastSyncedAt: Date.now(),
            syncError: null,
          });
          return newStates;
        });

        // Refresh the list to show updated timestamp
        await refresh();

        return true;
      } catch (e) {
        // Update sync state to error
        setSyncStates((prev) => {
          const newStates = new Map(prev);
          newStates.set(documentId, {
            hasUnsyncedChanges: true,
            syncing: false,
            lastSyncedAt: prev.get(documentId)?.lastSyncedAt ?? null,
            syncError: e instanceof Error ? e.message : "Sync failed",
          });
          return newStates;
        });

        return false;
      }
    },
    [adapter, refresh],
  );

  // Check for unsynced changes
  const hasUnsyncedChanges = useCallback(
    async (binaryDoc: BinaryDocument): Promise<boolean> => {
      if (!adapter) return false;

      try {
        return await adapter.hasUnsyncedChanges(binaryDoc);
      } catch {
        return false;
      }
    },
    [adapter],
  );

  // Get sync state for a document
  const getSyncState = useCallback(
    (documentId: string): CharacterRomSyncState | null => {
      return syncStates.get(documentId) ?? null;
    },
    [syncStates],
  );

  // Memoize result
  return useMemo(
    () => ({
      characterRoms,
      loading,
      error,
      refresh,
      loadCharacterRom,
      isLinked,
      getLinkedId,
      syncToCharacterSet,
      hasUnsyncedChanges,
      getSyncState,
    }),
    [
      characterRoms,
      loading,
      error,
      refresh,
      loadCharacterRom,
      isLinked,
      getLinkedId,
      syncToCharacterSet,
      hasUnsyncedChanges,
      getSyncState,
    ],
  );
}

/**
 * Create a mock storage adapter for testing
 */
export function createMockCharacterStorage(
  initialSets: Array<{
    id: string;
    name: string;
    binaryData: string;
    config: {
      width: number;
      height: number;
      bitDirection: "msb" | "lsb";
      padding: "left" | "right";
      byteOrder?: "big" | "little";
    };
  }> = [],
): ICharacterStorageAdapter {
  // Import the type for proper typing
  type SerializedCharacterSet = Awaited<ReturnType<ICharacterStorageAdapter["getAll"]>>[number];

  const sets = new Map<string, SerializedCharacterSet>(
    initialSets.map((set) => [
      set.id,
      {
        metadata: {
          id: set.id,
          name: set.name,
          description: "",
          source: "test",
          createdAt: Date.now(),
          updatedAt: Date.now(),
          isBuiltIn: false,
          manufacturer: "",
          system: "",
          chip: "",
          locale: "",
          isPinned: false,
          notes: [],
          origin: "created" as const,
        },
        config: {
          ...set.config,
          byteOrder: set.config.byteOrder ?? "big",
        },
        binaryData: set.binaryData,
      },
    ]),
  );

  return {
    getAll: async () => Array.from(sets.values()),
    getById: async (id) => sets.get(id) ?? null,
    save: async (set) => {
      sets.set(set.metadata.id, set);
      return set.metadata.id;
    },
  };
}
