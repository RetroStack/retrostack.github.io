/**
 * Shared Tips Overlay Hook
 *
 * Manages the Tips & Tricks overlay state with localStorage persistence.
 * Tracks whether tips have been seen, auto-show preference, and category
 * expansion state.
 *
 * Features:
 * - Auto-show on first visit (can be disabled)
 * - Persistent preference for "show on startup"
 * - Category expansion state tracking
 * - Reset to show tips again
 *
 * Supports dependency injection for testing via IKeyValueStorage.
 *
 * @module hooks/useTipsOverlay
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { isRecord } from "@/core/lib/guards";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { TipsOverlayPreferences, DEFAULT_TIPS_PREFERENCES } from "@/core/lib/tips/types";

/**
 * Default localStorage wrapper
 */
const defaultStorage = createLocalStorageWrapper();

/**
 * Load tips overlay preferences from storage
 */
function loadPreferences(storage: IKeyValueStorage, storageKey: string): TipsOverlayPreferences {
  try {
    const stored = storage.getItem(storageKey);
    if (stored) {
      // Over the defaults: preferences stored before a field existed load with its default.
      return { ...DEFAULT_TIPS_PREFERENCES, ...storedFields(JSON.parse(stored)) };
    }
  } catch {
    // Ignore errors
  }
  return { ...DEFAULT_TIPS_PREFERENCES };
}

/**
 * The fields of what storage held that are of the kind the field is. A word
 * where a yes or no belongs is not a yes, and a word where the list of open
 * categories belongs threw as soon as a category was closed.
 */
function storedFields(value: unknown): Partial<TipsOverlayPreferences> {
  if (!isRecord(value)) return {};
  const fields: Partial<TipsOverlayPreferences> = {};
  for (const flag of ["showOnFirstVisit", "showOnStartup", "hasSeen"] as const) {
    const stored = value[flag];
    if (typeof stored === "boolean") fields[flag] = stored;
  }
  const { lastDismissedAt, expandedCategories } = value;
  if (typeof lastDismissedAt === "number" || lastDismissedAt === null) fields.lastDismissedAt = lastDismissedAt;
  if (Array.isArray(expandedCategories)) fields.expandedCategories = expandedCategories.filter((id): id is string => typeof id === "string");
  return fields;
}

/**
 * Save tips overlay preferences to storage
 */
function savePreferences(storage: IKeyValueStorage, storageKey: string, preferences: TipsOverlayPreferences): void {
  try {
    storage.setItem(storageKey, JSON.stringify(preferences));
  } catch {
    // Ignore errors
  }
}

export interface UseTipsOverlayOptions {
  /** Storage key for persisting preferences */
  storageKey: string;
  /** Whether the feature is enabled */
  enabled?: boolean;
  /** Optional storage implementation for dependency injection (defaults to localStorage) */
  storage?: IKeyValueStorage;
}

export interface UseTipsOverlayResult {
  /** Whether the overlay is currently open */
  isOpen: boolean;
  /** Open the overlay manually */
  open: () => void;
  /** Close the overlay */
  close: () => void;
  /** Whether auto-show on startup is enabled */
  autoShowEnabled: boolean;
  /** Toggle auto-show preference */
  setAutoShowEnabled: (enabled: boolean) => void;
  /** Whether this is the first visit and overlay should auto-show */
  shouldAutoShow: boolean;
  /** Mark the overlay as seen (prevents future auto-show) */
  markAsSeen: () => void;
  /** Reset preferences (show again on next visit) */
  resetPreferences: () => void;
  /** Currently expanded category IDs */
  expandedCategories: string[];
  /** Toggle a category's expansion state */
  toggleCategory: (categoryId: string) => void;
  /** Expand a category */
  expandCategory: (categoryId: string) => void;
  /** Collapse a category */
  collapseCategory: (categoryId: string) => void;
}

/**
 * Hook for managing the Tips & Tricks overlay
 *
 * @param options - Configuration including storage key and optional storage implementation
 *
 * @example
 * ```tsx
 * const tips = useTipsOverlay({
 *   storageKey: 'retrostack-character-editor-tips-overlay',
 * });
 * ```
 */
export function useTipsOverlay(options: UseTipsOverlayOptions): UseTipsOverlayResult {
  const { storageKey, enabled = true, storage = defaultStorage } = options;

  const [isOpen, setIsOpen] = useState(false);
  const [preferences, setPreferences] = useState<TipsOverlayPreferences>(() => ({
    ...DEFAULT_TIPS_PREFERENCES,
  }));
  const [mounted, setMounted] = useState(false);

  // Load preferences from storage on mount
  useEffect(() => {
    const loaded = loadPreferences(storage, storageKey);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- SSR-safe hydration from localStorage
    setPreferences(loaded);
    setMounted(true);
  }, [storage, storageKey]);

  // Auto-show for first-time users, and at every start for a user who asked for
  // that with the overlay's switch. The switch used to be bound to the
  // first-visit preference, which the first close overrides for good: it read
  // "on" and brought nothing back.
  const shouldAutoShow = (!preferences.hasSeen && preferences.showOnFirstVisit) || preferences.showOnStartup;
  useEffect(() => {
    if (mounted && enabled && shouldAutoShow) {
      // Small delay to let the UI settle
      const timer = setTimeout(() => {
        setIsOpen(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [mounted, enabled, shouldAutoShow]);

  // Open the overlay
  const open = useCallback(() => {
    setIsOpen(true);
  }, []);

  // Close the overlay
  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Mark as seen (called when overlay is closed for the first time)
  const markAsSeen = useCallback(() => {
    if (!preferences.hasSeen) {
      const newPreferences: TipsOverlayPreferences = {
        ...preferences,
        hasSeen: true,
        lastDismissedAt: Date.now(),
      };
      setPreferences(newPreferences);
      savePreferences(storage, storageKey, newPreferences);
    }
  }, [preferences, storage, storageKey]);

  // Toggle auto-show preference
  const setAutoShowEnabled = useCallback(
    (enabled: boolean) => {
      const newPreferences: TipsOverlayPreferences = {
        ...preferences,
        showOnStartup: enabled,
      };
      setPreferences(newPreferences);
      savePreferences(storage, storageKey, newPreferences);
    },
    [preferences, storage, storageKey],
  );

  // Reset preferences
  const resetPreferences = useCallback(() => {
    const newPreferences = { ...DEFAULT_TIPS_PREFERENCES };
    setPreferences(newPreferences);
    savePreferences(storage, storageKey, newPreferences);
  }, [storage, storageKey]);

  // Toggle category expansion
  const toggleCategory = useCallback(
    (categoryId: string) => {
      const isExpanded = preferences.expandedCategories.includes(categoryId);
      const newExpandedCategories = isExpanded
        ? preferences.expandedCategories.filter((id) => id !== categoryId)
        : [...preferences.expandedCategories, categoryId];

      const newPreferences: TipsOverlayPreferences = {
        ...preferences,
        expandedCategories: newExpandedCategories,
      };
      setPreferences(newPreferences);
      savePreferences(storage, storageKey, newPreferences);
    },
    [preferences, storage, storageKey],
  );

  // Expand a category
  const expandCategory = useCallback(
    (categoryId: string) => {
      if (!preferences.expandedCategories.includes(categoryId)) {
        const newPreferences: TipsOverlayPreferences = {
          ...preferences,
          expandedCategories: [...preferences.expandedCategories, categoryId],
        };
        setPreferences(newPreferences);
        savePreferences(storage, storageKey, newPreferences);
      }
    },
    [preferences, storage, storageKey],
  );

  // Collapse a category
  const collapseCategory = useCallback(
    (categoryId: string) => {
      if (preferences.expandedCategories.includes(categoryId)) {
        const newPreferences: TipsOverlayPreferences = {
          ...preferences,
          expandedCategories: preferences.expandedCategories.filter((id) => id !== categoryId),
        };
        setPreferences(newPreferences);
        savePreferences(storage, storageKey, newPreferences);
      }
    },
    [preferences, storage, storageKey],
  );

  return {
    isOpen,
    open,
    close,
    autoShowEnabled: preferences.showOnStartup,
    setAutoShowEnabled,
    shouldAutoShow,
    markAsSeen,
    resetPreferences,
    expandedCategories: preferences.expandedCategories,
    toggleCategory,
    expandCategory,
    collapseCategory,
  };
}
