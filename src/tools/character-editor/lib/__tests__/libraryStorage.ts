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
import { serializeCharacterSet } from "@/core/lib/rom/codec";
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

/** A time long past: a set the page saves, stamped by the clock, is newer than every seeded one. */
const SEEDED_AT = 1_000_000;

/**
 * List the library's sets in the order they were stored.
 *
 * The store lists the newest first, and a seeded set is stamped by the clock:
 * three stored in one millisecond list one way, and a millisecond apart the
 * other. This stamps them so that the first stored is the newest. `storeSet`
 * does it for what it stores; a suite that pushes stored records itself asks.
 */
export function listInStoredOrder(): void {
  libraryStorage.current.sets.forEach((set, index) => {
    set.metadata.updatedAt = SEEDED_AT - index;
  });
}

/** Put a set in the library as the app stores it, in place of one with its id. Sets list in the order stored. */
export function storeSet(set: CharacterSet): CharacterSet {
  const stored = serializeCharacterSet(set);
  const sets = libraryStorage.current.sets;
  const at = sets.findIndex((entry) => entry.metadata.id === set.metadata.id);
  if (at >= 0) sets[at] = stored;
  else sets.push(stored);
  listInStoredOrder();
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
