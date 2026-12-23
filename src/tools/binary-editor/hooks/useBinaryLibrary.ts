/**
 * Binary Library Management Hook
 *
 * Manages the IndexedDB-backed library of binary documents. Handles:
 * - CRUD operations (create, read, update, delete)
 * - Search and filtering (by name, file size, origin, tags)
 * - Sorting and pagination
 * - Pinned items management
 * - Character ROM integration (merged into unified library)
 *
 * Supports dependency injection for testing via storage parameter.
 *
 * @module hooks/binary-editor/useBinaryLibrary
 */
"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type {
  BinaryDocument,
  SerializedBinaryDocument,
  BinaryDocumentMetadata,
  DocumentOrigin,
} from "@/tools/binary-editor/lib/types";
import { indexedDBDocumentStorage } from "@/tools/binary-editor/lib/storage/storage";
import { indexedDBSnapshotStorage, type IBinarySnapshotStorage } from "@/tools/binary-editor/lib/storage/snapshots";
import { useLibrarySortPagination } from "@/core/library/hooks/useLibrarySortPagination";
import {
  BINARY_EDITOR_STORAGE_KEY_SORT_FIELD,
  BINARY_EDITOR_STORAGE_KEY_SORT_DIRECTION,
  BINARY_EDITOR_STORAGE_KEY_PAGE_SIZE,
} from "@/tools/binary-editor/lib/storage/keys";
import {
  type LibraryFilterState,
  type SortField,
  type SortDirection,
  type FileSizeRange,
  type IsPinnedFilterValue,
  type DateRangeFilter,
  type PageSize,
  type PaginatedResult,
  createEmptyFilterState,
  filterAndSortDocuments,
  paginateItems,
  countActiveDropdownFilters,
  getAvailableTags,
  getAvailableOrigins,
  getAvailableFileSizeRanges,
  getAvailableSources,
  getAvailableManufacturers,
  getAvailableSystems,
  getAvailableChips,
  getAvailableLocales,
  filterInvalidSystems,
  DEFAULT_PAGE_SIZE,
} from "@/tools/binary-editor/lib/library/filters";
import {
  type ICharacterStorageAdapter,
  CharacterRomAdapter,
  isCharacterRomDocument,
} from "@/tools/binary-editor/lib/integration/characterRomAdapter";
import { recoverCharacterRomShadows } from "@/tools/binary-editor/lib/integration/characterRomShadows";
import type { EditorDocumentStorage } from "@/tools/binary-editor/hooks/useBinaryEditor";
import { newId } from "@/core/lib/id";
import { errorMessage } from "@/core/lib/errors";

/**
 * Storage interface for dependency injection
 */
export interface IBinaryLibraryStorage {
  getAllSerializedDocuments(): Promise<SerializedBinaryDocument[]>;
  loadDocument(id: string): Promise<BinaryDocument | null>;
  saveDocument(doc: BinaryDocument): Promise<void>;
  deleteDocument(id: string): Promise<void>;
  toggleDocumentPinned(id: string): Promise<void>;
  updateDocumentMetadata(id: string, updates: Partial<BinaryDocumentMetadata>): Promise<void>;
  documentNameExists(name: string, excludeId?: string): Promise<boolean>;
  renameDocument(id: string, newName: string): Promise<void>;
  /** Where the documents are kept. A storage that does not say is taken to be the database. */
  backend?(): Promise<"indexeddb" | "localstorage">;
}

/**
 * Options for useBinaryLibrary hook
 */
export interface UseBinaryLibraryOptions {
  /**
   * Storage implementation to use.
   * Defaults to the real IndexedDB storage singleton.
   * Pass a mock implementation for testing.
   */
  storage?: IBinaryLibraryStorage;
  /**
   * Where a deleted document's snapshots are removed from.
   * Defaults to the browser's snapshot store.
   */
  snapshotStorage?: Pick<IBinarySnapshotStorage, "deleteAllForEntity">;
  /**
   * Character storage adapter for character ROM integration.
   * If provided, character ROMs will be merged into the library.
   * Pass null to disable character ROM integration.
   * Defaults to loading the real character storage on demand.
   */
  characterStorage?: ICharacterStorageAdapter | null;
  /**
   * Whether to include character ROMs in the library.
   * Defaults to true.
   */
  includeCharacterRoms?: boolean;
  /**
   * Initial page size
   */
  initialPageSize?: PageSize;
  /**
   * Initial sort field
   */
  initialSortField?: SortField;
  /**
   * Initial sort direction
   */
  initialSortDirection?: SortDirection;
  /**
   * Where sort and page-size choices persist (defaults to localStorage);
   * inject a stand-in for tests.
   */
  sortStorage?: Storage;
}

/**
 * Result of the useBinaryLibrary hook
 */
export interface UseBinaryLibraryResult {
  // Document data
  /** All serialized documents in the library */
  documents: SerializedBinaryDocument[];
  /** Filtered and sorted documents (before pagination) */
  filteredDocuments: SerializedBinaryDocument[];
  /** Paginated result for display */
  paginatedDocuments: PaginatedResult<SerializedBinaryDocument>;
  /** Loading state */
  loading: boolean;
  /** Whether the character ROMs have joined the list; they arrive after the binary documents */
  characterRomsLoaded: boolean;
  /** Error state */
  error: string | null;
  /** Where documents are kept, once the library has been read: localStorage in a browser without IndexedDB */
  storageBackend: "indexeddb" | "localstorage" | null;
  /** Total document count */
  totalCount: number;

  // Available filter options
  /** Available tags for filtering */
  availableTags: string[];
  /** Available origins for filtering */
  availableOrigins: DocumentOrigin[];
  /** Available file size ranges for filtering */
  availableFileSizeRanges: FileSizeRange[];
  /** Available sources for filtering */
  availableSources: string[];
  /** Available manufacturers for filtering */
  availableManufacturers: string[];
  /** Available systems for filtering (filtered by manufacturer) */
  availableSystems: string[];
  /** Available chips for filtering */
  availableChips: string[];
  /** Available locales for filtering */
  availableLocales: string[];

  // Filter state
  /** Current filter state */
  filters: LibraryFilterState;
  /** Number of active filters */
  activeFilterCount: number;
  /** Whether filters panel is collapsed */
  filtersCollapsed: boolean;

  // Filter setters
  /** Set search query */
  setSearchQuery: (query: string) => void;
  /** Set file size filters */
  setFileSizeFilters: (ranges: FileSizeRange[]) => void;
  /** Set origin filters */
  setOriginFilters: (origins: DocumentOrigin[]) => void;
  /** Set tag filters */
  setTagFilters: (tags: string[]) => void;
  /** Set isPinned filters */
  setIsPinnedFilters: (values: IsPinnedFilterValue[]) => void;
  /** Set source filters */
  setSourceFilters: (sources: string[]) => void;
  /** Set date range filters */
  setDateRangeFilters: (ranges: DateRangeFilter[]) => void;
  /** Set manufacturer filters */
  setManufacturerFilters: (manufacturers: string[]) => void;
  /** Set system filters */
  setSystemFilters: (systems: string[]) => void;
  /** Set chip filters */
  setChipFilters: (chips: string[]) => void;
  /** Set locale filters */
  setLocaleFilters: (locales: string[]) => void;
  /** Clear all filters */
  clearFilters: () => void;
  /** Toggle filters collapsed state */
  toggleFiltersCollapsed: () => void;
  /** Set filters collapsed state */
  setFiltersCollapsed: (collapsed: boolean) => void;

  // Sort state
  /** Current sort field */
  sortField: SortField;
  /** Current sort direction */
  sortDirection: SortDirection;
  /** Set sort field */
  setSortField: (field: SortField) => void;
  /** Set sort direction */
  setSortDirection: (direction: SortDirection) => void;

  // Pagination state
  /** Current page */
  currentPage: number;
  /** Current page size */
  pageSize: PageSize;
  /** Set current page */
  setCurrentPage: (page: number) => void;
  /** Set page size */
  setPageSize: (size: PageSize) => void;

  // Actions
  /** Refresh the library */
  refresh: () => Promise<void>;
  /** Get a document by ID (with full data) */
  getById: (id: string, options?: OpenOptions) => Promise<BinaryDocument | null>;
  /** Save a document */
  save: (doc: BinaryDocument) => Promise<void>;
  /**
   * Save as a new document with a new name and a fresh identity.
   *
   * Mints one id for both `doc.id` and `metadata.id`, and resets provenance:
   * the copy is `origin: "created"`, never built-in, and keeps no link back to
   * the character editor. Returns the new id — the id to navigate to.
   */
  saveAs: (doc: BinaryDocument, newName: string, options?: { description?: string }) => Promise<string>;
  /** Rename a document */
  rename: (id: string, newName: string) => Promise<void>;
  /** Update document metadata */
  updateMetadata: (id: string, metadata: Partial<BinaryDocumentMetadata>) => Promise<void>;
  /** Delete a document */
  deleteDocument: (id: string) => Promise<void>;
  /** Delete multiple documents */
  deleteMultiple: (ids: string[]) => Promise<void>;
  /** Toggle pinned status */
  togglePinned: (id: string) => Promise<void>;
  /** Check if name exists */
  nameExists: (name: string, excludeId?: string) => Promise<boolean>;

  // Character ROM integration
  /** Whether character ROMs are included in the library */
  includesCharacterRoms: boolean;
  /** Check if a document is a character ROM */
  isCharacterRom: (doc: SerializedBinaryDocument) => boolean;
  /** Get the original character set ID for a character ROM document */
  getCharacterSetId: (doc: SerializedBinaryDocument) => string | null;
  /** Load a character ROM as a full binary document for editing */
  loadCharacterRom: (characterSetId: string, options?: OpenOptions) => Promise<BinaryDocument | null>;
  /**
   * Where the editor writes the open document. A character ROM goes into its
   * character set and anything else into the binary store. Give this to
   * `useBinaryEditor`, so save, auto-save and the save on leaving all go the
   * same way.
   */
  documentStorage: EditorDocumentStorage;
}

/**
 * How a document is asked for.
 *
 * Null means "not there", and by default a store that could not be read
 * answers null as well: the actions and agent tools built on these calls treat
 * both as nothing to act on. A page that opens a document asks with `rethrow`,
 * so it can say that the document exists and could not be read, which "not
 * found" never told anyone.
 */
export interface OpenOptions {
  rethrow?: boolean;
}

/**
 * Default storage implementation using IndexedDB
 */
const defaultStorage: IBinaryLibraryStorage = {
  getAllSerializedDocuments: indexedDBDocumentStorage.getAllSerializedDocuments,
  loadDocument: indexedDBDocumentStorage.loadDocument,
  saveDocument: indexedDBDocumentStorage.saveDocument,
  deleteDocument: indexedDBDocumentStorage.deleteDocument,
  toggleDocumentPinned: indexedDBDocumentStorage.toggleDocumentPinned,
  updateDocumentMetadata: indexedDBDocumentStorage.updateDocumentMetadata,
  documentNameExists: indexedDBDocumentStorage.documentNameExists,
  renameDocument: indexedDBDocumentStorage.renameDocument,
  backend: indexedDBDocumentStorage.backend,
};

/**
 * The default character-ROM adapter, resolved once per page load.
 *
 * The one dependency the binary editor genuinely has on the character editor:
 * converting a ROM to a character set has to write to the character editor's
 * store. Callers can inject `options.characterStorage` (and the tests do);
 * this is only the default.
 *
 * Loaded lazily on purpose - a visitor who only opens the binary editor should
 * not pay for the character editor's storage module. Promoting
 * `CharacterStorage` into core would remove the boundary crossing entirely; it
 * is 891 lines with its own fallback chain and built-in seeding, so it is
 * tracked in docs/follow-ups.md rather than done here.
 *
 * Memoised at module scope rather than per hook instance so that every
 * instance - StrictMode's second mount included - awaits the same import,
 * nothing can observe a half-initialised adapter, and an effect cleanup has
 * nothing to cancel. A failed import resolves to null and clears the memo, so
 * the next call can try again.
 */
let defaultAdapterPromise: Promise<CharacterRomAdapter | null> | null = null;

function loadDefaultAdapter(): Promise<CharacterRomAdapter | null> {
  // eslint-disable-next-line no-restricted-syntax -- documented cross-tool exception, see above
  return import("@/tools/character-editor/lib/storage/storage")
    .then(
      ({ characterStorage }) =>
        new CharacterRomAdapter({
          getAll: () => characterStorage.getAll(),
          getById: (id) => characterStorage.getById(id),
          save: (set) => characterStorage.save(set),
        }),
    )
    .catch((e: unknown) => {
      console.error("Failed to initialize character storage:", e);
      defaultAdapterPromise = null;
      return null;
    });
}

function getDefaultAdapter(): Promise<CharacterRomAdapter | null> {
  defaultAdapterPromise ??= loadDefaultAdapter();
  return defaultAdapterPromise;
}

/**
 * The adapter a hook instance should use, or null when character ROMs are
 * explicitly disabled. Never rejects, and never waits when there is nothing
 * to wait for.
 */
function resolveAdapter(characterStorage: ICharacterStorageAdapter | null | undefined): Promise<CharacterRomAdapter | null> {
  if (characterStorage === null) return Promise.resolve(null);
  if (characterStorage) return Promise.resolve(new CharacterRomAdapter(characterStorage));
  return getDefaultAdapter();
}

/**
 * Hook for managing the binary document library
 *
 * Handles CRUD operations, filtering, sorting, and pagination.
 * Supports merging character ROMs into the unified library.
 *
 * @param options - Optional configuration including storage dependency injection
 */
export function useBinaryLibrary(options?: UseBinaryLibraryOptions): UseBinaryLibraryResult {
  // Use injected storage or default
  const storage = useMemo(() => options?.storage ?? defaultStorage, [options?.storage]);

  // Whether to include character ROMs
  const includeCharacterRoms = options?.includeCharacterRoms !== false;

  // Document state (binary documents only)
  const [binaryDocuments, setBinaryDocuments] = useState<SerializedBinaryDocument[]>([]);
  // Character ROM documents state
  const [characterRomDocuments, setCharacterRomDocuments] = useState<SerializedBinaryDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [storageBackend, setStorageBackend] = useState<"indexeddb" | "localstorage" | null>(null);

  // Character ROM adapter state, for the document list. `loadCharacterRom`
  // does not read it: it resolves the adapter itself, so it can be called
  // before this lands.
  const [characterAdapter, setCharacterAdapter] = useState<CharacterRomAdapter | null>(null);
  const [characterRomsLoaded, setCharacterRomsLoaded] = useState(!includeCharacterRoms);

  // Initialize character adapter
  useEffect(() => {
    if (!includeCharacterRoms) return;

    let mounted = true;
    resolveAdapter(options?.characterStorage).then((adapter) => {
      if (mounted && adapter) {
        setCharacterAdapter(adapter);
      } else if (mounted) {
        setCharacterRomsLoaded(true);
      }
    });

    return () => {
      mounted = false;
    };
  }, [includeCharacterRoms, options?.characterStorage]);

  // Read by `loadCharacterRom`, which keeps one identity for the life of the
  // hook: the edit page's document-load effect depends on it, and a new
  // identity re-ran that effect and reloaded the document under the user.
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });

  // Combined documents (binary + character ROMs)
  const documents = useMemo(() => {
    if (!includeCharacterRoms) return binaryDocuments;
    return [...binaryDocuments, ...characterRomDocuments];
  }, [binaryDocuments, characterRomDocuments, includeCharacterRoms]);

  // Filter state
  const [filters, setFilters] = useState<LibraryFilterState>(createEmptyFilterState);
  const [filtersCollapsed, setFiltersCollapsed] = useState(true);

  // Sort and pagination state, persisted across visits like the character
  // editor's library (it used to reset to the defaults on every page load)
  const {
    sortField,
    sortDirection,
    setSortField,
    setSortDirection,
    currentPage,
    pageSize,
    setCurrentPage,
    setPageSize,
    resetToFirstPage,
  } = useLibrarySortPagination<SortField>({
    defaultSortField: options?.initialSortField ?? "fileName",
    defaultSortDirection: options?.initialSortDirection ?? "asc",
    defaultPageSize: options?.initialPageSize ?? DEFAULT_PAGE_SIZE,
    storageKeys: {
      sortField: BINARY_EDITOR_STORAGE_KEY_SORT_FIELD,
      sortDirection: BINARY_EDITOR_STORAGE_KEY_SORT_DIRECTION,
      pageSize: BINARY_EDITOR_STORAGE_KEY_PAGE_SIZE,
    },
    storage: options?.sortStorage,
  });

  // Computed available filter options
  const availableTags = useMemo(() => getAvailableTags(documents), [documents]);
  const availableOrigins = useMemo(() => getAvailableOrigins(documents), [documents]);
  const availableFileSizeRanges = useMemo(() => getAvailableFileSizeRanges(documents), [documents]);
  const availableSources = useMemo(() => getAvailableSources(documents), [documents]);
  const availableManufacturers = useMemo(() => getAvailableManufacturers(documents), [documents]);
  const availableSystems = useMemo(
    () => getAvailableSystems(documents, filters.manufacturerFilters),
    [documents, filters.manufacturerFilters],
  );
  const availableChips = useMemo(() => getAvailableChips(documents), [documents]);
  const availableLocales = useMemo(() => getAvailableLocales(documents), [documents]);

  // Active filter count
  const activeFilterCount = useMemo(() => countActiveDropdownFilters(filters), [filters]);

  // Filtered and sorted documents
  const filteredDocuments = useMemo(
    () => filterAndSortDocuments(documents, filters, sortField, sortDirection),
    [documents, filters, sortField, sortDirection],
  );

  // Paginated documents
  const paginatedDocuments = useMemo(
    () => paginateItems(filteredDocuments, currentPage, pageSize),
    [filteredDocuments, currentPage, pageSize],
  );

  // Reset page when filters or sort change (a page-size change resets it itself)
  useEffect(() => {
    resetToFirstPage();
  }, [filters, sortField, sortDirection, resetToFirstPage]);

  // Load binary documents
  const loadBinaryDocuments = useCallback(async () => {
    try {
      const docs = await storage.getAllSerializedDocuments();
      setBinaryDocuments(docs);
      setStorageBackend((await storage.backend?.()) ?? "indexeddb");
    } catch (e) {
      throw new Error(errorMessage(e, "Failed to load binary documents"));
    }
  }, [storage]);

  // Load character ROM documents
  const loadCharacterRomDocuments = useCallback(async () => {
    if (!characterAdapter) return;

    try {
      const docs = await characterAdapter.getAllAsSerializedBinaryDocuments();
      setCharacterRomDocuments(docs);
    } catch (e) {
      console.error("Failed to load character ROMs:", e);
      // Don't fail, just skip character ROMs
    }
  }, [characterAdapter]);

  // Load library (both binary and character ROMs)
  const loadLibrary = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Records from when a character ROM was saved under `char-<id>`. Without
      // this each of them is listed beside its set under the same id, and
      // opens the set: the edits in it cannot be reached.
      if (includeCharacterRoms && characterAdapter) {
        await recoverCharacterRomShadows(storage, characterAdapter);
      }

      await loadBinaryDocuments();

      if (includeCharacterRoms && characterAdapter) {
        await loadCharacterRomDocuments();
        setCharacterRomsLoaded(true);
      }
    } catch (e) {
      setError(errorMessage(e, "Failed to load library"));
    } finally {
      setLoading(false);
    }
  }, [loadBinaryDocuments, loadCharacterRomDocuments, includeCharacterRoms, characterAdapter, storage]);

  // Initial load
  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  // Refresh library
  const refresh = useCallback(async () => {
    await loadLibrary();
  }, [loadLibrary]);

  // Get document by ID
  const getById = useCallback(
    async (id: string, options?: OpenOptions): Promise<BinaryDocument | null> => {
      try {
        return await storage.loadDocument(id);
      } catch (e) {
        if (options?.rethrow) throw e;
        console.error(`[binary-editor] document "${id}" could not be read:`, e);
        return null;
      }
    },
    [storage],
  );

  // Save document
  const save = useCallback(
    async (doc: BinaryDocument): Promise<void> => {
      try {
        await storage.saveDocument(doc);
        await refresh();
      } catch (e) {
        throw new Error(errorMessage(e, "Failed to save document"));
      }
    },
    [storage, refresh],
  );

  // Save as new document
  const saveAs = useCallback(
    async (doc: BinaryDocument, newName: string, options?: { description?: string }): Promise<string> => {
      try {
        const copyId = newId();
        const now = Date.now();

        const newDoc: BinaryDocument = {
          ...doc,
          id: copyId,
          name: newName,
          metadata: {
            ...doc.metadata,
            id: copyId,
            name: newName,
            // `||` on purpose: an empty description from the Save As modal
            // keeps the source's text (pre-existing call-site behaviour).
            description: options?.description || doc.metadata.description,
            origin: "created",
            linkedCharacterSetId: undefined,
            characterEditorId: undefined,
            isBuiltIn: false,
            createdAt: now,
            updatedAt: now,
          },
        };

        await storage.saveDocument(newDoc);
        await refresh();
        return copyId;
      } catch (e) {
        throw new Error(errorMessage(e, "Failed to save document"));
      }
    },
    [storage, refresh],
  );

  // Rename document
  const rename = useCallback(
    async (id: string, newName: string): Promise<void> => {
      try {
        await storage.renameDocument(id, newName);
        await refresh();
      } catch (e) {
        throw new Error(errorMessage(e, "Failed to rename document"));
      }
    },
    [storage, refresh],
  );

  // Update metadata
  const updateMetadata = useCallback(
    async (id: string, metadata: Partial<BinaryDocumentMetadata>): Promise<void> => {
      try {
        await storage.updateDocumentMetadata(id, metadata);
        await refresh();
      } catch (e) {
        throw new Error(errorMessage(e, "Failed to update metadata"));
      }
    },
    [storage, refresh],
  );

  // A document's snapshots go with it. They are kept apart, by the document's id, and
  // left behind nothing lists them or can open them again. The document is what was
  // asked for, so a snapshot that will not go is logged and the deletion stands.
  const deleteWithSnapshots = useCallback(
    async (id: string): Promise<void> => {
      await storage.deleteDocument(id);
      const snapshots = optionsRef.current?.snapshotStorage ?? indexedDBSnapshotStorage;
      await snapshots.deleteAllForEntity(id).catch((error: unknown) => {
        console.warn(`[binary-editor] the snapshots of deleted document "${id}" could not be removed:`, error);
      });
    },
    [storage],
  );

  // Delete document
  const deleteDocument = useCallback(
    async (id: string): Promise<void> => {
      try {
        await deleteWithSnapshots(id);
        await refresh();
      } catch (e) {
        throw new Error(errorMessage(e, "Failed to delete document"));
      }
    },
    [deleteWithSnapshots, refresh],
  );

  // Delete multiple documents
  const deleteMultiple = useCallback(
    async (ids: string[]): Promise<void> => {
      try {
        for (const id of ids) {
          await deleteWithSnapshots(id);
        }
        await refresh();
      } catch (e) {
        throw new Error(errorMessage(e, "Failed to delete documents"));
      }
    },
    [deleteWithSnapshots, refresh],
  );

  // Toggle pinned
  const togglePinned = useCallback(
    async (id: string): Promise<void> => {
      try {
        await storage.toggleDocumentPinned(id);
        await refresh();
      } catch (e) {
        throw new Error(errorMessage(e, "Failed to toggle pinned state"));
      }
    },
    [storage, refresh],
  );

  // Check name exists
  const nameExists = useCallback(
    async (name: string, excludeId?: string): Promise<boolean> => {
      return storage.documentNameExists(name, excludeId);
    },
    [storage],
  );

  // Character ROM helper functions
  const isCharacterRom = useCallback((doc: SerializedBinaryDocument): boolean => isCharacterRomDocument(doc), []);

  const getCharacterSetId = useCallback(
    (doc: SerializedBinaryDocument): string | null => {
      if (!isCharacterRom(doc)) return null;
      return doc.metadata.linkedCharacterSetId || doc.metadata.characterEditorId || null;
    },
    [isCharacterRom],
  );

  const loadCharacterRom = useCallback(async (characterSetId: string, openOptions?: OpenOptions): Promise<BinaryDocument | null> => {
    const current = optionsRef.current;
    if (current?.includeCharacterRoms === false) return null;

    // Waits for the lazy import when called before the adapter has landed,
    // rather than answering "not found" for a ROM that merely is not ready.
    const adapter = await resolveAdapter(current?.characterStorage);
    if (!adapter) return null;

    try {
      return await adapter.getAsBinaryDocument(characterSetId);
    } catch (e) {
      if (openOptions?.rethrow) throw e;
      console.error(`[binary-editor] character ROM "${characterSetId}" could not be read:`, e);
      return null;
    }
  }, []);

  // A character ROM is opened from its set and has to be written back to it.
  // It was written to the binary store under `char-<id>`, which nothing reads:
  // the edit was "saved" and gone from both editors on the next visit.
  const documentStorage = useMemo<EditorDocumentStorage>(
    () => ({
      saveDocument: async (doc) => {
        if (!isCharacterRomDocument(doc)) return storage.saveDocument(doc);
        const adapter = await resolveAdapter(optionsRef.current?.characterStorage);
        if (!adapter) {
          throw new Error("Character sets are not available, so this ROM cannot be saved. Use Save As to keep your edits as a new document.");
        }
        await adapter.syncToCharacterSet(doc);
      },
    }),
    [storage],
  );

  // Filter setters
  const setSearchQuery = useCallback((query: string) => {
    setFilters((prev) => ({ ...prev, searchQuery: query }));
  }, []);

  const setFileSizeFilters = useCallback((ranges: FileSizeRange[]) => {
    setFilters((prev) => ({ ...prev, fileSizeFilters: ranges }));
  }, []);

  const setOriginFilters = useCallback((origins: DocumentOrigin[]) => {
    setFilters((prev) => ({ ...prev, originFilters: origins }));
  }, []);

  const setTagFilters = useCallback((tags: string[]) => {
    setFilters((prev) => ({ ...prev, tagFilters: tags }));
  }, []);

  const setIsPinnedFilters = useCallback((values: IsPinnedFilterValue[]) => {
    setFilters((prev) => ({ ...prev, isPinnedFilters: values }));
  }, []);

  const setSourceFilters = useCallback((sources: string[]) => {
    setFilters((prev) => ({ ...prev, sourceFilters: sources }));
  }, []);

  const setDateRangeFilters = useCallback((ranges: DateRangeFilter[]) => {
    setFilters((prev) => ({ ...prev, dateRangeFilters: ranges }));
  }, []);

  const setManufacturerFilters = useCallback(
    (manufacturers: string[]) => {
      setFilters((prev) => {
        // Clear system filters that are no longer valid for the selected manufacturers
        const newSystemFilters =
          manufacturers.length > 0
            ? filterInvalidSystems(prev.systemFilters, documents, manufacturers)
            : prev.systemFilters;
        return {
          ...prev,
          manufacturerFilters: manufacturers,
          systemFilters: newSystemFilters,
        };
      });
    },
    [documents],
  );

  const setSystemFilters = useCallback((systems: string[]) => {
    setFilters((prev) => ({ ...prev, systemFilters: systems }));
  }, []);

  const setChipFilters = useCallback((chips: string[]) => {
    setFilters((prev) => ({ ...prev, chipFilters: chips }));
  }, []);

  const setLocaleFilters = useCallback((locales: string[]) => {
    setFilters((prev) => ({ ...prev, localeFilters: locales }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(createEmptyFilterState());
  }, []);

  const toggleFiltersCollapsed = useCallback(() => {
    setFiltersCollapsed((prev) => !prev);
  }, []);

  return {
    // Document data
    documents,
    filteredDocuments,
    paginatedDocuments,
    loading,
    characterRomsLoaded,
    error,
    storageBackend,
    totalCount: documents.length,

    // Available filter options
    availableTags,
    availableOrigins,
    availableFileSizeRanges,
    availableSources,
    availableManufacturers,
    availableSystems,
    availableChips,
    availableLocales,

    // Filter state
    filters,
    activeFilterCount,
    filtersCollapsed,

    // Filter setters
    setSearchQuery,
    setFileSizeFilters,
    setOriginFilters,
    setTagFilters,
    setIsPinnedFilters,
    setSourceFilters,
    setDateRangeFilters,
    setManufacturerFilters,
    setSystemFilters,
    setChipFilters,
    setLocaleFilters,
    clearFilters,
    toggleFiltersCollapsed,
    setFiltersCollapsed,

    // Sort state
    sortField,
    sortDirection,
    setSortField,
    setSortDirection,

    // Pagination state
    currentPage,
    pageSize,
    setCurrentPage,
    setPageSize,

    // Actions
    refresh,
    getById,
    save,
    saveAs,
    rename,
    updateMetadata,
    deleteDocument,
    deleteMultiple,
    togglePinned,
    nameExists,

    // Character ROM integration
    includesCharacterRoms: includeCharacterRoms,
    isCharacterRom,
    getCharacterSetId,
    loadCharacterRom,
    documentStorage,
  };
}
