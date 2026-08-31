/**
 * The two modules that exist only to re-export.
 *
 * They carry no logic, but a re-export that silently stops resolving - a
 * renamed symbol in `core`, a moved file - fails at the import site rather than
 * here, and every consumer breaks at once. Importing them is the check.
 */
import {
  createLocalStorageWrapper,
  createMemoryStorage,
} from "@/tools/character-editor/lib/storage/interfaces";
import { DEFAULT_TIPS_PREFERENCES } from "@/tools/character-editor/lib/tips/types";

describe("storage interfaces", () => {
  it("re-exports the storage factories core provides", () => {
    expect(typeof createLocalStorageWrapper).toBe("function");
    expect(typeof createMemoryStorage).toBe("function");
  });

  it("hands back a working in-memory store", () => {
    const storage = createMemoryStorage();
    storage.setItem("retrostack-character-editor-probe", "value");
    expect(storage.getItem("retrostack-character-editor-probe")).toBe("value");
  });
});

describe("tips types", () => {
  it("re-exports the default preferences", () => {
    expect(DEFAULT_TIPS_PREFERENCES).toBeDefined();
  });
});
