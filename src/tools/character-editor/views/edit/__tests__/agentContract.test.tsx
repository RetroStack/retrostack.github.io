/**
 * The Character ROM Editor editor's agent tools, run against the real editor
 * page. The library hook is stood in for by a store of sets that keeps what
 * it is given; everything else, including the editor's history, is real.
 * Results are read back through the tools themselves, as an agent would.
 */
const push = jest.fn();
let searchParams = new URLSearchParams("id=open");
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/edit",
}));

const toasts: string[] = [];
const toast = {
  success: (message: string) => toasts.push(message),
  error: (message: string) => toasts.push(`error: ${message}`),
  warning: (message: string) => toasts.push(`warning: ${message}`),
  info: (message: string) => toasts.push(`info: ${message}`),
  showToast: (message: string) => toasts.push(message),
};
jest.mock("@/core/components/toast/useToast", () => ({ useToast: () => toast }));

const store = { sets: [] as SerializedCharacterSet[], saved: [] as CharacterSet[], deleted: [] as string[] };
const library = {
  get characterSets() {
    return store.sets;
  },
  loading: false,
  error: null,
  refresh: jest.fn(),
  getById: async (id: string) => {
    const set = store.sets.find((entry) => entry.metadata.id === id);
    return set ? jest.requireActual("@/core/lib/rom/codec").deserializeCharacterSet(set) : null;
  },
  save: async (set: CharacterSet) => {
    store.saved.push(set);
    return set.metadata.id;
  },
  deleteSet: async (id: string) => {
    store.deleted.push(id);
  },
};
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({ useCharacterLibrary: () => library }));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import type { AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import type { AgentResult } from "@/core/agent/lib/registry";
import { runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { EDIT_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { createMockCharacter, createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import type { CharacterSet, SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { Page } from "@/tools/character-editor/views/edit/Page";

jest.setTimeout(30_000);

const BLANK = "........";
const FULL = "########";
/** Character 0 a diagonal, character 1 a full block, the rest blank. */
const OPEN_CHARACTERS = [createMockCharacter(8, 8, "diagonal"), createMockCharacter(8, 8, "filled"), ...Array.from({ length: 6 }, () => createMockCharacter())];
const DIAGONAL = Array.from({ length: 8 }, (_, row) => Array.from({ length: 8 }, (_, col) => (row === col ? "#" : ".")).join(""));

beforeAll(() => {
  Object.defineProperty(globalThis, "ResizeObserver", {
    value: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    configurable: true,
    writable: true,
  });
  Element.prototype.scrollIntoView ??= () => {};
});

beforeEach(() => {
  installCanvas2D();
  searchParams = new URLSearchParams("id=open");
  store.sets = [
    createMockSerializedCharacterSet({ metadata: { id: "open", name: "Open set", manufacturer: "Acme" }, characters: OPEN_CHARACTERS }),
    createMockSerializedCharacterSet({ metadata: { id: "tall", name: "Tall", description: "8x16" }, config: { height: 16 }, characters: [createMockCharacter(8, 16, "filled"), createMockCharacter(8, 16, "diagonal")] }),
    createMockSerializedCharacterSet({ metadata: { id: "twin", name: "Twin" }, characters: OPEN_CHARACTERS }),
  ];
  store.saved = [];
  store.deleted = [];
  toasts.length = 0;
  push.mockReset();
  localStorage.clear();
});

afterEach(uninstallCanvas2D);

const result = <T,>(outcome: AgentResult) => (outcome.ok ? outcome.result : undefined) as T;
/** A character's rows, read back through the tool. */
const rowsOf = async (ctx: AgentContractContext, index: number) =>
  result<{ characters: { rows: string[] }[] }>(await ctx.call("charrom_read_characters", { indices: [index] })).characters[0]!.rows;
const opened = async (ctx: AgentContractContext) => result<{ characters: number; focused: number; selected: number[]; unsavedChanges: boolean }>(await ctx.call("charrom_get_set"));

runAgentContracts({
  surface: "/tools/character-rom-editor/edit",
  specs: EDIT_SPECS,
  render: () => (
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>
  ),
  snapshot: () => store.saved.length,
  callTimeoutMs: 20_000,
  cases: {
    charrom_get_set: [
      {
        name: "reads the open set's details, size, selection and view",
        input: {},
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: { id: "open", name: "Open set", manufacturer: "Acme", width: 8, height: 8, characters: 8, unsavedChanges: false, focused: 0, selected: [0], view: { zoom: 20, colors: "classic" } },
          }),
      },
    ],
    charrom_read_characters: [
      {
        name: "reads a run of characters as rows of # and .",
        input: { start: 0, count: 2 },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { total: 8, characters: [{ index: 0, rows: DIAGONAL }, { index: 1, rows: new Array(8).fill(FULL) }] } }),
      },
      {
        name: "stops a run at the set's end",
        input: { start: 6, count: 16 },
        assert: (outcome) => expect(result<{ characters: { index: number }[] }>(outcome).characters.map((entry) => entry.index)).toEqual([6, 7]),
      },
      {
        name: "refuses an index past the end",
        input: { indices: [8] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("0 to 7") } }),
      },
    ],
    charrom_select_characters: [
      {
        name: "selects the characters given, showing the first",
        input: { indices: [3, 1] },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { focused: 3, selected: [1, 3] } }),
      },
      {
        name: "moves to the last character, as End does",
        input: { move: "last" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { focused: 7, selected: [7] } }),
      },
      {
        name: "selects every character, as Select All does",
        input: { all: true },
        assert: (outcome) => expect(result<{ selected: number[] }>(outcome).selected).toEqual([0, 1, 2, 3, 4, 5, 6, 7]),
      },
      {
        name: "refuses two ways of selecting at once",
        input: { all: true, move: "next" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    charrom_set_characters: [
      {
        name: "draws characters from rows, as one undo step",
        input: { characters: [{ index: 2, rows: ["#.#.#.#.", ...new Array(7).fill(BLANK)] }, { index: 3, rows: new Array(8).fill("XXXXXXXX") }] },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { changed: [2, 3] } });
          expect((await rowsOf(ctx, 2))[0]).toBe("#.#.#.#.");
          expect(await rowsOf(ctx, 3)).toEqual(new Array(8).fill(FULL));
          expect((await opened(ctx)).unsavedChanges).toBe(true);
        },
      },
      {
        name: "refuses rows that do not fit the character, naming which",
        input: { characters: [{ index: 2, rows: ["#"] }] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: "Character 2: A character has 8 rows; 1 were given." } }),
      },
    ],
    charrom_transform_characters: [
      {
        name: "flips the characters named, which become the selection",
        input: { op: "flip-horizontal", indices: [0] },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { op: "flip-horizontal", characters: [0] } });
          expect((await rowsOf(ctx, 0))[0]).toBe(".......#");
        },
      },
      {
        name: "shifts without wrapping when asked, losing the pixels pushed off",
        input: { op: "shift-up", indices: [0], wrap: false },
        assert: async (_outcome, ctx) => expect(await rowsOf(ctx, 0)).toEqual([...DIAGONAL.slice(1), BLANK]),
      },
      {
        name: "inverts every selected character",
        input: { op: "invert", indices: [1, 2] },
        assert: async (_outcome, ctx) => {
          expect(await rowsOf(ctx, 1)).toEqual(new Array(8).fill(BLANK));
          expect(await rowsOf(ctx, 2)).toEqual(new Array(8).fill(FULL));
        },
      },
      {
        name: "refuses scale settings on another op",
        input: { op: "invert", scale: 2 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    charrom_edit_characters: [
      {
        name: "adds a blank character at the end and shows it",
        input: { op: "add" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { characters: 9, focused: 8, selected: [8] } }),
      },
      {
        name: "deletes the characters named, with the page's toast",
        input: { op: "delete", indices: [0, 1] },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { characters: 6 } });
          expect(toasts).toContain("2 characters deleted");
          expect(await rowsOf(ctx, 0)).toEqual(new Array(8).fill(BLANK));
        },
      },
      {
        name: "copies a character into each selected one",
        input: { op: "copy", from: 1, indices: [4, 5] },
        assert: async (_outcome, ctx) => {
          expect(await rowsOf(ctx, 4)).toEqual(new Array(8).fill(FULL));
          expect(await rowsOf(ctx, 5)).toEqual(new Array(8).fill(FULL));
        },
      },
      {
        name: "reorders the characters",
        input: { op: "reorder", order: [1, 0, 2, 3, 4, 5, 6, 7] },
        assert: async (_outcome, ctx) => {
          expect(await rowsOf(ctx, 0)).toEqual(new Array(8).fill(FULL));
          expect(await rowsOf(ctx, 1)).toEqual(DIAGONAL);
        },
      },
      {
        name: "refuses an order that leaves a character out",
        input: { op: "reorder", order: [1, 0] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        name: "refuses to delete every character",
        input: { op: "delete", indices: [0, 1, 2, 3, 4, 5, 6, 7] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    charrom_add_from_set: [
      {
        name: "adds another set's characters at the end, resized to fit",
        input: { set: "Tall", indices: [0], anchor: "tl" },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { added: 1, first: 8, characters: 9 } });
          expect(await rowsOf(ctx, 8)).toEqual(new Array(8).fill(FULL));
        },
      },
      {
        name: "says when the set has no such character",
        input: { set: "tall", indices: [5] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: '"Tall" has 2 characters; there is no 5.' } }),
      },
    ],
    charrom_paste_bytes: [
      {
        name: "adds characters from pasted bytes, with the page's toast",
        input: { text: "0x18, 0x24, 0x42, 0x7E, 0x42, 0x42, 0x42, 0x00" },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { added: 1, first: 8, detectedFormat: "hex", invalidValues: 0 } });
          expect((await rowsOf(ctx, 8))[3]).toBe(".######.");
          expect(toasts).toContain("Imported 1 character");
        },
      },
    ],
    charrom_resize_set: [
      {
        name: "resizes every character from the anchor",
        input: { width: 4, height: 4, anchor: "br" },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { width: 4, height: 4 } });
          expect(await rowsOf(ctx, 0)).toEqual(["#...", ".#..", "..#.", "...#"]);
        },
      },
    ],
    charrom_set_view: [
      {
        name: "zooms, changes colors and overlays another set",
        input: { zoom: 40, colors: "amber", overlay: "Twin", overlayMode: "side-by-side" },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { zoom: 40, colors: "amber", overlay: { name: "Twin", mode: "side-by-side" } } });
          expect(localStorage.getItem("retrostack-character-editor-color-preset")).toBe("amber");
        },
      },
      {
        name: "sets colors of its own, remembered as custom",
        input: { customColors: { foreground: "#ff0000", background: "#000000", grid: "#333333" } },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { colors: "custom" } }),
      },
      {
        name: "refuses the open set as its own overlay",
        input: { overlay: "open" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    charrom_preview_text: [
      {
        name: "sets text in the font, each character by its code",
        input: { text: "\u0000\u0001" },
        assert: (outcome) =>
          expect(outcome).toEqual({ ok: true, result: { lines: 1, rows: DIAGONAL.map((row) => row + FULL) } }),
      },
    ],
    charrom_find_similar: [
      {
        name: "ranks the other sets, an identical one first",
        input: { limit: 1 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { sets: [{ id: "twin", name: "Twin", match: 100 }] } }),
      },
    ],
    charrom_list_sets: [
      {
        name: "lists the library's sets to copy from or overlay",
        input: { search: "8x16" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { matched: 1, sets: [{ id: "tall", height: 16 }] } }),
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
