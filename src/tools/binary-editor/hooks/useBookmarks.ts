/**
 * Bookmark Management Hook
 *
 * Provides bookmark functionality for the binary editor:
 * - Create, update, and delete bookmarks
 * - Navigate to bookmarks
 * - Sort and filter bookmarks
 *
 * @module hooks/binary-editor/useBookmarks
 */
"use client";

import { useState, useCallback, useMemo } from "react";
import type { Bookmark } from "@/tools/binary-editor/lib/types";
import { createBookmark } from "@/tools/binary-editor/lib/types";

/**
 * Available bookmark colors
 */
export const BOOKMARK_COLORS = [
  { name: "Pink", value: "#ff2a6d" },
  { name: "Cyan", value: "#00f5ff" },
  { name: "Violet", value: "#9d4edd" },
  { name: "Amber", value: "#ffb800" },
  { name: "Green", value: "#00ff88" },
  { name: "Blue", value: "#0088ff" },
] as const;

/**
 * Sort options for bookmarks
 */
export type BookmarkSortBy = "offset" | "name" | "created";

/**
 * Options for useBookmarks hook
 */
export interface UseBookmarksOptions {
  /** Initial bookmarks */
  initialBookmarks?: Bookmark[];
  /** Maximum number of bookmarks allowed */
  maxBookmarks?: number;
  /** Called when bookmarks change */
  onChange?: (bookmarks: Bookmark[]) => void;
}

/**
 * Result from useBookmarks hook
 */
export interface UseBookmarksResult {
  /** All bookmarks */
  bookmarks: Bookmark[];
  /** Sorted bookmarks (based on current sort) */
  sortedBookmarks: Bookmark[];
  /** Current sort option */
  sortBy: BookmarkSortBy;
  /** Set sort option */
  setSortBy: (sort: BookmarkSortBy) => void;
  /** Add a new bookmark */
  addBookmark: (offset: number, name: string, color?: string, note?: string) => Bookmark | null;
  /** Update an existing bookmark */
  updateBookmark: (id: string, updates: Partial<Omit<Bookmark, "id" | "createdAt">>) => void;
  /** Remove a bookmark */
  removeBookmark: (id: string) => void;
  /** Remove several bookmarks at once */
  removeBookmarks: (ids: readonly string[]) => void;
  /** Clear all bookmarks */
  clearBookmarks: () => void;
  /** Get bookmark at offset (if exists) */
  getBookmarkAtOffset: (offset: number) => Bookmark | undefined;
  /** Get bookmark by ID */
  getBookmarkById: (id: string) => Bookmark | undefined;
  /** Check if offset has a bookmark */
  hasBookmarkAt: (offset: number) => boolean;
  /** Toggle bookmark at offset (add/remove) */
  toggleBookmark: (offset: number, defaultName?: string) => Bookmark | null;
  /** Get next bookmark after offset */
  getNextBookmark: (offset: number) => Bookmark | undefined;
  /** Get previous bookmark before offset */
  getPrevBookmark: (offset: number) => Bookmark | undefined;
  /** Import bookmarks (merge with existing) */
  importBookmarks: (bookmarks: Bookmark[], replace?: boolean) => void;
  /** Export bookmarks */
  exportBookmarks: () => Bookmark[];
  /** Count of bookmarks */
  count: number;
  /** Whether max bookmarks reached */
  isMaxReached: boolean;
}

/**
 * Hook for managing bookmarks in the binary editor
 */
export function useBookmarks({
  initialBookmarks = [],
  maxBookmarks = 100,
  onChange,
}: UseBookmarksOptions = {}): UseBookmarksResult {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(initialBookmarks);
  const [sortBy, setSortBy] = useState<BookmarkSortBy>("offset");

  // Update bookmarks with change notification
  const updateBookmarks = useCallback(
    (newBookmarks: Bookmark[]) => {
      setBookmarks(newBookmarks);
      onChange?.(newBookmarks);
    },
    [onChange],
  );

  // Sorted bookmarks based on current sort option
  const sortedBookmarks = useMemo(() => {
    const sorted = [...bookmarks];
    switch (sortBy) {
      case "offset":
        sorted.sort((a, b) => a.offset - b.offset);
        break;
      case "name":
        sorted.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "created":
        sorted.sort((a, b) => b.createdAt - a.createdAt);
        break;
    }
    return sorted;
  }, [bookmarks, sortBy]);

  // Add a new bookmark
  const addBookmark = useCallback(
    (offset: number, name: string, color?: string, note?: string): Bookmark | null => {
      if (bookmarks.length >= maxBookmarks) {
        return null;
      }

      const bookmark = createBookmark(offset, name, color || BOOKMARK_COLORS[0].value);
      if (note) {
        bookmark.note = note;
      }

      const newBookmarks = [...bookmarks, bookmark];
      updateBookmarks(newBookmarks);
      return bookmark;
    },
    [bookmarks, maxBookmarks, updateBookmarks],
  );

  // Update an existing bookmark
  const updateBookmark = useCallback(
    (id: string, updates: Partial<Omit<Bookmark, "id" | "createdAt">>) => {
      const newBookmarks = bookmarks.map((b) => (b.id === id ? { ...b, ...updates } : b));
      updateBookmarks(newBookmarks);
    },
    [bookmarks, updateBookmarks],
  );

  // Remove bookmarks, all in one change. Removing them one after another in the same
  // pass each started from the list as it was, so only the last removal stood.
  const removeBookmarks = useCallback(
    (ids: readonly string[]) => {
      updateBookmarks(bookmarks.filter((b) => !ids.includes(b.id)));
    },
    [bookmarks, updateBookmarks],
  );

  // Remove a bookmark
  const removeBookmark = useCallback((id: string) => removeBookmarks([id]), [removeBookmarks]);

  // Clear all bookmarks
  const clearBookmarks = useCallback(() => {
    updateBookmarks([]);
  }, [updateBookmarks]);

  // Get bookmark at offset
  const getBookmarkAtOffset = useCallback(
    (offset: number): Bookmark | undefined => {
      return bookmarks.find((b) => b.offset === offset);
    },
    [bookmarks],
  );

  // Get bookmark by ID
  const getBookmarkById = useCallback(
    (id: string): Bookmark | undefined => {
      return bookmarks.find((b) => b.id === id);
    },
    [bookmarks],
  );

  // Check if offset has a bookmark
  const hasBookmarkAt = useCallback(
    (offset: number): boolean => {
      return bookmarks.some((b) => b.offset === offset);
    },
    [bookmarks],
  );

  // Toggle bookmark at offset
  const toggleBookmark = useCallback(
    (offset: number, defaultName?: string): Bookmark | null => {
      const existing = getBookmarkAtOffset(offset);
      if (existing) {
        removeBookmark(existing.id);
        return null;
      }
      const name = defaultName || `Bookmark at 0x${offset.toString(16).toUpperCase()}`;
      return addBookmark(offset, name);
    },
    [getBookmarkAtOffset, removeBookmark, addBookmark],
  );

  // Get next bookmark after offset
  const getNextBookmark = useCallback(
    (offset: number): Bookmark | undefined => {
      const sorted = [...bookmarks].sort((a, b) => a.offset - b.offset);
      return sorted.find((b) => b.offset > offset);
    },
    [bookmarks],
  );

  // Get previous bookmark before offset
  const getPrevBookmark = useCallback(
    (offset: number): Bookmark | undefined => {
      const sorted = [...bookmarks].sort((a, b) => b.offset - a.offset);
      return sorted.find((b) => b.offset < offset);
    },
    [bookmarks],
  );

  // Import bookmarks
  const importBookmarks = useCallback(
    (newBookmarks: Bookmark[], replace = false) => {
      if (replace) {
        updateBookmarks(newBookmarks.slice(0, maxBookmarks));
      } else {
        // Merge, avoiding duplicates at same offset
        const existingOffsets = new Set(bookmarks.map((b) => b.offset));
        const toAdd = newBookmarks.filter((b) => !existingOffsets.has(b.offset));
        const merged = [...bookmarks, ...toAdd].slice(0, maxBookmarks);
        updateBookmarks(merged);
      }
    },
    [bookmarks, maxBookmarks, updateBookmarks],
  );

  // Export bookmarks
  const exportBookmarks = useCallback(() => {
    return [...bookmarks];
  }, [bookmarks]);

  return {
    bookmarks,
    sortedBookmarks,
    sortBy,
    setSortBy,
    addBookmark,
    updateBookmark,
    removeBookmark,
    removeBookmarks,
    clearBookmarks,
    getBookmarkAtOffset,
    getBookmarkById,
    hasBookmarkAt,
    toggleBookmark,
    getNextBookmark,
    getPrevBookmark,
    importBookmarks,
    exportBookmarks,
    count: bookmarks.length,
    isMaxReached: bookmarks.length >= maxBookmarks,
  };
}
