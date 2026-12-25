/**
 * Shared Storage Interfaces
 *
 * Common storage abstractions used across tools for dependency injection and testing.
 * This enables testing without browser APIs (localStorage, IndexedDB).
 *
 * @module lib/storage/interfaces
 */

import { createLogger } from "@/core/lib/log";

/**
 * Key-value storage interface (localStorage abstraction)
 *
 * Provides a simple sync key-value storage interface that can be implemented
 * by localStorage, in-memory storage, or any other backend.
 */
export interface IKeyValueStorage {
  /** Get a value by key, returns null if not found */
  getItem(key: string): string | null;
  /** Set a value by key */
  setItem(key: string, value: string): void;
  /** Remove a value by key */
  removeItem(key: string): void;
}

/**
 * Async key-value storage interface
 *
 * Provides an async key-value storage interface that can be implemented
 * by localStorage, IndexedDB, remote APIs, or any other async backend.
 * Use this interface for new code to allow easy migration to async storage.
 */
export interface IAsyncKeyValueStorage {
  /** Get a value by key, returns null if not found */
  getItem(key: string): Promise<string | null>;
  /** Set a value by key */
  setItem(key: string, value: string): Promise<void>;
  /** Remove a value by key */
  removeItem(key: string): Promise<void>;
}

/**
 * A key-value storage that can also list its keys.
 *
 * Needed where the keys are not known in advance: the file system's write
 * journal is one key per tab, and a start has to find the ones other tabs left.
 */
export interface IEnumerableKeyValueStorage extends IKeyValueStorage {
  /** Every key held now. Empty when the storage cannot be reached. */
  keys(): string[];
}

const log = createLogger("storage");
/** The keys whose refused write has been said, so a slider does not say it on every step. */
const refusedKeys = new Set<string>();

/**
 * Write a preference, and say whether it was written.
 *
 * A browser that refuses the write (storage full, or blocked) throws from
 * `setItem`, by design: something that must be kept, an autosave, has to hear
 * of it. A preference has nothing to tell the user: the setting holds for
 * this visit and is not there on the next. So this never throws, and says so
 * once per key in the storage log (`?debug=storage`).
 */
export function trySetItem(storage: Pick<IKeyValueStorage, "setItem">, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch (error) {
    if (!refusedKeys.has(key)) {
      refusedKeys.add(key);
      log.debug(`"${key}" could not be written; the setting holds for this visit only:`, error);
    }
    return false;
  }
}

/**
 * Create a localStorage wrapper that implements IKeyValueStorage
 *
 * Handles SSR, where there is no window, and browsers that deny storage
 * access (private modes, blocked site data), where touching localStorage
 * throws: reads return null and removals do nothing, so a page can render
 * without its preferences. Writes are left to throw so callers can tell the
 * user that a setting or auto-save was not persisted.
 */
export function createLocalStorageWrapper(): IEnumerableKeyValueStorage {
  return {
    keys: () => {
      if (typeof window === "undefined") return [];
      try {
        return Object.keys(localStorage);
      } catch {
        return [];
      }
    },
    getItem: (key: string) => {
      if (typeof window === "undefined") return null;
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key: string, value: string) => {
      if (typeof window === "undefined") return;
      // Deliberately NOT wrapped in try/catch. Swallowing the failure here made
      // every caller believe the write succeeded: save() resolved, the editor
      // marked the document clean and cleared its autosave, and the UI reported
      // "Saved successfully" over data that was never persisted - losing it from
      // both places at once. Reads fail soft; a failed write must reach the caller.
      localStorage.setItem(key, value);
    },
    removeItem: (key: string) => {
      if (typeof window === "undefined") return;
      try {
        localStorage.removeItem(key);
      } catch {
        // Nothing to remove from a storage we cannot reach
      }
    },
  };
}

/**
 * Create an in-memory storage implementation for testing
 *
 * Useful for unit tests that shouldn't depend on browser APIs.
 */
export function createMemoryStorage(): IEnumerableKeyValueStorage {
  const store = new Map<string, string>();
  return {
    keys: () => [...store.keys()],
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

// =============================================================================
// Async Storage Implementations
// =============================================================================

/**
 * Create an async localStorage wrapper that implements IAsyncKeyValueStorage
 *
 * Safely handles SSR environments where localStorage may not be available.
 * Returns promises that resolve immediately (localStorage is synchronous).
 */
export function createAsyncLocalStorageWrapper(): IAsyncKeyValueStorage {
  return {
    // Guarded like the synchronous wrapper: a read or a removal the browser
    // refuses is "nothing there". The callers are effects that do not catch,
    // so a rejection was an unhandled one on every page that mounted them.
    getItem: async (key: string) => {
      if (typeof window === "undefined") return null;
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    // Not guarded, for the reason given on the synchronous wrapper.
    setItem: async (key: string, value: string) => {
      if (typeof window === "undefined") return;
      localStorage.setItem(key, value);
    },
    removeItem: async (key: string) => {
      if (typeof window === "undefined") return;
      try {
        localStorage.removeItem(key);
      } catch {
        // Nothing to remove from a storage we cannot reach
      }
    },
  };
}

/**
 * Create an async in-memory storage implementation for testing
 *
 * Useful for unit tests that shouldn't depend on browser APIs.
 */
export function createAsyncMemoryStorage(): IAsyncKeyValueStorage {
  const store = new Map<string, string>();
  return {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: async (key: string) => {
      store.delete(key);
    },
  };
}

/** Default async localStorage instance */
export const asyncLocalStorage = createAsyncLocalStorageWrapper();
