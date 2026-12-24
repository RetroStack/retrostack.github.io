/**
 * The character library's storage, in memory, so a page suite drives the real
 * `useCharacterLibrary`.
 *
 *     jest.mock("@/tools/character-editor/lib/storage/storage", () =>
 *       jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());
 *     import { libraryStorage, resetLibraryStorage, storeSet } from "@/tools/character-editor/lib/__tests__/libraryStorage";
 *
 * Mocking the hook instead asserts that a page calls the functions it was
 * handed, with whatever partial object the suite made up. With only the store
 * replaced, the hook's loading, serializing and refreshing all run, and what a
 * suite asserts is what was stored and what the page shows.
 *
 * A suite keeps a mock of the hook only where it has to hold the library in a
 * state the store cannot be put in: still loading, or failed.
 */
import { act } from "@testing-library/react";
import { serializeCharacterSet } from "@/tools/character-editor/lib/import/binary";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { createMockCharacterSetStorage, type InMemoryCharacterSetStorage } from "./memoryStorage";

/** The store the mocked module answers with. `resetLibraryStorage()` gives each test a new one. */
export const libraryStorage: { current: InMemoryCharacterSetStorage } = { current: createMockCharacterSetStorage() };

/** `@/tools/character-editor/lib/storage/storage`, with `characterStorage` answered from `libraryStorage`. */
export function storageModule() {
  return {
    ...jest.requireActual("@/tools/character-editor/lib/storage/storage"),
    get characterStorage() {
      return libraryStorage.current;
    },
  };
}

/** An empty library, for the next test. */
export function resetLibraryStorage(): InMemoryCharacterSetStorage {
  libraryStorage.current = createMockCharacterSetStorage();
  return libraryStorage.current;
}

/** Put a set in the library as the app stores it, in place of one with its id. */
export function storeSet(set: CharacterSet): CharacterSet {
  const stored = serializeCharacterSet(set);
  const sets = libraryStorage.current.sets;
  const at = sets.findIndex((entry) => entry.metadata.id === set.metadata.id);
  if (at >= 0) sets[at] = stored;
  else sets.push(stored);
  return set;
}

/** Take a set out of the library. */
export function removeStoredSet(id: string): void {
  const sets = libraryStorage.current.sets;
  const at = sets.findIndex((entry) => entry.metadata.id === id);
  if (at >= 0) sets.splice(at, 1);
}

/**
 * Let the library finish opening, as it has by the time a person acts on the
 * page. For a test that asserts straight after rendering: the real hook reads
 * the store over several turns, and what it then sets must land inside `act`.
 */
export async function libraryOpened(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}
