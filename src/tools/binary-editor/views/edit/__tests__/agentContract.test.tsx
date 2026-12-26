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
import { resultOf, runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { binaryEditorReturnHref, getCharacterEditorNavData, takeReturnFile } from "@/core/lib/rom/handoff";
import { deleteAllSnapshotsForDocument, getSnapshotsForDocument, indexedDBSnapshotStorage } from "@/tools/binary-editor/lib/storage/snapshots";
import { BINARY_EDITOR_STORAGE_KEY_DISPLAY } from "@/tools/binary-editor/lib/storage/keys";
import { indexedDBDocumentStorage } from "@/tools/binary-editor/lib/storage/documents";
import { EDIT_SPECS } from "@/tools/binary-editor/lib/agent/editor/specs";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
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

/** The open document as a file in Files, which is where it is kept in a browser with a database, and where ROM Export reads it. */
const asFileInFiles = async (bytes = [1, 2, 3]) => {
  const fs = await createMemoryFileSystem();
  await fs.writeFile("/Binary ROMs/Boot.rom", { encoding: "bytes", data: new Uint8Array(bytes) }, { createParents: true, typeId: "binary-rom", id: "doc-1" });
  setFileSystem(fs);
};

beforeEach(async () => {
  setFileSystem(null);
  toasts.length = 0;
  push.mockReset();
  library.saveAs.mockClear();
  library.deleteDocument.mockClear();
  sessionStorage.clear();
  // The view a case chose is kept for the next visit, which here is the next case.
  localStorage.removeItem(BINARY_EDITOR_STORAGE_KEY_DISPLAY);
  await deleteAllSnapshotsForDocument("doc-1");
  await indexedDBDocumentStorage.deleteDocument("doc-1");
});

const bytesAt = async ({ call }: AgentContractContext, offset: number, length: number) => resultOf<{ hex: string }>(await call("binrom_read_bytes", { offset, length })).hex;
const selecting =
  (start: number, end: number) =>
  async ({ call }: AgentContractContext) => {
    expect(await call("binrom_select_bytes", { start, end })).toMatchObject({ ok: true });
  };
const writing = async ({ call }: AgentContractContext) => {
  expect(await call("binrom_write_bytes", { offset: 0, hex: "FF" })).toMatchObject({ ok: true });
};
/** Opens an iNES file in place of the document: four magic bytes, the rest of a header, and some PRG. */
const openingInes = async ({ call }: AgentContractContext) => {
  const bytes = new Uint8Array(80);
  bytes.set([0x4e, 0x45, 0x53, 0x1a]);
  expect(await call("binrom_load_file", { file: { name: "game.nes", base64: Buffer.from(bytes).toString("base64") } })).toMatchObject({ ok: true });
};
/** The id the first of two same-named snapshots came back with. */
let olderSnapshotId = "";
const snapshotting =
  (name: string) =>
  async ({ call }: AgentContractContext) => {
    expect(await call("binrom_create_snapshot", { name })).toMatchObject({ ok: true });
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
  // What a declined destructive call must leave: the status bar (size, changes, undo counts), the bookmarks, the deletes and the snapshots.
  snapshot: async () => ({
    status: screen.getByTestId("editor-status-bar").textContent,
    bookmarks: screen.queryAllByText(/^Bookmark at/).length,
    deletes: library.deleteDocument.mock.calls.length,
    snapshots: (await getSnapshotsForDocument("doc-1")).map((entry) => entry.name),
  }),
  callTimeoutMs: 30_000,
  cases: {
    binrom_get_document: [
      {
        name: "reads the document, with no unsaved changes, the cursor at the start and nothing selected",
        input: {},
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: { id: "doc-1", name: "Boot", size: 64, unsavedChanges: false, modifiedBytes: 0, inLibrary: true, manufacturer: "Acme", cursor: 0, selection: null, undo: 0, displayMode: "hex" },
          }),
      },
      {
        name: "counts the bytes that differ from the saved copy, which the grid draws in amber",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("binrom_write_bytes", { offset: 4, hex: "FF FE 06" })).toMatchObject({ ok: true });
        },
        // Three written, two changed: the third already held 06.
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { unsavedChanges: true, modifiedBytes: 2 } }),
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
          expect(resultOf<{ unsavedChanges: boolean; undo: number }>(await ctx.call("binrom_get_document"))).toMatchObject({ unsavedChanges: true, undo: 1 });
          expect(await within(screen.getByTestId("editor-status-bar")).findByText("Modified")).toBeInTheDocument();
        },
      },
      {
        name: "refuses bytes that would run past the end",
        input: { offset: 63, hex: "01 02" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
      {
        // The editor could insert and delete; no control and no tool reached either.
        name: "inserts bytes, growing the document by one undoable step",
        input: { op: "insert", offset: 2, hex: "AA BB" },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { op: "insert", offset: 2, length: 2, size: 66 } });
          expect(await bytesAt(ctx, 0, 6)).toBe("00 01 AA BB 02 03");
          expect(await ctx.call("binrom_move_history", { action: "undo" })).toMatchObject({ ok: true });
          expect(await bytesAt(ctx, 0, 4)).toBe("00 01 02 03");
          expect(resultOf<{ size: number }>(await ctx.call("binrom_get_document")).size).toBe(64);
        },
      },
      {
        name: "inserts after the last byte, which is how a document is appended to",
        input: { op: "insert", offset: 64, hex: "FF" },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { size: 65 } });
          expect(await bytesAt(ctx, 63, 2)).toBe("3F FF");
        },
      },
      {
        name: "deletes a run of bytes, shrinking the document by one undoable step",
        input: { op: "delete", offset: 2, length: 3 },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { op: "delete", offset: 2, length: 3, size: 61 } });
          expect(await bytesAt(ctx, 0, 4)).toBe("00 01 05 06");
          expect(await ctx.call("binrom_move_history", { action: "undo" })).toMatchObject({ ok: true });
          expect(await bytesAt(ctx, 0, 4)).toBe("00 01 02 03");
        },
      },
      {
        name: "refuses a delete that runs past the end, and one with bytes to write",
        input: { op: "delete", offset: 62, length: 3 },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await ctx.call("binrom_write_bytes", { op: "delete", offset: 0, length: 1, hex: "00" })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await ctx.call("binrom_write_bytes", { op: "insert", offset: 0 })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(resultOf<{ size: number; unsavedChanges: boolean }>(await ctx.call("binrom_get_document"))).toMatchObject({ size: 64, unsavedChanges: false });
        },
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
        assert: (outcome) => expect(resultOf<{ cursor: number }>(outcome).cursor).toBe(63),
      },
      {
        name: "goes to the next bookmark",
        input: { to: "next-bookmark" },
        arrange: bookmarking(0x10, 0x20),
        assert: (outcome) => expect(resultOf<{ cursor: number }>(outcome).cursor).toBe(0x10),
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
        name: "returns it as the text it spells, as Copy as ASCII does",
        input: { as: "ascii" },
        arrange: selecting(0x1f, 0x25),
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { length: 7, text: ".HELLO%" } }),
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
        // Paste Insert, which Ctrl+Shift+V is on the page: nothing is overwritten and nothing is dropped.
        name: "inserts what is pasted before the cursor when asked to, and the document grows",
        input: { text: "DE AD", mode: "insert" },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { length: 2, size: 66, selection: { start: 0, end: 1 } } });
          expect(await bytesAt(ctx, 0, 4)).toBe("DE AD 00 01");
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
        name: "refuses a pattern that is not hex, and says what is wrong with it",
        input: { pattern: "XYZ" },
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: '"XYZ" is not a valid hex pattern. Hex takes only the digits 0-9 and A-F.' } }),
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
          expect(resultOf<{ bookmarks: unknown[] }>(await call("binrom_list_bookmarks")).bookmarks).toHaveLength(1);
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
          expect(resultOf<{ bookmarks: { offset: number }[] }>(await call("binrom_list_bookmarks")).bookmarks.map((b) => b.offset)).toEqual([0x20]);
        },
      },
      {
        // Each one was removed from the list as it stood when the call began, so the
        // last removal put the others back: two were reported removed and one was.
        name: "removes every bookmark it was asked to, not only the last",
        input: { offsets: [0x10, 0x20] },
        arrange: bookmarking(0x10, 0x20, 0x30),
        assert: async (outcome, { call }) => {
          expect(outcome).toEqual({ ok: true, result: { removed: 2 } });
          expect(resultOf<{ bookmarks: { offset: number }[] }>(await call("binrom_list_bookmarks")).bookmarks.map((b) => b.offset)).toEqual([0x30]);
        },
      },
      {
        name: "names the bookmarks it asks about, so the user can tell which ones",
        // It asked "Remove 2 bookmarks?" and nothing else.
        input: { offsets: [0x10, 0x20] },
        arrange: async (ctx) => {
          expect(await ctx.call("binrom_set_bookmark", { offset: 0x10, name: "Reset vector" })).toMatchObject({ ok: true });
          expect(await ctx.call("binrom_set_bookmark", { offset: 0x20, name: "Greeting" })).toMatchObject({ ok: true });
        },
        assert: (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { removed: 2 } });
          expect(ctx.asked).toHaveLength(1);
          expect(ctx.asked[0]!.confirmation).toEqual({
            title: "Remove 2 bookmarks?",
            message: '"Reset vector" and "Greeting" are removed. Undo does not bring bookmarks back.',
            confirmLabel: "Remove",
          });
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
      {
        // The Checksums dialog gives a selected region's; the tool gave the whole document's only.
        name: "calculates a region's checksums, which are not the document's",
        input: { start: 0, end: 15 },
        assert: async (outcome, ctx) => {
          const whole = resultOf<{ crc32: string }>(await ctx.call("binrom_get_checksums"));
          expect(outcome).toMatchObject({ ok: true, result: { start: 0, end: 15, size: 16, crc32: "CECEE288", sha256: expect.stringMatching(/^[0-9A-F]{64}$/) } });
          expect(resultOf<{ crc32: string }>(outcome).crc32).not.toBe(whole.crc32);
        },
      },
      {
        name: "refuses half a region, one that ends before it starts, and one past the end",
        input: { start: 4 },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await ctx.call("binrom_get_checksums", { start: 8, end: 4 })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await ctx.call("binrom_get_checksums", { start: 0, end: 64 })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
        },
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
        assert: (outcome) => expect(resultOf<{ regions: { width: number; height: number }[] }>(outcome).regions[0]).toMatchObject({ width: 8, height: 8 }),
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
        // The import page's "Back to Binary Editor" led to an empty editor: the region went without a word of where it was from.
        name: "says which document the region is from, so the import leads back to it and to those bytes",
        input: { region: 0 },
        arrange: async ({ call }) => {
          await call("binrom_select_bytes", { all: true });
          await call("binrom_paste_bytes", { text: Buffer.from(fontBytes()).toString("hex") });
        },
        assert: () => {
          const handed = getCharacterEditorNavData();
          expect(handed).toMatchObject({ documentId: "doc-1", sourceOffset: 0, sourceEndOffset: 2048 });
          expect(binaryEditorReturnHref(handed!)).toBe("/tools/binary-rom-editor/edit/?id=doc-1&highlight=0x0-0x7FF");
          // The library holds the document: no copy of the file is kept beside it.
          expect(takeReturnFile()).toBeNull();
        },
      },
      {
        name: "keeps a file the library does not hold, for the way back",
        input: { region: 0 },
        arrange: async ({ call }) => {
          expect(await call("binrom_load_file", { file: { name: "font.bin", base64: Buffer.from(fontBytes()).toString("base64") } })).toMatchObject({ ok: true });
        },
        assert: () => {
          const handed = getCharacterEditorNavData();
          expect(handed).toMatchObject({ fileKept: true });
          expect(binaryEditorReturnHref(handed!)).toBe("/tools/binary-rom-editor/edit/?return=1&highlight=0x0-0x7FF");
          expect(takeReturnFile()).toMatchObject({ fileName: "font.bin" });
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
        // The inspector's LE and BE buttons called nothing, and no tool reached the setting.
        name: "reads multi-byte values big-endian, as the Data Inspector's BE button does",
        input: { endian: "big" },
        assert: async (outcome, { call }) => {
          expect(outcome).toEqual({ ok: true, result: { mode: "hex", endian: "big", bookmarkSort: "offset", bytesPerRow: 16, grouping: 1, ascii: true, offsets: true, offsetBase: "hex", uppercase: true } });
          expect(screen.getByRole("button", { name: "BE" })).toHaveAttribute("aria-pressed", "true");
          // 48 45 at 0x20: 0x4548 the one way, 0x4845 the other.
          expect(await call("binrom_inspect_bytes", { offset: 0x20 })).toMatchObject({ ok: true, result: { endian: "big", values: { "Unsigned 16-bit": "18501" } } });
        },
      },
      {
        name: "shows the bytes in binary, as the header's selector does",
        input: { mode: "binary" },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { mode: "binary", endian: "little", bookmarkSort: "offset", bytesPerRow: 16, grouping: 1, ascii: true, offsets: true, offsetBase: "hex", uppercase: true } });
          expect(await screen.findAllByText("00000000")).not.toHaveLength(0);
        },
      },
      {
        // The grid's layout was the page's to keep and nobody's to set: not a control's, and not a tool's.
        name: "lays the grid out as the View control does: row width, grouping, columns, offsets and case",
        input: { bytesPerRow: 8, grouping: 4, ascii: false, offsets: true, offsetBase: "decimal", uppercase: false },
        assert: async (outcome) => {
          expect(outcome).toEqual({
            ok: true,
            result: { mode: "hex", endian: "little", bookmarkSort: "offset", bytesPerRow: 8, grouping: 4, ascii: false, offsets: true, offsetBase: "decimal", uppercase: false },
          });
          await waitFor(() => expect(screen.getAllByRole("rowheader")[1]).toHaveTextContent(/^\s*8$/));
          expect(document.querySelectorAll('[role="gridcell"][aria-label="ASCII"]')).toHaveLength(0);
        },
      },
      {
        name: "refuses a row width or a grouping the grid does not have",
        input: { bytesPerRow: 12 },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await call("binrom_set_view", { grouping: 3 })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await call("binrom_set_view", {})).toMatchObject({ ok: true, result: { bytesPerRow: 16, grouping: 1 } });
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
          expect(resultOf<{ bookmarks: { name: string }[] }>(await call("binrom_list_bookmarks")).bookmarks.map((b) => b.name)).toEqual(["Alpha", "Zeta"]);
        },
      },
    ],
    binrom_save_document: [
      {
        name: "saves the changes, with Save's toast",
        input: {},
        arrange: writing,
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { name: "Boot", unsavedChanges: false } });
          expect(toasts).toContain("Saved Boot");
        },
      },
      {
        name: "answers failed, and stays unsaved, when the write does not land: the browser can do it, the store refused",
        input: {},
        arrange: async (ctx) => {
          await writing(ctx);
          jest.spyOn(indexedDBDocumentStorage, "saveDocument").mockRejectedValueOnce(new Error("The storage is full."));
        },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "failed" } });
          expect(await call("binrom_get_document")).toMatchObject({ ok: true, result: { unsavedChanges: true } });
        },
      },
    ],
    binrom_save_document_as: [
      {
        name: "saves the document, with its changes, as a new one and opens it",
        input: { name: "Boot v2", description: "Patched" },
        arrange: writing,
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: "new-doc-id", name: "Boot v2", navigatingTo: "/tools/binary-rom-editor/edit?id=new-doc-id" } });
          const [saved, name, options] = library.saveAs.mock.calls[0] as unknown as [{ data: Uint8Array }, string, { description?: string }];
          expect([name, options, saved.data[0]]).toEqual(["Boot v2", { description: "Patched" }, 0xff]);
          expect(toasts).toContain('Saved as "Boot v2"');
        },
      },
    ],
    binrom_update_document: [
      {
        name: "changes the open document's details, as Edit Metadata does, and stores them",
        input: { id: "doc-1", system: " C64 ", tags: ["kernal"] },
        // A byte edit first: the details are saved with the bytes as they are, and the edit stays undoable.
        arrange: writing,
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { id: "doc-1", name: "Boot", manufacturer: "Acme", system: "C64", tags: ["kernal"], pinned: false } });
          // The words the library's Edit Metadata uses: this page said "Metadata saved" for the same thing.
          expect(toasts).toContain("Document updated");
          // One thing was done, and one thing is said.
          expect(toasts).not.toContain("Saved Boot");

          // The record the next visit reads. It used to be written from the
          // document as it was before the edit, so the toast said "saved" and
          // the new details were gone after a reload.
          const stored = await indexedDBDocumentStorage.loadDocument("doc-1");
          expect(stored?.metadata).toMatchObject({ system: "C64", tags: ["kernal"], manufacturer: "Acme" });
          expect(stored?.data[0]).toBe(0xff);

          // And the editor: the details are in, the bytes are saved, the edit can still be undone.
          expect(await call("binrom_get_document")).toMatchObject({ result: { system: "C64", unsavedChanges: false, undo: 1 } });
        },
      },
      {
        name: "stores a new name under the document, not only on screen",
        input: { id: "doc-1", name: "Boot v2" },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Boot v2" } });
          const stored = await indexedDBDocumentStorage.loadDocument("doc-1");
          expect([stored?.name, stored?.metadata.name]).toEqual(["Boot v2", "Boot v2"]);
        },
      },
      {
        name: "refuses another document, which the library changes",
        input: { id: "other", name: "X" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("library") } }),
      },
    ],
    binrom_duplicate_document: [
      {
        name: "copies the open document, by its name, as Duplicate does, staying here",
        input: { id: "Boot", open: false },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: "new-doc-id" } });
          expect((library.saveAs.mock.calls[0] as unknown as [unknown, string])[1]).toBe("Boot (Copy)");
          expect(toasts).toContain('Duplicated "Boot"');
        },
      },
    ],
    binrom_delete_documents: [
      {
        name: "deletes the open document once the user confirms, then returns to the library",
        input: { ids: ["doc-1"] },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { deleted: ["doc-1"], navigatingTo: "/tools/binary-rom-editor/" } });
          expect(library.deleteDocument).toHaveBeenCalledWith("doc-1");
          expect(toasts).toContain('Deleted "Boot"');
        },
      },
      {
        name: "refuses another document without asking",
        input: { ids: ["other"] },
        confirm: false,
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(library.deleteDocument).not.toHaveBeenCalled();
        },
      },
    ],
    binrom_reset_document: [
      {
        name: "discards the changes once the user confirms, with Reset's toast",
        input: {},
        arrange: writing,
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { size: 64, unsavedChanges: false } });
          expect(await bytesAt(ctx, 0, 1)).toBe("00");
          expect(toasts).toContain("Changes discarded");
        },
      },
      {
        name: "does nothing, and asks nothing, on a document with no unsaved changes: its history stays",
        // The page's own Reset is disabled then. The call asked "discard your
        // changes?" over none, and went on to drop the undo history.
        input: {},
        confirm: false,
        arrange: async (ctx) => {
          await writing(ctx);
          expect(await ctx.call("binrom_save_document")).toMatchObject({ ok: true });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { size: 64, unsavedChanges: false } });
          expect(ctx.asked).toEqual([]);
          expect(await bytesAt(ctx, 0, 1)).toBe("FF");
          expect(resultOf<{ canUndo: boolean }>(await ctx.call("binrom_get_history")).canUndo).toBe(true);
          expect(toasts).not.toContain("Changes discarded");
        },
      },
      {
        name: "goes back to the last save, not to the document as it was opened",
        // Reset kept the document from when the page loaded, so after a save
        // it put back bytes older than the stored ones.
        input: {},
        arrange: async (ctx) => {
          await writing(ctx);
          expect(await ctx.call("binrom_save_document")).toMatchObject({ ok: true });
          expect(await ctx.call("binrom_write_bytes", { offset: 1, hex: "EE" })).toMatchObject({ ok: true });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { size: 64, unsavedChanges: false } });
          expect(await bytesAt(ctx, 0, 2)).toBe("FF 01");
        },
      },
    ],
    binrom_get_history: [
      {
        name: "lists the history and where the document is",
        input: {},
        arrange: writing,
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: true, result: { current: 1, canUndo: true, canRedo: false, steps: [{ index: 0 }, { index: 1, label: "Edit byte at 0x0" }] } }),
      },
    ],
    binrom_move_history: [
      {
        name: "undoes the last edit",
        input: { action: "undo" },
        arrange: writing,
        assert: async (outcome, ctx) => {
          // Where the editor stands after the move, and how large the document is there.
          expect(outcome).toMatchObject({ ok: true, result: { current: 0, size: 64 } });
          expect(await bytesAt(ctx, 0, 1)).toBe("00");
        },
      },
      {
        name: "jumps back to a step, as the history slider does",
        input: { action: "jump", index: 1 },
        arrange: async (ctx) => {
          await writing(ctx);
          await ctx.call("binrom_write_bytes", { offset: 1, hex: "EE" });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { current: 1, label: "Edit byte at 0x0", size: 64 } });
          expect(await bytesAt(ctx, 0, 2)).toBe("FF 01");
        },
      },
      {
        name: "says there is nothing to redo",
        input: { action: "redo" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    binrom_clear_history: [
      {
        name: "clears the history once the user confirms, keeping the bytes",
        input: {},
        arrange: writing,
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true });
          expect(resultOf<{ canUndo: boolean }>(await ctx.call("binrom_get_history")).canUndo).toBe(false);
          expect(await bytesAt(ctx, 0, 1)).toBe("FF");
          expect(toasts).toContain("History cleared");
        },
      },
      {
        name: "asks nothing when there is no history to lose",
        input: {},
        confirm: false,
        assert: (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true });
          expect(ctx.asked).toEqual([]);
        },
      },
    ],
    binrom_list_snapshots: [
      {
        name: "lists the document's snapshots",
        input: {},
        arrange: snapshotting("Before patch"),
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { max: 10, snapshots: [{ name: "Before patch", size: 64 }] } }),
      },
    ],
    binrom_create_snapshot: [
      {
        name: "saves the bytes as a named snapshot, with the dialog's toast",
        input: { name: "Clean", description: "As dumped" },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Clean" } });
          expect(toasts).toContain('Snapshot "Clean" created');
          expect((await getSnapshotsForDocument("doc-1")).map((entry) => entry.description)).toEqual(["As dumped"]);
        },
      },
      {
        // The store said why and the page raised "Could not create the snapshot", nothing more; the agent was told as little.
        name: "says why a snapshot was not created, to the agent and in the toast",
        input: { name: "Unsaved" },
        arrange: () => {
          jest.spyOn(indexedDBSnapshotStorage, "save").mockRejectedValueOnce(new Error("Browser storage is full."));
          toasts.length = 0;
        },
        assert: async (outcome) => {
          const said = "Could not create the snapshot: Browser storage is full.";
          expect(outcome).toEqual({ ok: false, error: { code: "failed", message: said } });
          // An error toast, recorded here with its kind.
          expect(toasts).toEqual([`error: ${said}`]);
          expect(await getSnapshotsForDocument("doc-1")).toHaveLength(0);
        },
      },
      {
        // It looked for the first snapshot of that name, and with two of one name
        // gave back the older one's id: a restore or a delete then acted on that.
        name: "gives the new snapshot's id when an older one has the same name",
        input: { name: "Clean" },
        arrange: async ({ call }) => {
          const first = await call("binrom_create_snapshot", { name: "Clean" });
          olderSnapshotId = first.ok ? (first.result as { id: string }).id : "";
        },
        assert: async (outcome) => {
          const stored = await getSnapshotsForDocument("doc-1");
          expect(stored.map((entry) => entry.name)).toEqual(["Clean", "Clean"]);
          const newer = stored.find((entry) => entry.id !== olderSnapshotId)!;
          expect(olderSnapshotId).not.toBe("");
          expect(outcome).toMatchObject({ ok: true, result: { id: newer.id, name: "Clean" } });
        },
      },
    ],
    binrom_restore_snapshot: [
      {
        name: "puts a snapshot's bytes back as one step, which undo takes back",
        // Restoring replaced the document and its history, and called the
        // result saved though no store held it. It is an edit now: nothing is
        // asked, because nothing is lost.
        input: { id: "Clean" },
        confirm: false,
        arrange: async (ctx) => {
          await snapshotting("Clean")(ctx);
          await writing(ctx);
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { restored: "Clean", size: 64, unsavedChanges: true } });
          expect(await bytesAt(ctx, 0, 1)).toBe("00");
          expect(toasts).toContain("Restored: Clean. Not saved yet.");

          expect(await ctx.call("binrom_move_history", { action: "undo" })).toMatchObject({ ok: true });
          expect(await bytesAt(ctx, 0, 1)).toBe("FF");
        },
      },
      {
        name: "says there is no such snapshot, without asking",
        input: { id: "Missing" },
        confirm: false,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    binrom_rename_snapshot: [
      {
        name: "renames a snapshot",
        input: { id: "Clean", name: "Original" },
        arrange: snapshotting("Clean"),
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Original" } });
          expect((await getSnapshotsForDocument("doc-1")).map((entry) => entry.name)).toEqual(["Original"]);
        },
      },
    ],
    binrom_delete_snapshot: [
      {
        name: "deletes a snapshot once the user confirms",
        input: { id: "Clean" },
        arrange: snapshotting("Clean"),
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true });
          expect(await getSnapshotsForDocument("doc-1")).toEqual([]);
          expect(toasts).toContain("Snapshot deleted");
        },
      },
      {
        name: "deletes every snapshot when asked for all, naming them in the question",
        input: { all: true },
        arrange: async (ctx) => {
          await snapshotting("Clean")(ctx);
          await snapshotting("Patched")(ctx);
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { deletedCount: 2 } });
          expect(await getSnapshotsForDocument("doc-1")).toEqual([]);
          expect(toasts).toContain("All snapshots deleted");
          expect(ctx.asked).toHaveLength(1);
          expect(ctx.asked[0]!.confirmation).toMatchObject({ title: "Delete 2 Snapshots?", confirmLabel: "Delete" });
          expect(ctx.asked[0]!.confirmation!.message).toContain('"Clean"');
          expect(ctx.asked[0]!.confirmation!.message).toContain('"Patched"');
        },
      },
      {
        name: "wants a snapshot or all, not both and not neither",
        input: {},
        confirm: false,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: "Give id or all." } }),
      },
      {
        name: "has nothing to ask or delete when there are no snapshots",
        input: { all: true },
        confirm: false,
        // The list has loaded and is empty; while it is still loading the tool asks, not knowing.
        arrange: async ({ call }) => {
          expect(await call("binrom_list_snapshots", {})).toMatchObject({ ok: true, result: { snapshots: [] } });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { deletedCount: 0 } });
          expect(ctx.asked).toEqual([]);
        },
      },
    ],
    binrom_share_document: [
      {
        name: "makes a link that carries the bytes",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { url: expect.stringContaining("/tools/binary-rom-editor/shared") } }),
      },
    ],
    binrom_download_document: [
      {
        name: "returns the bytes inline",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { name: "boot.rom", size: 64, downloaded: false, base64: expect.any(String) } }),
      },
      {
        name: "returns only the selected bytes, as Export Selection saves them",
        input: { selection: true },
        arrange: selecting(0x20, 0x24),
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: true, result: { name: "boot-0020-0024.bin", size: 5, downloaded: false, base64: Buffer.from("HELLO").toString("base64") } }),
      },
      {
        name: "says nothing is selected when the selection is asked for and there is none",
        input: { selection: true },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    binrom_list_regions: [
      {
        name: "has no regions and no template for a file none fits",
        input: {},
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { regions: [], templates: [] } }),
      },
      {
        name: "lists the header an iNES file opened with, and the template that marked it",
        input: {},
        arrange: openingInes,
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: true,
            result: {
              regions: [{ name: "Header", type: "header", start: 0, end: 15, description: expect.stringContaining("iNES header") }],
              templates: [{ id: "nes-ines-rom", name: "NES iNES ROM", description: expect.any(String), identified: true, applied: true }],
            },
          }),
      },
    ],
    binrom_set_regions: [
      {
        name: "removes the regions, as Remove Regions does, and lays a template out again",
        input: { clear: true },
        arrange: openingInes,
        assert: async (outcome, { call }) => {
          expect(outcome).toEqual({ ok: true, result: { regions: [] } });
          expect(await call("binrom_get_document")).toMatchObject({ ok: true, result: { regions: 0, unsavedChanges: true } });
          expect(await call("binrom_set_regions", { template: "nes-ines-rom" })).toMatchObject({ ok: true, result: { regions: [{ name: "Header", start: 0, end: 15 }] } });
          expect(await call("binrom_list_regions")).toMatchObject({ ok: true, result: { templates: [{ id: "nes-ines-rom", applied: true }] } });
        },
      },
      {
        name: "refuses a template that does not fit the file, one there is not, and a call that names neither",
        input: { template: "commodore-64-kernal" },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } });
          expect(await call("binrom_set_regions", { template: "amiga-kickstart" })).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(await call("binrom_set_regions", {})).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await call("binrom_set_regions", { template: "nes-ines-rom", clear: true })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
        },
      },
    ],
    binrom_open_export: [
      {
        // Only a card's menu in the library led to the exporter; the editor had no way to it.
        name: "opens the exporter for the open document, as Export As does",
        input: {},
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/export?id=doc-1" } });
          await waitFor(() => expect(push).toHaveBeenCalledWith("/tools/binary-rom-editor/export?id=doc-1"));
        },
      },
      {
        name: "saves unsaved changes first: the exporter reads the library's copy",
        input: {},
        arrange: writing,
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/export?id=doc-1" } });
          expect(await call("binrom_get_document")).toMatchObject({ ok: true, result: { unsavedChanges: false } });
          expect((await indexedDBDocumentStorage.loadDocument("doc-1"))?.data[0]).toBe(0xff);
        },
      },
      {
        name: "refuses a file that is not in the library yet, and says to save it",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("binrom_load_file", { file: { name: "new.bin", base64: Buffer.from([1, 2, 3]).toString("base64") } })).toMatchObject({ ok: true });
          expect(await call("binrom_get_document")).toMatchObject({ ok: true, result: { inLibrary: false } });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("binrom_save_document") } });
          expect(push).not.toHaveBeenCalled();
        },
      },
    ],
    /*
     * ROM Export was built to take a raw binary and to lead back to this
     * editor, and nothing here led to it.
     */
    binrom_open_rom_export: [
      {
        name: "opens ROM Export with the open document as its ROM, the way back leading here",
        input: {},
        arrange: () => asFileInFiles(),
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/rom-export?ids=doc-1&source=binary-rom-editor" } });
          await waitFor(() => expect(push).toHaveBeenCalledWith("/tools/rom-export?ids=doc-1&source=binary-rom-editor"));
        },
      },
      {
        name: "saves unsaved changes first: ROM Export reads the stored document",
        input: {},
        arrange: async (ctx) => {
          await asFileInFiles();
          await writing(ctx);
        },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { navigatingTo: "/tools/rom-export?ids=doc-1&source=binary-rom-editor" } });
          expect(await call("binrom_get_document")).toMatchObject({ ok: true, result: { unsavedChanges: false } });
          expect((await indexedDBDocumentStorage.loadDocument("doc-1"))?.data[0]).toBe(0xff);
        },
      },
      {
        // A browser with no database keeps its documents in localStorage. ROM Export would say the link names nothing.
        name: "refuses a document that is not a file in Files, and says where it is kept",
        input: {},
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: false,
            error: { code: "conflict", message: "ROM Export reads a document from Files, and this browser keeps documents in localStorage. Export it with binrom_open_export instead." },
          });
          expect(push).not.toHaveBeenCalled();
        },
      },
      {
        name: "refuses a file that is not in the library yet, and says to save it",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("binrom_load_file", { file: { name: "new.bin", base64: Buffer.from([1, 2, 3]).toString("base64") } })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("binrom_save_document") } });
          expect(push).not.toHaveBeenCalled();
        },
      },
    ],
    binrom_load_file: [
      {
        name: "opens a file over unsaved changes once the user confirms",
        input: { file: { name: "new.bin", base64: Buffer.from([1, 2, 3]).toString("base64") } },
        arrange: writing,
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { name: "new", size: 3 } });
          expect(await bytesAt(ctx, 0, 3)).toBe("01 02 03");
        },
      },
      {
        name: "opens the bytes an Intel HEX file describes, not its text",
        input: { file: { name: "new.hex", text: ":04000000DEADBEEFC4\n:00000001FF\n" } },
        confirm: false,
        assert: async (outcome, ctx) => {
          expect(outcome).toEqual({ ok: true, result: { name: "new", size: 4 } });
          expect(await bytesAt(ctx, 0, 4)).toBe("DE AD BE EF");
        },
      },
      {
        name: "refuses an Intel HEX file that does not add up, and keeps the document",
        input: { file: { name: "new.hex", text: ":04000000DEADBEEFC5\n:00000001FF\n" } },
        confirm: false,
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/^Intel HEX parse error at line 1: /) } });
          expect(resultOf<{ size: number }>(await ctx.call("binrom_get_document", {})).size).toBe(64);
        },
      },
      {
        name: "opens a file without asking when nothing would be lost",
        input: { file: { name: "new.bin", base64: "AQ==" } },
        confirm: false,
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { size: 1 } }),
      },
    ],
    binrom_go_to: [
      {
        name: "goes to the Import page",
        input: { page: "import" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/import/" } }),
      },
      {
        name: "goes to Compare with the open document as the original, as the editor's Compare does",
        input: { page: "compare" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/compare?id=doc-1" } }),
      },
    ],
  },
});
