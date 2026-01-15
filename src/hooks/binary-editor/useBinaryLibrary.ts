/**
 * Binary Library Management Hook
 *
 * Manages the IndexedDB-backed library of binary documents. Handles:
 * - CRUD operations (create, read, update, delete)
 * - Search and filtering (by name, file size, origin, tags)
 * - Sorting and pagination
 * - Pinned items management
 *
 * Supports dependency injection for testing via storage parameter.
 *
 * @module hooks/binary-editor/useBinaryLibrary
 */
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import type {
  BinaryDocument,
  SerializedBinaryDocument,
  BinaryDocumentMetadata,
  DocumentOrigin,
} from "@/lib/binary-editor/types";
import { indexedDBDocumentStorage } from "@/lib/binary-editor/storage/storage";
import {
  type LibraryFilterState,
  type SortField,
  type SortDirection,
  type FileSizeRange,
  type IsPinnedFilterValue,
  type PageSize,
  type PaginatedResult,
  createEmptyFilterState,
  filterAndSortDocuments,
  paginateItems,
  countActiveDropdownFilters,
  getAvailableTags,
  getAvailableOrigins,
  getAvailableFileSizeRanges,
  DEFAULT_PAGE_SIZE,
} from "@/lib/binary-editor/library/filters";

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
  /** Error state */
  error: string | null;
  /** Total document count */
  totalCount: number;

  // Available filter options
  /** Available tags for filtering */
  availableTags: string[];
  /** Available origins for filtering */
  availableOrigins: DocumentOrigin[];
  /** Available file size ranges for filtering */
  availableFileSizeRanges: FileSizeRange[];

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
  getById: (id: string) => Promise<BinaryDocument | null>;
  /** Save a document */
  save: (doc: BinaryDocument) => Promise<void>;
  /** Save as a new document with new name */
  saveAs: (doc: BinaryDocument, newName: string) => Promise<string>;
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
};

/**
 * Hook for managing the binary document library
 *
 * Handles CRUD operations, filtering, sorting, and pagination.
 *
 * @param options - Optional configuration including storage dependency injection
 */
export function useBinaryLibrary(options?: UseBinaryLibraryOptions): UseBinaryLibraryResult {
  // Use injected storage or default
  const storage = useMemo(
    () => options?.storage ?? defaultStorage,
    [options?.storage]
  );

  // Document state
  const [documents, setDocuments] = useState<SerializedBinaryDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [filters, setFilters] = useState<LibraryFilterState>(createEmptyFilterState);
  const [filtersCollapsed, setFiltersCollapsed] = useState(true);

  // Sort state
  const [sortField, setSortField] = useState<SortField>(
    options?.initialSortField ?? "updatedAt"
  );
  const [sortDirection, setSortDirection] = useState<SortDirection>(
    options?.initialSortDirection ?? "desc"
  );

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(
    options?.initialPageSize ?? DEFAULT_PAGE_SIZE
  );

  // Computed available filter options
  const availableTags = useMemo(() => getAvailableTags(documents), [documents]);
  const availableOrigins = useMemo(() => getAvailableOrigins(documents), [documents]);
  const availableFileSizeRanges = useMemo(
    () => getAvailableFileSizeRanges(documents),
    [documents]
  );

  // Active filter count
  const activeFilterCount = useMemo(
    () => countActiveDropdownFilters(filters),
    [filters]
  );

  // Filtered and sorted documents
  const filteredDocuments = useMemo(
    () => filterAndSortDocuments(documents, filters, sortField, sortDirection),
    [documents, filters, sortField, sortDirection]
  );

  // Paginated documents
  const paginatedDocuments = useMemo(
    () => paginateItems(filteredDocuments, currentPage, pageSize),
    [filteredDocuments, currentPage, pageSize]
  );

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filters, sortField, sortDirection, pageSize]);

  // Load library
  const loadLibrary = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const docs = await storage.getAllSerializedDocuments();
      setDocuments(docs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load library");
    } finally {
      setLoading(false);
    }
  }, [storage]);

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
    async (id: string): Promise<BinaryDocument | null> => {
      try {
        return await storage.loadDocument(id);
      } catch (e) {
        console.error("Failed to load document:", e);
        return null;
      }
    },
    [storage]
  );

  // Save document
  const save = useCallback(
    async (doc: BinaryDocument): Promise<void> => {
      try {
        await storage.saveDocument(doc);
        await refresh();
      } catch (e) {
        throw new Error(e instanceof Error ? e.message : "Failed to save document");
      }
    },
    [storage, refresh]
  );

  // Save as new document
  const saveAs = useCallback(
    async (doc: BinaryDocument, newName: string): Promise<string> => {
      try {
        const newId = crypto.randomUUID();
        const now = Date.now();

        const newDoc: BinaryDocument = {
          ...doc,
          id: newId,
          name: newName,
          metadata: {
            ...doc.metadata,
            id: newId,
            name: newName,
            createdAt: now,
            updatedAt: now,
          },
        };

        await storage.saveDocument(newDoc);
        await refresh();
        return newId;
      } catch (e) {
        throw new Error(e instanceof Error ? e.message : "Failed to save document");
      }
    },
    [storage, refresh]
  );

  // Rename document
  const rename = useCallback(
    async (id: string, newName: string): Promise<void> => {
      try {
        await storage.renameDocument(id, newName);
        await refresh();
      } catch (e) {
        throw new Error(e instanceof Error ? e.message : "Failed to rename document");
      }
    },
    [storage, refresh]
  );

  // Update metadata
  const updateMetadata = useCallback(
    async (id: string, metadata: Partial<BinaryDocumentMetadata>): Promise<void> => {
      try {
        await storage.updateDocumentMetadata(id, metadata);
        await refresh();
      } catch (e) {
        throw new Error(e instanceof Error ? e.message : "Failed to update metadata");
      }
    },
    [storage, refresh]
  );

  // Delete document
  const deleteDocument = useCallback(
    async (id: string): Promise<void> => {
      try {
        await storage.deleteDocument(id);
        await refresh();
      } catch (e) {
        throw new Error(e instanceof Error ? e.message : "Failed to delete document");
      }
    },
    [storage, refresh]
  );

  // Delete multiple documents
  const deleteMultiple = useCallback(
    async (ids: string[]): Promise<void> => {
      try {
        for (const id of ids) {
          await storage.deleteDocument(id);
        }
        await refresh();
      } catch (e) {
        throw new Error(e instanceof Error ? e.message : "Failed to delete documents");
      }
    },
    [storage, refresh]
  );

  // Toggle pinned
  const togglePinned = useCallback(
    async (id: string): Promise<void> => {
      try {
        await storage.toggleDocumentPinned(id);
        await refresh();
      } catch (e) {
        throw new Error(e instanceof Error ? e.message : "Failed to toggle pinned state");
      }
    },
    [storage, refresh]
  );

  // Check name exists
  const nameExists = useCallback(
    async (name: string, excludeId?: string): Promise<boolean> => {
      return storage.documentNameExists(name, excludeId);
    },
    [storage]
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
    error,
    totalCount: documents.length,

    // Available filter options
    availableTags,
    availableOrigins,
    availableFileSizeRanges,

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
  };
}
