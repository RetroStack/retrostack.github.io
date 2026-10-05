/**
 * The editor page's agent tools, run against the real page: the editor, the
 * grid, the search, the bookmarks and the panels. The library is stood in
 * for with stable functions, as in the page's own test; the document is 64
 * bytes counting up from 0x00, with "HELLO" at 0x20.
 */
// Stable, as the real hooks' are: the page reloads its document when the params, the toast or the library change.
const push = jest.fn();
const searchParams = new URLSearchParams("id=doc-1");
jest.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
  usePathname: () => "/tools/binary-rom-editor/edit",
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

const toasts: string[] = [];
const toast = {
  showToast: (message: string, kind = "info") => toasts.push(kind === "success" ? message : `${kind}: ${message}`),
  success: (message: string) => toasts.push(message),
  error: (message: string) => toasts.push(`error: ${message}`),
  info: jest.fn(),
  warning: jest.fn(),
};
jest.mock("@/core/components/toast/useToast", () => ({ useToast: () => toast }));

const library = {
  getById: async (id: string) => (id === "doc-1" ? fixture() : null),
  loadCharacterRom: async () => null,
  save: jest.fn(),
  saveAs: jest.fn(async () => "new-doc-id"),
  deleteDocument: jest.fn(),
  nameExists: jest.fn(async () => false),
};
jest.mock("@/tools/binary-editor/hooks/useBinaryLibrary", () => ({ useBinaryLibrary: () => library }));

import { screen, waitFor, within } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { getCharacterEditorNavData } from "@/core/lib/rom/handoff";
import { EDIT_SPECS } from "@/tools/binary-editor/lib/agent/editor/specs";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";
import { createDocumentFromFile } from "@/tools/binary-editor/lib/types";
import { Page } from "@/tools/binary-editor/views/edit/Page";

jest.setTimeout(60_000);

function fixture() {
  const bytes = new Uint8Array(64).map((_, i) => i);
  bytes.set([0x48, 0x45, 0x4c, 0x4c, 0x4f], 0x20);
  const doc = createDocumentFromFile(new File([bytes], "boot.rom"), bytes);
  return { ...doc, id: "doc-1", name: "Boot", metadata: { ...doc.metadata, id: "doc-1", name: "Boot", manufacturer: "Acme" } };
}

/** 256 glyphs of 8x8, blank top and bottom rows: the shape the detection tests use for a font. */
const fontBytes = () => new Uint8Array(2048).map((_, i) => (i % 8 === 0 || i % 8 === 7 ? 0x00 : 0x3c));

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverStub, configurable: true, writable: true });
  // The search results panel scrolls the current match into view; jsdom has no layout to scroll.
  Element.prototype.scrollIntoView = () => {};
});

beforeEach(() => {
  toasts.length = 0;
  push.mockReset();
  sessionStorage.clear();
});

const result = <T,>(outcome: AgentResult) => (outcome.ok ? outcome.result : undefined) as T;
const bytesAt = async ({ call }: AgentContractContext, offset: number, length: number) => result<{ hex: string }>(await call("binrom_read_bytes", { offset, length })).hex;
const selecting =
  (start: number, end: number) =>
  async ({ call }: AgentContractContext) => {
    expect(await call("binrom_select_bytes", { start, end })).toMatchObject({ ok: true });
  };
const bookmarking =
  (...offsets: number[]) =>
  async ({ call }: AgentContractContext) => {
    for (const offset of offsets) expect(await call("binrom_set_bookmark", { offset })).toMatchObject({ ok: true });
  };

runAgentContracts({
  surface: "/tools/binary-rom-editor/edit",
  specs: EDIT_SPECS,
  render: () => (
    <ToolProvider config={binaryEditorConfig}>
      <Page />
    </ToolProvider>
  ),
  // The bookmarks panel's rows: what a declined removal must leave.
  snapshot: () => screen.queryAllByText(/^Bookmark at/).length,
  callTimeoutMs: 30_000,
  cases: {
    binrom_get_document: [
      {
        name: "reads the document, with no unsaved changes, the cursor at the start and nothing selected",
        input: {},
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: { id: "doc-1", name: "Boot", size: 64, unsavedChanges: false, manufacturer: "Acme", cursor: 0, selection: null, undo: 0, displayMode: "hex" },
          }),
      },
    ],
    binrom_read_bytes: [
      {
        name: "reads bytes as hex and printable text",
        input: { offset: 0x1f, length: 7 },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { offset: 0x1f, length: 7, hex: "1F 48 45 4C 4C 4F 25", text: ".HELLO%" } }),
      },
      {
        name: "refuses an offset past the end",
        input: { offset: 64 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("64 bytes") } }),
      },
    ],
    binrom_write_bytes: [
      {
        name: "overwrites bytes as one undoable step, and the page shows the change",
        input: { offset: 2, hex: "aa bb" },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { offset: 2, length: 2 } });
          expect(await bytesAt(ctx, 0, 5)).toBe("00 01 AA BB 04");
          expect(result<{ unsavedChanges: boolean; undo: number }>(await ctx.call("binrom_get_document"))).toMatchObject({ unsavedChanges: true, undo: 1 });
          expect(await within(screen.getByTestId("editor-status-bar")).findByText("Modified")).toBeInTheDocument();
        },
      },
      {
        name: "refuses bytes that would run past the end",
        input: { offset: 63, hex: "01 02" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    binrom_set_cursor: [
      {
        name: "goes to an offset, as Go To Offset does",
        input: { offset: 0x30 },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { cursor: 0x30, selection: null } }),
      },
      {
        name: "goes to the end",
        input: { to: "end" },
        assert: (outcome) => expect(result<{ cursor: number }>(outcome).cursor).toBe(63),
      },
      {
        name: "goes to the next bookmark",
        input: { to: "next-bookmark" },
        arrange: bookmarking(0x10, 0x20),
        assert: (outcome) => expect(result<{ cursor: number }>(outcome).cursor).toBe(0x10),
      },
    ],
    binrom_select_bytes: [
      {
        name: "selects a range, and the status bar reads it",
        input: { start: 4, end: 7 },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { selection: { start: 4, end: 7, length: 4 } } });
          expect(await screen.findByText("Selected:")).toBeInTheDocument();
        },
      },
      {
        name: "selects everything",
        input: { all: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { selection: { start: 0, end: 63, length: 64 } } }),
      },
      {
        name: "refuses two ways at once",
        input: { all: true, none: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    binrom_copy_bytes: [
      {
        name: "returns the selection as Copy's hex text",
        input: {},
        arrange: selecting(0x20, 0x24),
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { length: 5, hex: "48 45 4C 4C 4F" } }),
      },
      {
        name: "says nothing is selected",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    binrom_cut_bytes: [
      {
        name: "removes the selection and returns it, and undo puts it back",
        input: {},
        arrange: selecting(0, 1),
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { length: 2, hex: "00 01", size: 62 } });
          expect(await ctx.call("binrom_read_bytes", { offset: 0, length: 2 })).toMatchObject({ result: { hex: "02 03" } });
        },
      },
    ],
    binrom_paste_bytes: [
      {
        name: "pastes hex over the bytes at the cursor, as Paste does",
        input: { text: "DE AD" },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { length: 2, size: 64, selection: { start: 0, end: 1 } } });
          expect(await bytesAt(ctx, 0, 3)).toBe("DE AD 02");
        },
      },
      {
        name: "stops at the end of the document, saying how much did not fit",
        input: { text: "01 02 03" },
        arrange: async ({ call }) => {
          await call("binrom_set_cursor", { to: "end" });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { length: 1, droppedPastEnd: 2, size: 64 } }),
      },
      {
        name: "replaces the selection with text's characters, resizing the document",
        input: { text: "Hi" },
        arrange: selecting(0x20, 0x24),
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { length: 2, size: 61 } });
          expect(await bytesAt(ctx, 0x20, 2)).toBe("48 69");
        },
      },
    ],
    binrom_search_bytes: [
      {
        name: "finds text and selects the first match, as Search does",
        input: { pattern: "HELLO", type: "text" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { matches: 1, current: 0, offsets: [0x20], selection: { start: 0x20, end: 0x24 } } }),
      },
      {
        name: "finds hex with a wildcard",
        input: { pattern: "4C ?? 25", type: "wildcard" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { matches: 1, offsets: [0x23] } }),
      },
      {
        name: "refuses a pattern that is not hex",
        input: { pattern: "XYZ" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    binrom_set_search_view: [
      {
        name: "steps to the next match",
        input: { step: "next" },
        arrange: async ({ call }) => {
          // "LL" in "HELLO": two matches.
          expect(await call("binrom_search_bytes", { pattern: "4C" })).toMatchObject({ ok: true, result: { matches: 2 } });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { current: 1, matches: 2, cursor: 0x23 } }),
      },
      {
        name: "says there is nothing to move through before a search",
        input: { step: "next" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("binrom_search_bytes") } }),
      },
    ],
    binrom_list_bookmarks: [
      {
        name: "lists the bookmarks in offset order",
        input: {},
        arrange: bookmarking(0x30, 0x10),
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: true,
            result: {
              bookmarks: [
                { offset: 0x10, name: "Bookmark at 0x10", color: "pink" },
                { offset: 0x30, name: "Bookmark at 0x30", color: "pink" },
              ],
            },
          }),
      },
    ],
    binrom_set_bookmark: [
      {
        name: "bookmarks an offset with a name and colour, and the panel lists it",
        input: { offset: 0x20, name: "Greeting", color: "cyan", note: "The banner" },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { offset: 0x20, name: "Greeting", color: "cyan", note: "The banner" } });
          expect(await screen.findByText("Greeting")).toBeInTheDocument();
        },
      },
      {
        name: "renames the bookmark already at an offset",
        input: { offset: 0x10, name: "Vectors" },
        arrange: bookmarking(0x10),
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { offset: 0x10, name: "Vectors" } });
          expect(result<{ bookmarks: unknown[] }>(await call("binrom_list_bookmarks")).bookmarks).toHaveLength(1);
        },
      },
    ],
    binrom_remove_bookmarks: [
      {
        name: "removes a bookmark once the user confirms",
        input: { offsets: [0x10] },
        arrange: bookmarking(0x10, 0x20),
        assert: async (outcome, { call }) => {
          expect(outcome).toEqual({ ok: true, result: { removed: 1 } });
          expect(result<{ bookmarks: { offset: number }[] }>(await call("binrom_list_bookmarks")).bookmarks.map((b) => b.offset)).toEqual([0x20]);
        },
      },
      {
        name: "says there is no bookmark at an offset, without asking",
        input: { offsets: [0x11] },
        confirm: false,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    binrom_inspect_bytes: [
      {
        name: "reads the bytes at an offset as the Data Inspector shows them",
        input: { offset: 0x20 },
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: { offset: 0x20, available: 32, endian: "little", values: { "Unsigned 8-bit": "72", "Unsigned 16-bit": "17736", ASCII: "HELLO%&'()*+,-./" } },
          }),
      },
    ],
    binrom_get_checksums: [
      {
        name: "calculates the File Info panel's checksums",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { size: 64, crc32: expect.stringMatching(/^[0-9A-F]{8}$/), sha256: expect.stringMatching(/^[0-9A-F]{64}$/) } }),
      },
    ],
    binrom_find_character_roms: [
      {
        name: "finds no character ROM in a counting ramp",
        input: {},
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { regions: [] } }),
      },
      {
        name: "finds the font pasted into it",
        input: {},
        arrange: async ({ call }) => {
          await call("binrom_select_bytes", { all: true });
          expect(await call("binrom_paste_bytes", { text: Buffer.from(fontBytes()).toString("hex") })).toMatchObject({ ok: true, result: { size: 2048 } });
        },
        assert: (outcome) => expect(result<{ regions: { width: number; height: number }[] }>(outcome).regions[0]).toMatchObject({ width: 8, height: 8 }),
      },
    ],
    binrom_open_character_rom: [
      {
        name: "hands a detected region to the Character ROM Editor, as the region's button does",
        input: { region: 0 },
        arrange: async ({ call }) => {
          await call("binrom_select_bytes", { all: true });
          await call("binrom_paste_bytes", { text: Buffer.from(fontBytes()).toString("hex") });
        },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { navigatingTo: expect.stringContaining("/tools/character-rom-editor/") } });
          expect(getCharacterEditorNavData()).toMatchObject({ width: 8, height: 8, sourceOffset: 0 });
          await waitFor(() => expect(push).toHaveBeenCalled());
        },
      },
      {
        name: "refuses a region that was not found",
        input: { region: 0 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    binrom_set_view: [
      {
        name: "shows the bytes in binary, as the header's selector does",
        input: { mode: "binary" },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { mode: "binary", bookmarkSort: "offset" } });
          expect(await screen.findAllByText("00000000")).not.toHaveLength(0);
        },
      },
      {
        name: "orders the bookmarks by name",
        input: { bookmarkSort: "name" },
        arrange: async ({ call }) => {
          await call("binrom_set_bookmark", { offset: 0x10, name: "Zeta" });
          await call("binrom_set_bookmark", { offset: 0x20, name: "Alpha" });
        },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { bookmarkSort: "name" } });
          expect(result<{ bookmarks: { name: string }[] }>(await call("binrom_list_bookmarks")).bookmarks.map((b) => b.name)).toEqual(["Alpha", "Zeta"]);
        },
      },
    ],
    binrom_go_to: [
      {
        name: "goes to the Import page",
        input: { page: "import" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/import/" } }),
      },
    ],
  },
});
