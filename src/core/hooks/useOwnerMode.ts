/**
 * Owner Mode Hook
 *
 * Provides a hidden "owner mode" feature for site administrators.
 * Owner mode is enabled by clicking the "C" in the copyright text
 * in the footer. When enabled, additional features become available.
 *
 * Features enabled in owner mode:
 * - Export All button in character editor library
 *
 * The state is persisted in localStorage and survives page refreshes.
 * Accepts an injected key-value storage for tests.
 *
 * @module hooks/useOwnerMode
 */
"use client";

import { useCallback, useSyncExternalStore } from "react";
import { CORE_STORAGE_KEY_OWNER_MODE } from "@/core/lib/storage/keys";
import { createLocalStorageWrapper, type IKeyValueStorage, trySetItem } from "@/core/lib/storage/interfaces";

const defaultStorage = createLocalStorageWrapper();

/**
 * Read the current owner mode value
 */
function readOwnerMode(storage: IKeyValueStorage): boolean {
  try {
    return storage.getItem(CORE_STORAGE_KEY_OWNER_MODE) === "true";
  } catch {
    return false;
  }
}

/**
 * Server snapshot always returns false (no localStorage on server)
 */
function getServerSnapshot(): boolean {
  return false;
}

/**
 * Subscribe to storage events for cross-tab sync
 */
function subscribe(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === CORE_STORAGE_KEY_OWNER_MODE) {
      callback();
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

/**
 * Hook for accessing and toggling owner mode
 *
 * @returns Object with isOwnerMode state and toggle function
 *
 * @example
 * ```tsx
 * const { isOwnerMode, toggleOwnerMode } = useOwnerMode();
 *
 * // In footer copyright
 * <span onClick={toggleOwnerMode}>©</span>
 *
 * // In library view
 * {isOwnerMode && <Button href="/export-all">Export All</Button>}
 * ```
 */
export function useOwnerMode(options?: { storage?: IKeyValueStorage }) {
  const storage = options?.storage ?? defaultStorage;
  const getSnapshot = useCallback(() => readOwnerMode(storage), [storage]);
  const isOwnerMode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Toggle owner mode
  const toggleOwnerMode = useCallback(() => {
    try {
      const newValue = !readOwnerMode(storage);
      if (newValue) {
        trySetItem(storage, CORE_STORAGE_KEY_OWNER_MODE, "true");
      } else {
        storage.removeItem(CORE_STORAGE_KEY_OWNER_MODE);
      }
      // Dispatch storage event for same-tab reactivity
      window.dispatchEvent(new StorageEvent("storage", { key: CORE_STORAGE_KEY_OWNER_MODE }));
    } catch {
      // localStorage might not be available
    }
  }, [storage]);

  return {
    isOwnerMode,
    toggleOwnerMode,
  };
}
