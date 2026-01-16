/**
 * Shared Storage Interfaces
 *
 * Common storage abstractions used across tools for dependency injection and testing.
 * This enables testing without browser APIs (localStorage, IndexedDB).
 *
 * @module lib/storage/interfaces
 */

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
 * Create a localStorage wrapper that implements IKeyValueStorage
 *
 * Safely handles SSR environments where localStorage may not be available.
 */
export function createLocalStorageWrapper(): IKeyValueStorage {
  return {
    getItem: (key: string) => {
      if (typeof window === "undefined") return null;
      return localStorage.getItem(key);
    },
    setItem: (key: string, value: string) => {
      if (typeof window === "undefined") return;
      localStorage.setItem(key, value);
    },
    removeItem: (key: string) => {
      if (typeof window === "undefined") return;
      localStorage.removeItem(key);
    },
  };
}

/**
 * Create an in-memory storage implementation for testing
 *
 * Useful for unit tests that shouldn't depend on browser APIs.
 */
export function createMemoryStorage(): IKeyValueStorage {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}
