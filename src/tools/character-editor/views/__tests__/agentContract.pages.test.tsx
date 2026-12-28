/**
 * The agent tools on the Character ROM Editor's New, import hub, Shared and
 * Export All pages, run against the real pages. The library hook is stood in
 * for by a store that keeps what it is given, so a call's effect can be read
 * back.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor"));

const toasts: string[] = [];
const toast = {
  success: (message: string) => toasts.push(message),
  error: (message: string) => toasts.push(`error: ${message}`),
  warning: (message: string) => toasts.push(`warning: ${message}`),
  info: (message: string) => toasts.push(`info: ${message}`),
  showToast: (message: string, kind = "info") => toasts.push(kind === "success" ? message : `${kind}: ${message}`),
};
jest.mock("@/core/components/toast/useToast", () => ({ useToast: () => toast }));

// The library's storage, not the library: the real hook lists, names and saves.
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import type { AgentResult } from "@/core/agent/lib/registry";
import { resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ADD_SPECS, EXPORT_ALL_SPECS, SHARED_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { IMPORT_HUB_SPECS } from "@/tools/character-editor/lib/agent/import/specs";
import { createMockCharacter, createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { encodeCharacterSet } from "@/tools/character-editor/lib/storage/sharing";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { createDefaultConfig, type SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { Page as AddPage } from "@/tools/character-editor/views/add/Page";
import { Page as ExportAllPage } from "@/tools/character-editor/views/export-all/Page";
import { Page as ImportPage } from "@/tools/character-editor/views/import/Page";
import { Page as SharedPage } from "@/tools/character-editor/views/shared/Page";
import { downloads, navigation } from "@/core/lib/__tests__/moduleMocks";
import { deserializeCharacterSet } from "@/core/lib/rom/codec";
import { libraryStorage, listInStoredOrder, resetLibraryStorage } from "@/tools/character-editor/lib/__tests__/libraryStorage";
const { push } = navigation;

jest.setTimeout(30_000);

const set = (id: string, name: string, description: string, height = 8, characterCount = 4) =>
  createMockSerializedCharacterSet({ metadata: { id, name, description }, config: { width: 8, height }, characterCount });

const SHARED_CHARACTERS = [createMockCharacter(8, 8, "diagonal"), createMockCharacter(8, 8, "filled")];

beforeEach(() => {
  installCanvas2D();
  const library = resetLibraryStorage();
  library.sets.push(set("trs80", "TRS-80", "Model I"), set("pet", "PET", "Commodore graphics", 16, 2), set("stock", "Stock", "Built in"));
  // The store lists the newest first: the library's order is the order above, not the clock's.
  listInStoredOrder();
  // The library may store a set under an id of its own; pages must open that one.
  const save = library.save.bind(library);
  let count = 0;
  jest.spyOn(library, "save").mockImplementation((stored) => save({ ...stored, metadata: { ...stored.metadata, id: `stored-${++count}` } }));
  toasts.length = 0;
  downloads.length = 0;
  push.mockReset();
  window.location.hash = `#${encodeCharacterSet("Shared font", "From a friend", SHARED_CHARACTERS, createDefaultConfig())}`;
});

afterEach(uninstallCanvas2D);

/** What the pages saved, beside the three sets the library started with. */
const saved = () => libraryStorage.current.sets.filter((stored) => stored.metadata.id.startsWith("stored-"));
const lastSaved = () => deserializeCharacterSet(saved()[saved().length - 1]!);
const withTool = (page: React.ReactNode) => <ToolProvider config={characterEditorConfig}>{page}</ToolProvider>;

runAgentContracts({
  surface: "/tools/character-rom-editor/add",
  specs: ADD_SPECS,
  render: () => withTool(<AddPage />),
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_create_set: [
      {
        name: "creates blank characters of the size and count asked for, and opens the id the library stored it under",
        input: { name: " Mine ", width: 6, height: 10, characters: 3, manufacturer: "Acme", tags: ["new"] },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: "stored-1", width: 6, height: 10, characters: 3, navigatingTo: "/tools/character-rom-editor/edit?id=stored-1" } });
          const saved = lastSaved();
          expect(saved.metadata).toMatchObject({ name: "Mine", manufacturer: "Acme", tags: ["new"], source: "yourself", origin: "created" });
          expect(saved.characters[0]!.pixels).toEqual(Array.from({ length: 10 }, () => new Array(6).fill(false)));
        },
      },
      {
        name: "makes 256 characters of 8×8 when no size or count is given, as the page starts",
        input: { name: "Default" },
        assert: () => {
          expect(lastSaved().config).toMatchObject({ width: 8, height: 8 });
          expect(lastSaved().characters).toHaveLength(256);
        },
      },
      {
        name: "copies another set by its name, keeping its size and characters",
        input: { name: "Copy", copyFrom: "pet" },
        assert: (outcome) => {
          expect(resultOf<{ width: number; height: number; characters: number }>(outcome)).toMatchObject({ width: 8, height: 16, characters: 2 });
          expect(lastSaved().metadata).toMatchObject({ origin: "copied", copiedFromId: "pet", copiedFromName: "PET" });
        },
      },
      {
        name: "resizes a copy to the size asked for",
        input: { name: "Small", copyFrom: "trs80", width: 4, height: 4, anchor: "mc" },
        assert: () => expect(lastSaved().characters[0]!.pixels.map((row) => row.length)).toEqual([4, 4, 4, 4]),
      },
      {
        name: "refuses a character count with a copy, which takes its source's",
        input: { name: "Copy", copyFrom: "pet", characters: 10 },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(saved()).toHaveLength(0);
        },
      },
      {
        name: "refuses an anchor without a set to copy",
        input: { name: "Blank", anchor: "tl" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        name: "says when there is no such set to copy, and where to look",
        input: { name: "Copy", copyFrom: "Gone" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found", message: expect.stringContaining("charrom_list_copy_sources") } }),
      },
      {
        name: "refuses a blank name, as the page's Next does",
        input: { name: "   " },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    charrom_list_copy_sources: [
      {
        name: "lists what can be copied, searched by description as the page searches",
        input: { search: "COMMODORE" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { matched: 1, offset: 0, sets: [{ id: "pet", name: "PET", height: 16, characters: 2 }] } }),
      },
      {
        name: "pages through every set when nothing is searched",
        input: { offset: 1, limit: 1 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { matched: 3, offset: 1, sets: [{ id: "pet" }] } }),
      },
    ],
    charrom_go_to: [
      {
        name: "goes to the library",
        input: { page: "library" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/" } }),
      },
    ],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/import",
  specs: IMPORT_HUB_SPECS,
  render: () => withTool(<ImportPage />),
  snapshot: () => saved().length,
  cases: {
    charrom_go_to: [
      {
        name: "opens an importer, as its card does",
        input: { page: "import-psf" },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/import/psf/" } });
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect(push).toHaveBeenCalledWith("/tools/character-rom-editor/import/psf/");
        },
      },
    ],
  },
});

runAgentContracts({
  surface: "/tools/character-rom-editor/shared",
  specs: SHARED_SPECS,
  render: () => withTool(<SharedPage />),
  snapshot: () => saved().length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_get_shared: [
      {
        name: "reads the link's set, its glyphs as rows of # and .",
        input: { offset: 1, limit: 1 },
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: true,
            result: { name: "Shared font", description: "From a friend", width: 8, height: 8, characters: 2, glyphs: [{ index: 1, rows: new Array(8).fill("########") }] },
          }),
      },
      {
        name: "shows the first glyphs by default",
        input: {},
        assert: (outcome) => expect(resultOf<{ glyphs: { rows: string[] }[] }>(outcome).glyphs[0]!.rows.slice(0, 2)).toEqual(["#.......", ".#......"]),
      },
    ],
    charrom_save_shared: [
      {
        name: "saves the set under the link's name, as Save to Library does, says so, and opens it",
        input: {},
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: "stored-1", name: "Shared font", navigatingTo: "/tools/character-rom-editor/edit?id=stored-1" } });
          expect(toasts).toContain("Saved to library");
          expect(lastSaved().metadata).toMatchObject({ origin: "shared", source: "Shared via URL", description: "From a friend" });
          expect(lastSaved().characters).toEqual(SHARED_CHARACTERS);
        },
      },
      {
        name: "saves it under another name",
        input: { name: "Friend's font" },
        assert: () => expect(lastSaved().metadata.name).toBe("Friend's font"),
      },
      {
        name: "saves beside a set that already has the name, never over it, and says which name it got",
        input: { name: "PET" },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: "stored-1", name: "PET (2)", navigatingTo: "/tools/character-rom-editor/edit?id=stored-1" } });
          expect(lastSaved().metadata.name).toBe("PET (2)");
        },
      },
    ],
    charrom_go_to: [
      {
        name: "goes back to the library, as Cancel does",
        input: { page: "library" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/" } }),
      },
    ],
  },
});

const exported = (outcome: AgentResult) => JSON.parse(resultOf<{ text: string }>(outcome).text) as { count: number; characterSets: SerializedCharacterSet[] };

runAgentContracts({
  surface: "/tools/character-rom-editor/export-all",
  specs: EXPORT_ALL_SPECS,
  render: () => withTool(<ExportAllPage />),
  snapshot: () => downloads.length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_list_sets: [
      {
        name: "lists the sets as the page sorts them, by name descending",
        input: {},
        assert: (outcome) => expect(resultOf<{ sets: { id: string }[] }>(outcome).sets.map((entry) => entry.id)).toEqual(["trs80", "stock", "pet"]),
      },
      {
        name: "filters as the filter bar does",
        input: { heights: [16] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { total: 3, matched: 1, sets: [{ id: "pet" }] } }),
      },
    ],
    charrom_export_sets: [
      {
        name: "returns Export's JSON for the sets named, as stored, without saving a file",
        input: { ids: ["PET", "trs80"] },
        assert: (outcome) => {
          const file = exported(outcome);
          expect(resultOf<{ sets: number; downloaded: boolean; name: string }>(outcome)).toMatchObject({ sets: 2, downloaded: false, name: expect.stringMatching(/^character-sets-export-\d{4}-\d\d-\d\d\.json$/) });
          // In the library's order, as the page writes them.
          expect(file.characterSets.map((entry) => entry.metadata.id)).toEqual(["trs80", "pet"]);
          expect(file.characterSets[1]!.binaryData).toBe(libraryStorage.current.sets[1]!.binaryData);
          expect(downloads).toHaveLength(0);
          expect(toasts).toEqual([]);
        },
      },
      {
        name: "exports every set the page shows, as Select Shown then Export does, saving the file with the page's toast",
        input: { all: true, download: true },
        assert: async (outcome) => {
          expect(exported(outcome).count).toBe(3);
          expect(downloads).toHaveLength(1);
          expect(JSON.parse(await downloads[0]!.blob.text()).count).toBe(3);
          expect(toasts).toEqual(["Exported 3 character sets"]);
        },
      },
      {
        name: "refuses both a list of sets and all of them",
        input: { ids: ["pet"], all: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        name: "refuses a call that names no sets",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    charrom_go_to: [
      {
        name: "goes to the library",
        input: { page: "library" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/" } }),
      },
    ],
  },
});
