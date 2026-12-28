/**
 * The Character ROM Editor library's agent tools, run against the real
 * library page. The library hook is stood in for, as in the page's own test,
 * by a store that keeps what it is told, so a call's effect can be read back.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor"));

const toasts: string[] = [];
const toast = {
  success: (message: string) => toasts.push(message),
  error: (message: string) => toasts.push(`error: ${message}`),
  warning: (message: string) => toasts.push(`warning: ${message}`),
  info: (message: string) => toasts.push(`info: ${message}`),
  showToast: (message: string) => toasts.push(message),
};
jest.mock("@/core/components/toast/useToast", () => ({ useToast: () => toast }));

/** The page's library, told of a change made from outside it: what Files does when it locks a file. */
const watchers = new Set<() => void>();
const store = {
  sets: [] as SerializedCharacterSet[],
  /** Where the library says its sets are held. */
  backend: "indexeddb" as "indexeddb" | "memory",
  update(id: string, change: Partial<SerializedCharacterSet["metadata"]>) {
    store.sets = store.sets.map((set) => (set.metadata.id === id ? { ...set, metadata: { ...set.metadata, ...change } } : set));
  },
  /** Let the page see a change made from outside it. */
  changed() {
    store.sets = [...store.sets];
    for (const watcher of watchers) watcher();
  },
  /** Lock a set as Files would, and let the page see it. */
  lock(id: string) {
    store.update(id, { isLocked: true });
    for (const watcher of watchers) watcher();
  },
};
const saveAs = jest.fn(async (set: { metadata: { name: string } }, name: string) => `copy-of-${set.metadata.name}-as-${name}`);
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({
    characterSets: (jest.requireActual("react") as typeof import("react")).useSyncExternalStore(
      (watcher) => {
        watchers.add(watcher);
        return () => watchers.delete(watcher);
      },
      () => store.sets,
    ),
    loading: false,
    error: null,
    storageBackend: store.backend,
    refresh: jest.fn(),
    getById: async (id: string) => {
      const set = store.sets.find((entry) => entry.metadata.id === id);
      return set ? jest.requireActual("@/core/lib/rom/codec").deserializeCharacterSet(set) : null;
    },
    saveAs,
    nameExists: async (name: string) => store.sets.some((set) => set.metadata.name === name),
    rename: async (id: string, name: string) => store.update(id, { name }),
    updateMetadata: async (id: string, metadata: Partial<SerializedCharacterSet["metadata"]>) => store.update(id, metadata),
    deleteSet: async (id: string) => {
      store.sets = store.sets.filter((set) => set.metadata.id !== id);
    },
    togglePinned: async (id: string) => store.update(id, { isPinned: !store.sets.find((set) => set.metadata.id === id)!.metadata.isPinned }),
    availableSizes: [
      { width: 8, height: 8 },
      { width: 8, height: 16 },
    ],
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { act, screen, waitFor } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { LIBRARY_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import type { SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { Page } from "@/tools/character-editor/views/Page";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.setTimeout(30_000);

const set = (id: string, name: string, metadata: Partial<SerializedCharacterSet["metadata"]> = {}, height = 8) =>
  createMockSerializedCharacterSet({ metadata: { id, name, manufacturer: "Tandy", isPinned: false, ...metadata }, config: { width: 8, height } });

beforeEach(() => {
  installCanvas2D();
  store.sets = [
    set("trs80", "TRS-80", { system: "Model I", updatedAt: 3 }),
    set("pet", "PET", { manufacturer: "Commodore", updatedAt: 2 }, 16),
    set("stock", "Stock", { isBuiltIn: true, updatedAt: 1 }),
  ];
  store.backend = "indexeddb";
  toasts.length = 0;
  push.mockReset();
  saveAs.mockClear();
  localStorage.clear();
});

afterEach(uninstallCanvas2D);

const names = (outcome: AgentResult) => resultOf<{ sets: { name: string }[] }>(outcome).sets.map((entry) => entry.name);
const stored = (id: string) => store.sets.find((entry) => entry.metadata.id === id)?.metadata;

runAgentContracts({
  surface: "/tools/character-rom-editor",
  specs: LIBRARY_SPECS,
  render: () => (
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>
  ),
  snapshot: () => store.sets.map((entry) => entry.metadata.id),
  callTimeoutMs: 20_000,
  cases: {
    charrom_list_sets: [
      {
        name: "pages through the sets by nextOffset, to the end",
        input: { limit: 2 },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { matched: 3, offset: 0, nextOffset: 2, sets: [{ id: "pet" }, { id: "stock" }] } });
          expect(await call("charrom_list_sets", { limit: 2, offset: 2 })).toMatchObject({ ok: true, result: { offset: 2, nextOffset: null, sets: [{ id: "trs80" }] } });
        },
      },
      {
        name: "lists the sets by name, with their size and details",
        input: {},
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: {
              total: 3,
              matched: 3,
              storage: "indexeddb",
              sets: [
                { id: "pet", name: "PET", width: 8, height: 16, manufacturer: "Commodore", pinned: false },
                { id: "stock", builtIn: true },
                { id: "trs80", name: "TRS-80", system: "Model I" },
              ],
            },
          }),
      },
      {
        // The page says so above its grid; an agent that saves a set there should know as much.
        name: "says the library is held in memory where the browser has no database",
        input: { limit: 1 },
        arrange: () => {
          store.backend = "memory";
          act(() => store.changed());
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { total: 3, storage: "memory" } }),
      },
      {
        name: "filters as the filter bar does, without changing the page, and reports the values to filter on",
        input: { heights: [16], filterValues: true },
        assert: (outcome) => {
          expect(names(outcome)).toEqual(["PET"]);
          expect(resultOf<{ filterValues: { manufacturers: string[] } }>(outcome).filterValues.manufacturers).toEqual(["Commodore", "Tandy"]);
        },
      },
    ],
    charrom_set_library_view: [
      {
        name: "searches the page, which then shows only what matches",
        input: { search: "pet", view: "list" },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ name: "PET" }] } });
          await waitFor(() => expect(screen.queryByText("TRS-80")).not.toBeInTheDocument());
        },
      },
      {
        // Commodore makes no Model I: left chosen, the system would hide every Commodore set.
        name: "drops a chosen system that the chosen manufacturers do not make, as choosing a manufacturer does",
        input: { manufacturers: ["Commodore"], systems: ["Model I"] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ name: "PET" }] } }),
      },
      {
        name: "sets a width and a height together",
        input: { widths: [8], heights: [16] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ name: "PET", width: 8, height: 16 }] } }),
      },
      {
        name: "keeps the filters a call does not name, and clears them all when asked",
        arrange: async ({ call }) => {
          expect(await call("charrom_set_library_view", { heights: [16], pinned: "not-pinned", origin: ["created"] })).toMatchObject({ ok: true });
        },
        input: { search: "pet" },
        assert: async (outcome, { call }) => {
          // The height, the pin and the origin still hold: the search is added to them.
          expect(outcome).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ name: "PET" }] } });
          expect(await call("charrom_set_library_view", { search: "t" })).toMatchObject({ ok: true, result: { matched: 1 } });
          expect(await call("charrom_set_library_view", { clearFilters: true })).toMatchObject({ ok: true, result: { matched: 3 } });
        },
      },
    ],
    charrom_open_set: [
      {
        name: "opens a set in the editor by its name",
        input: { ids: ["TRS-80"], in: "editor" },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/edit?id=trs80" } });
          await waitFor(() => expect(push).toHaveBeenCalledWith("/tools/character-rom-editor/edit?id=trs80"));
        },
      },
      {
        name: "opens several sets in the ROM Export wizard, as Export Selected does",
        input: { ids: ["trs80", "pet"], in: "export" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/rom-export?ids=trs80,pet&source=character-rom-editor" } }),
      },
      {
        name: "refuses several sets for the editor",
        input: { ids: ["trs80", "pet"], in: "editor" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    charrom_update_set: [
      {
        name: "refuses to rename a set that is locked in Files, and says where to unlock it",
        input: { id: "pet", name: "PET 2001" },
        arrange: () => act(() => store.lock("pet")),
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: '"PET" is locked. Unlock it in Files first.' } });
          expect(stored("pet")?.name).toBe("PET");
        },
      },
      {
        name: "renames a set alone, as Rename does",
        input: { id: "pet", name: " PET 2001 " },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: "pet", name: "PET 2001" } });
          expect(stored("pet")?.name).toBe("PET 2001");
          expect(toasts).toEqual(['Renamed to "PET 2001"']);
        },
      },
      {
        name: "edits the details as Edit Metadata saves them",
        input: { id: "trs80", locale: " US ", source: "" },
        assert: () => {
          expect(stored("trs80")).toMatchObject({ name: "TRS-80", system: "Model I", locale: "US", source: "yourself" });
          expect(toasts).toEqual(["Metadata updated"]);
        },
      },
      {
        name: "pins a built-in set, which is all a built-in allows",
        input: { id: "stock", pinned: true },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: "stock", pinned: true } });
          expect(stored("stock")?.isPinned).toBe(true);
        },
      },
      {
        name: "refuses to change a built-in set's details",
        input: { id: "stock", name: "Mine" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    charrom_duplicate_set: [
      {
        name: "copies a set as Duplicate does, and opens the copy",
        input: { id: "Stock" },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: true,
            // The stand-in library's id has a space in it: it is written into the address as one value.
            result: { id: "copy-of-Stock-as-Stock (Copy)", navigatingTo: "/tools/character-rom-editor/edit?id=copy-of-Stock-as-Stock%20(Copy)" },
          });
          expect(toasts).toEqual(['Duplicated "Stock"']);
        },
      },
    ],
    charrom_delete_sets: [
      {
        name: "deletes sets once the user confirms, with the page's toast",
        input: { ids: ["trs80", "PET"] },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { deleted: ["trs80", "pet"] } });
          expect(store.sets.map((entry) => entry.metadata.id)).toEqual(["stock"]);
          expect(toasts).toEqual(["Deleted 2 character sets"]);
        },
      },
      {
        name: "refuses a built-in set without asking, and deletes nothing",
        input: { ids: ["trs80", "stock"] },
        confirm: false,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(store.sets).toHaveLength(3);
        },
      },
      {
        // It asked "Delete?", deleted the sets before the locked one, and stopped at it
        name: "refuses a set that is locked in Files without asking, and deletes none of the others",
        input: { ids: ["trs80", "pet"] },
        confirm: false,
        arrange: () => act(() => store.lock("pet")),
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: '"PET" is locked. Unlock it in Files first.' } });
          expect(store.sets).toHaveLength(3);
          expect(toasts).toEqual([]);
        },
      },
    ],
    charrom_go_to: [
      {
        name: "goes to the BDF importer",
        input: { page: "import-bdf" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/import/bdf/" } }),
      },
    ],
  },
});
