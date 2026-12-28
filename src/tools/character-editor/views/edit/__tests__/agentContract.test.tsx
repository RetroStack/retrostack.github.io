/**
 * The Character ROM Editor editor's agent tools, run against the real editor
 * page. The library hook is stood in for by a store of sets that keeps what
 * it is given; everything else, including the editor's history and the
 * snapshots and notes in (fake) IndexedDB, is real. Results are read back
 * through the tools themselves, as an agent would.
 *
 * Each test opens the set under an id of its own, so the snapshots and notes
 * one test stores are not there for the next.
 */
const push = jest.fn();
let openId = "open";
let searchParams = new URLSearchParams(`id=${openId}`);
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

const store = {
  sets: [] as SerializedCharacterSet[],
  saved: [] as CharacterSet[],
  /** The folder each save named, in the order of `saved`; undefined where it named none. */
  savedInto: [] as (string | undefined)[],
  deleted: [] as string[],
  pinToggled: [] as string[],
  refuseSaves: false,
};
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
  save: async (set: CharacterSet, where?: { folder?: string }) => {
    if (store.refuseSaves) throw new Error("The storage is full.");
    // As the file system does for a built-in set's file, which is read-only.
    if (set.metadata.isBuiltIn) throw new Error("READ_ONLY");
    store.saved.push(set);
    store.savedInto.push(where?.folder);
    return set.metadata.id;
  },
  deleteSet: async (id: string) => {
    store.deleted.push(id);
  },
  // A pin is the user's own mark on a file and no part of its content: it is kept beside a built-in too.
  togglePinned: async (id: string) => {
    store.pinToggled.push(id);
  },
};
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({ useCharacterLibrary: () => library }));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { act, fireEvent, screen, within } from "@testing-library/react";
import type { AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { EDIT_SPECS } from "@/tools/character-editor/lib/agent/editor/specs";
import { createMockCharacter, createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE } from "@/tools/character-editor/lib/storage/keys";
import { characterStorage } from "@/tools/character-editor/lib/storage/characterStorage";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import type { CharacterSet, SerializedCharacterSet } from "@/tools/character-editor/lib/types";
import { Page } from "@/tools/character-editor/views/edit/Page";

jest.setTimeout(30_000);

const BLANK = "........";
const FULL = "########";
/** Character 0 a diagonal, character 1 a full block, the rest blank. */
const OPEN_CHARACTERS = [createMockCharacter(8, 8, "diagonal"), createMockCharacter(8, 8, "filled"), ...Array.from({ length: 6 }, () => createMockCharacter())];
const DIAGONAL = Array.from({ length: 8 }, (_, row) => Array.from({ length: 8 }, (_, col) => (row === col ? "#" : ".")).join(""));

let tests = 0;
let noteId = "";
beforeEach(() => {
  installCanvas2D();
  openId = `open-${++tests}`;
  searchParams = new URLSearchParams(`id=${openId}`);
  store.sets = [
    createMockSerializedCharacterSet({ metadata: { id: openId, name: "Open set", manufacturer: "Acme" }, characters: OPEN_CHARACTERS }),
    createMockSerializedCharacterSet({ metadata: { id: "tall", name: "Tall", description: "8x16" }, config: { height: 16 }, characters: [createMockCharacter(8, 16, "filled"), createMockCharacter(8, 16, "diagonal")] }),
    createMockSerializedCharacterSet({ metadata: { id: "twin", name: "Twin" }, characters: OPEN_CHARACTERS }),
  ];
  if (expect.getState().currentTestName?.includes("built-in")) store.sets[0]!.metadata.isBuiltIn = true;
  store.saved = [];
  store.savedInto = [];
  store.deleted = [];
  store.pinToggled = [];
  store.refuseSaves = false;
  toasts.length = 0;
  push.mockReset();
  localStorage.clear();
});

/**
 * Notes are kept inside the stored set, in the Files storage, which gives a
 * set an id of its own; the notes tests open the set under that id.
 */
beforeEach(async () => {
  if (!/charrom_(list|set|delete)_notes?:/.test(expect.getState().currentTestName ?? "")) return;
  const stored = { ...store.sets[0]!, metadata: { ...store.sets[0]!.metadata, name: `Noted ${tests}` } };
  openId = await characterStorage.save(stored);
  store.sets[0] = { ...stored, metadata: { ...stored.metadata, id: openId } };
  searchParams = new URLSearchParams(`id=${openId}`);
});

afterEach(uninstallCanvas2D);

/** A character's rows, read back through the tool. */
const rowsOf = async (ctx: AgentContractContext, index: number) =>
  resultOf<{ characters: { rows: string[] }[] }>(await ctx.call("charrom_read_characters", { indices: [index] })).characters[0]!.rows;
const opened = async (ctx: AgentContractContext) =>
  resultOf<{ characters: number; width: number; height: number; focused: number; selected: number[]; unsavedChanges: boolean }>(await ctx.call("charrom_get_set"));

runAgentContracts({
  surface: "/tools/character-rom-editor/edit",
  specs: EDIT_SPECS,
  render: () => {
    // The recovery question is asked as the page opens, so its tests find the kept changes already there.
    if (expect.getState().currentTestName?.includes("charrom_recover_changes")) {
      const kept = createMockSerializedCharacterSet({ characters: [createMockCharacter(8, 8, "filled")] });
      localStorage.setItem(
        CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE,
        JSON.stringify({ entityId: openId, characterSetId: openId, binaryData: kept.binaryData, config: kept.config, selectedIndex: 0, timestamp: 1, isDirty: true }),
      );
    }
    return (
      <ToolProvider config={characterEditorConfig}>
        <Page />
      </ToolProvider>
    );
  },
  snapshot: () => ({ saved: store.saved.length, deleted: store.deleted.length, kept: localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE) !== null }),
  callTimeoutMs: 20_000,
  cases: {
    charrom_get_set: [
      {
        name: "reads the open set's details, size, selection and view",
        input: {},
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: { id: expect.stringMatching(/^open-/), name: "Open set", manufacturer: "Acme", width: 8, height: 8, characters: 8, unsavedChanges: false, focused: 0, selected: [0], view: { zoom: 20, colors: "classic" } },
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
        // Delete is bound twice: to the selected pixels while there are some, and to the
        // selected characters. The characters' binding came first and always won, so with
        // pixels selected Delete asked whether to delete the character.
        name: "reads the character after Delete has cleared its selected pixels, and nothing was asked about characters",
        input: { start: 0, count: 1 },
        arrange: async () => {
          const press = (key: string) =>
            act(() => {
              document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
            });
          press("q");
          const canvas = screen.getByTestId("editor-canvas").querySelector("canvas")!;
          // jsdom lays nothing out: the canvas is where it is drawn, one unit to the pixel.
          canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: canvas.width, bottom: canvas.height, width: canvas.width, height: canvas.height, x: 0, y: 0, toJSON: () => ({}) });
          // The middle of a pixel of the grid: twenty to a cell, with a line of one between.
          const at = (row: number, col: number) => ({ clientX: 1 + col * 21 + 10, clientY: 1 + row * 21 + 10, button: 0 });
          fireEvent.mouseDown(canvas, at(0, 0));
          fireEvent.mouseMove(canvas, at(1, 1));
          fireEvent.mouseUp(canvas, at(1, 1));
          press("Delete");
        },
        assert: (outcome) => {
          // The diagonal's first two pixels lay in the selection; the rest of it is as it was.
          expect(resultOf<{ characters: { rows: string[] }[] }>(outcome).characters[0]!.rows).toEqual([BLANK, BLANK, ...DIAGONAL.slice(2)]);
          expect(screen.queryByText("Delete Character?")).not.toBeInTheDocument();
          expect(resultOf<{ total: number }>(outcome).total).toBe(8);
        },
      },
      {
        // The strip above the canvas had one button, Dismiss: what a selection could be put to was keys only.
        name: "reads the character after the selection strip has inverted, filled and cleared its pixels, each a step that undo takes back",
        input: { start: 0, count: 1 },
        arrange: async ({ call }) => {
          act(() => {
            document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "q", bubbles: true, cancelable: true }));
          });
          const canvas = screen.getByTestId("editor-canvas").querySelector("canvas")!;
          canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: canvas.width, bottom: canvas.height, width: canvas.width, height: canvas.height, x: 0, y: 0, toJSON: () => ({}) });
          const at = (row: number, col: number) => ({ clientX: 1 + col * 21 + 10, clientY: 1 + row * 21 + 10, button: 0 });
          fireEvent.mouseDown(canvas, at(0, 0));
          fireEvent.mouseMove(canvas, at(1, 1));
          fireEvent.mouseUp(canvas, at(1, 1));
          const strip = within(screen.getByRole("toolbar", { name: "Selection" }));
          const rows = async () => resultOf<{ characters: { rows: string[] }[] }>(await call("charrom_read_characters", { start: 0, count: 1 })).characters[0]!.rows.slice(0, 2);
          const press = (name: string) => act(() => void fireEvent.click(strip.getByRole("button", { name })));

          // The diagonal's first two pixels are in the square: (0,0) and (1,1).
          press("Invert");
          expect(await rows()).toEqual([".#......", "#......."]);
          press("Fill");
          expect(await rows()).toEqual(["##......", "##......"]);
          press("Clear");
          expect(await rows()).toEqual([BLANK, BLANK]);
          // Cut what is there, and put it back: nothing to paste until then.
          expect(await call("charrom_move_history", { action: "undo" })).toMatchObject({ ok: true });
          expect(await rows()).toEqual(["##......", "##......"]);
          expect(strip.getByRole("button", { name: "Paste" })).toBeDisabled();
          press("Cut");
          expect(await rows()).toEqual([BLANK, BLANK]);
          press("Paste");
          expect(await rows()).toEqual(["##......", "##......"]);
          // Five steps were made and one taken back: invert, fill, cut, paste remain. Undo them all.
          for (let step = 0; step < 4; step++) expect(await call("charrom_move_history", { action: "undo" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => expect(resultOf<{ characters: { rows: string[] }[] }>(outcome).characters[0]!.rows).toEqual(DIAGONAL),
      },
      {
        name: "stops a run at the set's end",
        input: { start: 6, count: 16 },
        assert: (outcome) => expect(resultOf<{ characters: { index: number }[] }>(outcome).characters.map((entry) => entry.index)).toEqual([6, 7]),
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
        assert: (outcome) => expect(resultOf<{ selected: number[] }>(outcome).selected).toEqual([0, 1, 2, 3, 4, 5, 6, 7]),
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
          await ctx.call("charrom_move_history", { action: "undo" });
          expect(await rowsOf(ctx, 2)).toEqual(new Array(8).fill(BLANK));
          expect(await rowsOf(ctx, 3)).toEqual(new Array(8).fill(BLANK));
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
        name: "copies a character into each selected one, as one undo step",
        input: { op: "copy", from: 1, indices: [4, 5] },
        assert: async (_outcome, ctx) => {
          expect(await rowsOf(ctx, 4)).toEqual(new Array(8).fill(FULL));
          expect(await rowsOf(ctx, 5)).toEqual(new Array(8).fill(FULL));
          // One undo takes the whole copy back. It used to be a step per target.
          expect(await ctx.call("charrom_move_history", { action: "undo" })).toMatchObject({ ok: true });
          expect(await rowsOf(ctx, 4)).toEqual(new Array(8).fill(BLANK));
          expect(await rowsOf(ctx, 5)).toEqual(new Array(8).fill(BLANK));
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
      {
        // The set is 8 x 8. A character of sixteen rows was added as it came, and Save kept its first eight without a word.
        name: "fits characters of another size to the set, from the top left",
        input: { text: "0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00", height: 16 },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { added: 1, first: 8 } });
          expect(await rowsOf(ctx, 8)).toEqual(new Array(8).fill(FULL));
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
          // The strip over the canvas says which of its three modes holds, where it only colored it.
          expect(screen.getByRole("button", { name: "Side" })).toHaveAttribute("aria-pressed", "true");
          expect(screen.getByRole("button", { name: "1:1" })).toHaveAttribute("aria-pressed", "false");
          expect(screen.getByRole("button", { name: "Stretch" })).toHaveAttribute("aria-pressed", "false");
        },
      },
      {
        name: "sets colors of its own, remembered as custom",
        input: { customColors: { foreground: "#ff0000", background: "#000000", grid: "#333333" } },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { colors: "custom" } }),
      },
      {
        name: "refuses the open set as its own overlay",
        input: { overlay: "Open set" },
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
    charrom_save_set: [
      {
        name: "saves the changes to the library, with the page's toast",
        input: {},
        arrange: async (ctx) => {
          await ctx.call("charrom_transform_characters", { op: "invert", indices: [7] });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { name: "Open set", unsavedChanges: false } });
          expect(store.saved).toHaveLength(1);
          expect(store.saved[0]!.characters[7]!.pixels.every((row) => row.every(Boolean))).toBe(true);
          expect(toasts).toContain('Saved "Open set"');
          expect((await opened(ctx)).unsavedChanges).toBe(false);
        },
      },
      {
        name: "answers failed, and stays unsaved, when the library refuses the save",
        input: {},
        arrange: async (ctx) => {
          await ctx.call("charrom_transform_characters", { op: "invert", indices: [7] });
          store.refuseSaves = true;
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "failed" } });
          expect((await opened(ctx)).unsavedChanges).toBe(true);
        },
      },
      {
        name: "refuses a built-in set, which saves only as a copy",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    charrom_save_set_as: [
      {
        name: "answers failed when the library refuses the copy: the browser can do it, the write did not land",
        input: { name: "Agent copy" },
        arrange: () => {
          store.refuseSaves = true;
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "failed" } });
          expect(store.saved).toEqual([]);
          expect(push).not.toHaveBeenCalled();
        },
      },
      {
        name: "saves the characters as a new set and opens it",
        input: { name: "Agent copy" },
        assert: (outcome) => {
          const copy = store.saved[0]!;
          expect(copy.metadata).toMatchObject({ name: "Agent copy", origin: "copied", copiedFromId: openId });
          expect(outcome).toEqual({ ok: true, result: { id: copy.metadata.id, name: "Agent copy", navigatingTo: `/tools/character-rom-editor/edit?id=${copy.metadata.id}` } });
        },
      },
      {
        // Save As asks where, as its dialog does: every copy went into the one folder.
        name: "saves the copy into the folder it is given, and remembers that folder",
        input: { name: "Agent copy", folder: "/Character ROMs/" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Agent copy" } });
          expect(store.savedInto).toEqual(["/Character ROMs"]);
          expect(localStorage.getItem("retrostack-vfs-last-folder-character-editor")).toBe("/Character ROMs");
        },
      },
      {
        name: "refuses a folder that is not in Files, and saves nothing",
        input: { name: "Agent copy", folder: "/Nowhere" },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "not-found", message: 'There is no folder "/Nowhere" in Files.' } });
          expect(store.saved).toEqual([]);
          expect(push).not.toHaveBeenCalled();
        },
      },
    ],
    charrom_update_set: [
      {
        name: "changes the open set's details, as Edit Metadata does",
        input: { id: "Open set", system: "Model I", tags: ["agent"] },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { system: "Model I", tags: ["agent"], name: "Open set" } });
          expect(store.saved[0]!.metadata).toMatchObject({ system: "Model I", tags: ["agent"] });
          expect(toasts).toContain("Metadata updated");
        },
      },
      {
        name: "refuses another set, which the library changes",
        input: { id: "tall", name: "Mine" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
      {
        // The pin went the way of every other detail, through a save of the whole set, which a built-in refuses.
        name: "pins a built-in set, whose details cannot be changed but whose pin is the user's",
        input: { id: "Open set", pinned: true },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { isPinned: true, name: "Open set" } });
          expect(store.pinToggled).toEqual([openId]);
          expect(store.saved).toEqual([]);
          expect(toasts.filter((message) => message.startsWith("error"))).toEqual([]);
        },
      },
      {
        name: "leaves a built-in set's pin alone when it is asked for the pin it has",
        input: { id: "Open set", pinned: false },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { isPinned: false } });
          expect(store.pinToggled).toEqual([]);
        },
      },
      {
        name: "refuses to change a built-in set's other details",
        input: { id: "Open set", system: "Model I" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(store.pinToggled).toEqual([]);
        },
      },
    ],
    charrom_duplicate_set: [
      {
        name: "duplicates the open set with its changes, without leaving when asked",
        input: { id: "Open set", open: false },
        assert: (outcome) => {
          // Named as the library names a duplicate: "(Copy)". The editor wrote "(copy)".
          expect(store.saved[0]!.metadata.name).toBe("Open set (Copy)");
          expect(outcome).toEqual({ ok: true, result: { id: store.saved[0]!.metadata.id } });
        },
      },
    ],
    charrom_delete_sets: [
      {
        name: "deletes the open set once the user confirms, and goes to the library",
        input: { ids: ["Open set"] },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { deleted: [openId], navigatingTo: "/tools/character-rom-editor/" } });
          expect(store.deleted).toEqual([openId]);
        },
      },
    ],
    charrom_open_set: [
      {
        name: "opens the set in the ROM Export wizard, as Export does",
        input: { ids: ["Open set"], in: "export" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: `/tools/rom-export?ids=${openId}&source=character-rom-editor` } }),
      },
      {
        // The editor has Open Set now. An agent had to go by way of the library.
        name: "opens another set of the library's in the editor, as Open Set does",
        input: { ids: ["Tall"], in: "editor" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { id: "tall", name: "Tall", navigatingTo: "/tools/character-rom-editor/edit?id=tall" } }),
      },
      {
        name: "has nothing to open for the set that is open already",
        input: { ids: ["Open set"], in: "editor" },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: '"Open set" is already open here.' } });
          expect(push).not.toHaveBeenCalled();
        },
      },
      {
        name: "opens one set, and exports only the one that is open",
        input: { ids: ["Tall", "Twin"], in: "editor" },
        assert: (outcome) => expect(outcome).toEqual({ ok: false, error: { code: "invalid-input", message: "The editor opens one set at a time." } }),
      },
    ],
    charrom_reset_set: [
      {
        name: "goes back to the set as last saved, once the user confirms",
        input: {},
        arrange: async (ctx) => {
          await ctx.call("charrom_transform_characters", { op: "fill", indices: [7] });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { characters: 8, unsavedChanges: false } });
          expect(await rowsOf(ctx, 7)).toEqual(new Array(8).fill(BLANK));
          // A confirmed action that was carried out is a success, as it is in the Binary ROM Editor. It was an info toast.
          expect(toasts).toContain("Changes discarded");
        },
      },
      {
        name: "does nothing, and asks nothing, on a set with no unsaved changes: its history stays",
        // The page's own Reset is disabled then. The call asked about
        // changes there were none of, and went on to drop the undo history.
        input: {},
        confirm: false,
        arrange: async (ctx) => {
          await ctx.call("charrom_transform_characters", { op: "fill", indices: [7] });
          expect(await ctx.call("charrom_save_set")).toMatchObject({ ok: true });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { characters: 8, unsavedChanges: false } });
          expect(ctx.asked).toEqual([]);
          expect(await rowsOf(ctx, 7)).toEqual(new Array(8).fill(FULL));
          expect(await ctx.call("charrom_get_history")).toMatchObject({ ok: true, result: { canUndo: true } });
        },
      },
    ],
    charrom_get_history: [
      {
        name: "lists the history, oldest first",
        input: {},
        arrange: async (ctx) => {
          await ctx.call("charrom_transform_characters", { op: "invert", indices: [7] });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { current: 1, canUndo: true, canRedo: false, steps: [{ index: 0 }, { index: 1 }] } }),
      },
    ],
    charrom_move_history: [
      {
        name: "undoes and redoes a change",
        input: { action: "redo" },
        arrange: async (ctx) => {
          await ctx.call("charrom_transform_characters", { op: "fill", indices: [7] });
          await ctx.call("charrom_move_history", { action: "undo" });
        },
        assert: async (outcome, ctx) => {
          // Where the editor stands after the move, and how many characters the set has there.
          expect(outcome).toMatchObject({ ok: true, result: { current: 1, characters: 8 } });
          expect(await rowsOf(ctx, 7)).toEqual(new Array(8).fill(FULL));
        },
      },
      {
        name: "says when there is nothing to undo",
        input: { action: "undo" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    charrom_clear_history: [
      {
        name: "clears the history, keeping the characters",
        input: {},
        arrange: async (ctx) => {
          await ctx.call("charrom_transform_characters", { op: "fill", indices: [7] });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { steps: 1 } });
          expect(await rowsOf(ctx, 7)).toEqual(new Array(8).fill(FULL));
          expect(toasts).toContain("History cleared");
        },
      },
      {
        name: "asks nothing when there is no history to lose",
        input: {},
        confirm: false,
        assert: (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { steps: 1 } });
          expect(ctx.asked).toEqual([]);
        },
      },
    ],
    charrom_list_snapshots: [
      {
        name: "lists the snapshots saved",
        input: {},
        arrange: async (ctx) => {
          await ctx.call("charrom_create_snapshot", { name: "Before" });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { max: 10, snapshots: [{ name: "Before", characters: 8, width: 8, height: 8 }] } }),
      },
    ],
    charrom_create_snapshot: [
      {
        name: "saves the characters as a snapshot, with the page's toast",
        input: { name: "Clean" },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: expect.any(String), name: "Clean" } });
          expect(toasts).toContain("Snapshot saved");
        },
      },
    ],
    charrom_restore_snapshot: [
      {
        // It used to replace the history too, and asked first because undo
        // could not bring the characters back. It is one step now.
        name: "puts every character back as one undo step, without asking, and leaves the set unsaved",
        input: { id: "Clean" },
        confirm: false,
        arrange: async (ctx) => {
          await ctx.call("charrom_create_snapshot", { name: "Clean" });
          await ctx.call("charrom_transform_characters", { op: "fill", indices: [6, 7] });
          await ctx.call("charrom_save_set");
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { restored: "Clean", characters: 8 } });
          expect(await rowsOf(ctx, 7)).toEqual(new Array(8).fill(BLANK));
          expect(toasts).toContain("Restored: Clean. Not saved yet.");
          // What is on screen is no longer what was saved.
          expect((await opened(ctx)).unsavedChanges).toBe(true);

          expect(await ctx.call("charrom_move_history", { action: "undo" })).toMatchObject({ ok: true });
          expect(await rowsOf(ctx, 7)).toEqual(new Array(8).fill(FULL));
          expect((await opened(ctx)).unsavedChanges).toBe(false);
        },
      },
      {
        // The snapshot keeps the size the set had when it was taken. Its
        // characters used to go into the resized set at their old size.
        name: "puts the set back at the snapshot's own size after a resize",
        input: { id: "Clean" },
        confirm: false,
        arrange: async (ctx) => {
          await ctx.call("charrom_create_snapshot", { name: "Clean" });
          await ctx.call("charrom_resize_set", { width: 8, height: 16, anchor: "tl" });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { restored: "Clean", characters: 8 } });
          expect(await opened(ctx)).toMatchObject({ width: 8, height: 8 });
          expect(await rowsOf(ctx, 0)).toEqual(DIAGONAL);
        },
      },
      {
        name: "resizes the characters named to the set as it is now, and says so",
        input: { id: "Clean", indices: [1] },
        confirm: false,
        arrange: async (ctx) => {
          await ctx.call("charrom_create_snapshot", { name: "Clean" });
          await ctx.call("charrom_resize_set", { width: 8, height: 16, anchor: "tl" });
          await ctx.call("charrom_transform_characters", { op: "clear", indices: [1] });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { restored: "Clean", characters: 1, resizedFrom: "8x8" } });
          expect(await opened(ctx)).toMatchObject({ width: 8, height: 16 });
          // The block the snapshot had, in the top half of a character that is 16 rows now.
          expect(await rowsOf(ctx, 1)).toEqual([...new Array(8).fill(FULL), ...new Array(8).fill(BLANK)]);
          expect(toasts.some((message) => /resized from 8x8/i.test(message))).toBe(true);
        },
      },
      {
        name: "counts only the characters the set still has room for",
        input: { id: "Clean", indices: [1, 7] },
        confirm: false,
        arrange: async (ctx) => {
          await ctx.call("charrom_create_snapshot", { name: "Clean" });
          await ctx.call("charrom_edit_characters", { op: "delete", indices: [6, 7] });
          await ctx.call("charrom_transform_characters", { op: "clear", indices: [1] });
        },
        assert: async (outcome, ctx) => {
          // The set has six characters now; the snapshot's eighth has nowhere to go.
          expect(outcome).toEqual({ ok: true, result: { restored: "Clean", characters: 1, skipped: 1 } });
          expect(await rowsOf(ctx, 1)).toEqual(new Array(8).fill(FULL));
          expect((await opened(ctx)).characters).toBe(6);
        },
      },
      {
        name: "puts back only the characters named, as one undo step, without asking",
        input: { id: "Clean", indices: [7] },
        confirm: false,
        arrange: async (ctx) => {
          await ctx.call("charrom_create_snapshot", { name: "Clean" });
          await ctx.call("charrom_transform_characters", { op: "fill", indices: [6, 7] });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { restored: "Clean", characters: 1 } });
          expect(await rowsOf(ctx, 7)).toEqual(new Array(8).fill(BLANK));
          expect(await rowsOf(ctx, 6)).toEqual(new Array(8).fill(FULL));
        },
      },
    ],
    charrom_rename_snapshot: [
      {
        name: "renames a snapshot",
        input: { id: "Before", name: "After" },
        arrange: async (ctx) => {
          await ctx.call("charrom_create_snapshot", { name: "Before" });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "After" } });
          expect(resultOf<{ snapshots: { name: string }[] }>(await ctx.call("charrom_list_snapshots")).snapshots.map((entry) => entry.name)).toEqual(["After"]);
        },
      },
    ],
    charrom_delete_snapshot: [
      {
        name: "deletes a snapshot once the user confirms",
        input: { id: "Before" },
        arrange: async (ctx) => {
          await ctx.call("charrom_create_snapshot", { name: "Before" });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true });
          expect(resultOf<{ snapshots: unknown[] }>(await ctx.call("charrom_list_snapshots")).snapshots).toEqual([]);
          expect(toasts).toContain("Snapshot deleted");
        },
      },
    ],
    charrom_list_notes: [
      {
        name: "lists the set's notes",
        input: {},
        arrange: async (ctx) => {
          await ctx.call("charrom_set_note", { text: "Check the 0" });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { notes: [{ text: "Check the 0" }] } }),
      },
    ],
    charrom_set_note: [
      {
        name: "adds a note, then changes it",
        input: { text: " First " },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { id: expect.any(String), text: "First" } });
          const { id } = resultOf<{ id: string }>(outcome);
          expect(await ctx.call("charrom_set_note", { id, text: "Second" })).toEqual({ ok: true, result: { id, text: "Second" } });
          expect(resultOf<{ notes: { text: string }[] }>(await ctx.call("charrom_list_notes")).notes.map((entry) => entry.text)).toEqual(["Second"]);
        },
      },
    ],
    charrom_delete_note: [
      {
        name: "deletes a note once the user confirms",
        // The note's id is known only once arrange has added it.
        input: {
          get id() {
            return noteId;
          },
        },
        arrange: async (ctx) => {
          const { id } = resultOf<{ id: string }>(await ctx.call("charrom_set_note", { text: "Gone soon" }));
          noteId = id;
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true });
          expect(resultOf<{ notes: unknown[] }>(await ctx.call("charrom_list_notes")).notes).toEqual([]);
        },
      },
    ],
    charrom_share_set: [
      {
        name: "makes a link the Shared page reads back",
        input: {},
        assert: (outcome) => {
          const { url } = resultOf<{ url: string }>(outcome);
          expect(url).toMatch(/\/tools\/character-rom-editor\/shared#/);
          const decoded = jest.requireActual("@/tools/character-editor/lib/storage/sharing").decodeCharacterSet(url.split("#")[1]!);
          expect(decoded).toMatchObject({ name: "Open set", characters: OPEN_CHARACTERS });
        },
      },
    ],
    charrom_recover_changes: [
      {
        name: "discards them once the user confirms",
        input: { action: "discard" },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { action: "discard", characters: 8 } });
          expect(localStorage.getItem(CHARACTER_EDITOR_STORAGE_KEY_AUTOSAVE)).toBeNull();
          expect(await ctx.call("charrom_recover_changes", { action: "recover" })).toMatchObject({ ok: false, error: { code: "conflict" } });
        },
      },
      {
        name: "recovers the changes kept from an earlier visit",
        input: { action: "recover" },
        confirm: false,
        assert: async (outcome, ctx) => {
          // Recovered work is in no store yet: Save is on offer and leaving warns.
          expect(outcome).toEqual({ ok: true, result: { action: "recover", characters: 1, unsavedChanges: true } });
          expect(await rowsOf(ctx, 0)).toEqual(new Array(8).fill(FULL));
          expect(toasts).toContain("Changes recovered. They are not saved yet.");
        },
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
