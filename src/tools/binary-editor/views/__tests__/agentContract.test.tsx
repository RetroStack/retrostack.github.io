/**
 * The Binary ROM Editor library's agent tools, run against the real library
 * page. Only storage is replaced, as in the page's own test, with a store that
 * keeps what it is given, so a call's effect can be read back.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/binary-rom-editor"));

const toasts: string[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    success: (message: string) => toasts.push(message),
    error: (message: string) => toasts.push(`error: ${message}`),
    warning: (message: string) => toasts.push(`warning: ${message}`),
    info: (message: string) => toasts.push(`info: ${message}`),
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

/** One character set, which the library lists as the character ROM "char-cs-1". */
const mockCharacterSet = {
  metadata: { id: "cs-1", name: "Fixture ROM", description: "", source: "test", manufacturer: "", system: "", chip: "", locale: "", createdAt: 0, updatedAt: 0, isBuiltIn: false },
  config: { width: 8, height: 8, padding: "right", bitDirection: "msb" },
  binaryData: Buffer.alloc(16, 0xaa).toString("base64"),
};
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => ({
  characterStorage: {
    getAll: async () => [mockCharacterSet],
    getById: async (id: string) => (id === "cs-1" ? mockCharacterSet : null),
    save: async () => "cs-1",
  },
}));

let stored: SerializedBinaryDocument[] = [];
const replace = (id: string, change: (doc: SerializedBinaryDocument) => SerializedBinaryDocument) => {
  stored = stored.map((doc) => (doc.metadata.id === id ? change(doc) : doc));
};
jest.mock("@/tools/binary-editor/lib/storage/documents", () => ({
  indexedDBDocumentStorage: {
    getAllSerializedDocuments: async () => stored,
    loadDocument: async (id: string): Promise<BinaryDocument | null> => {
      const doc = stored.find((d) => d.metadata.id === id);
      return doc ? { id, name: doc.metadata.name, metadata: doc.metadata, data: new Uint8Array(Buffer.from(doc.binaryData, "base64")), regions: doc.regions, bookmarks: doc.bookmarks } : null;
    },
    saveDocument: async (doc: BinaryDocument) => {
      stored = [...stored, { metadata: doc.metadata, binaryData: Buffer.from(doc.data).toString("base64"), regions: doc.regions, bookmarks: doc.bookmarks }];
    },
    deleteDocument: async (id: string) => {
      stored = stored.filter((d) => d.metadata.id !== id);
    },
    toggleDocumentPinned: async (id: string) => replace(id, (doc) => ({ ...doc, metadata: { ...doc.metadata, isPinned: !doc.metadata.isPinned } })),
    updateDocumentMetadata: async (id: string, metadata: BinaryDocumentMetadata) => replace(id, (doc) => ({ ...doc, metadata })),
    documentNameExists: async () => false,
    renameDocument: async (id: string, name: string) => replace(id, (doc) => ({ ...doc, metadata: { ...doc.metadata, name } })),
  },
}));

const setPendingFile = jest.fn();
jest.mock("@/core/lib/rom/handoff", () => ({
  setPendingFile: (...staged: unknown[]) => setPendingFile(...staged),
}));

import { screen, waitFor } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { LIBRARY_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { createSerializedDocument, ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import { BINARY_EDITOR_STORAGE_KEY_RECENT } from "@/tools/binary-editor/lib/storage/keys";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";
import type { BinaryDocument, BinaryDocumentMetadata, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page } from "@/tools/binary-editor/views/Page";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.setTimeout(30_000);

beforeEach(() => {
  stored = [
    createSerializedDocument("Alpha", { manufacturer: "Acme", tags: ["boot"], updatedAt: 1_700_000_300_000 }),
    createSerializedDocument("Beta", { manufacturer: "Bolt", source: "a dump", updatedAt: 1_700_000_200_000 }, ramp(32)),
    createSerializedDocument("Stock", { isBuiltIn: true, updatedAt: 1_700_000_100_000 }),
  ];
  toasts.length = 0;
  push.mockReset();
  setPendingFile.mockReset();
  localStorage.clear();
  // What the editor wrote down as opened: Beta last, a document since deleted, and Stock before them.
  localStorage.setItem(
    BINARY_EDITOR_STORAGE_KEY_RECENT,
    JSON.stringify([
      { id: "beta", name: "Beta", openedAt: 3 },
      { id: "gone", name: "Gone", openedAt: 2 },
      { id: "stock", name: "Stock", openedAt: 1 },
    ]),
  );
});

const listedNames = (outcome: AgentResult) => resultOf<{ documents: { name: string }[] }>(outcome).documents.map((doc) => doc.name);
const storedDoc = (id: string) => stored.find((doc) => doc.metadata.id === id)?.metadata;

runAgentContracts({
  surface: "/tools/binary-rom-editor",
  specs: LIBRARY_SPECS,
  render: () => (
    <ToolProvider config={binaryEditorConfig}>
      <Page />
    </ToolProvider>
  ),
  snapshot: () => stored.map((doc) => doc.metadata.id),
  callTimeoutMs: 20_000,
  cases: {
    binrom_list_documents: [
      {
        name: "lists the documents and the character ROMs, newest first, marking what each is",
        input: {},
        assert: async (outcome, { call }) => {
          // The character ROMs arrive with a second load; read until they have.
          let listed = outcome;
          await waitFor(async () => {
            listed = await call("binrom_list_documents");
            expect(resultOf<{ total: number }>(listed).total).toBe(4);
          });
          expect(listed).toMatchObject({
            ok: true,
            result: {
              matched: 4,
              // Where the documents are kept, as the page's notice says when it is not the database.
              storage: "indexeddb",
              documents: expect.arrayContaining([
                expect.objectContaining({ id: "alpha", name: "Alpha", size: 64, manufacturer: "Acme", tags: ["boot"], pinned: false }),
                expect.objectContaining({ id: "stock", builtIn: true }),
                expect.objectContaining({ id: "char-cs-1", name: "Fixture ROM", characterRom: true }),
              ]),
            },
          });
        },
      },
      {
        name: "filters as the filter bar does without changing the page, and reports the values to filter on",
        input: { manufacturers: ["Bolt"], filterValues: true },
        assert: (outcome) => {
          expect(listedNames(outcome)).toEqual(["Beta"]);
          expect(resultOf<{ filterValues: { manufacturers: string[] } }>(outcome).filterValues.manufacturers).toEqual(expect.arrayContaining(["Acme", "Bolt"]));
          expect(screen.getAllByText("Alpha").length).toBeGreaterThan(0);
        },
      },
      {
        name: "pages through the documents by nextOffset, to the end",
        input: { sort: "name", direction: "asc", limit: 3 },
        assert: async (outcome, { call }) => {
          // The character ROMs arrive with a second load; read until they have.
          let first = outcome;
          await waitFor(async () => {
            first = await call("binrom_list_documents", { sort: "name", direction: "asc", limit: 3 });
            expect(resultOf<{ total: number }>(first).total).toBe(4);
          });
          expect(first).toMatchObject({ ok: true, result: { matched: 4, offset: 0, nextOffset: 3 } });
          const last = await call("binrom_list_documents", { sort: "name", direction: "asc", limit: 3, offset: 3 });
          expect(last).toMatchObject({ ok: true, result: { offset: 3, nextOffset: null } });
          const ids = [first, last].flatMap((page) => resultOf<{ documents: { id: string }[] }>(page).documents.map((doc) => doc.id));
          expect(new Set(ids).size).toBe(4);
        },
      },
      {
        name: "sorts and pages",
        input: { sort: "name", direction: "asc", offset: 1, limit: 1, clearFilters: true },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true });
          expect(listedNames(outcome)).toEqual(["Beta"]);
        },
      },
      {
        name: "lists the documents opened lately, most recent first, as the strip above the library does",
        input: { recent: true },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { total: 4, matched: 2 } });
          expect(listedNames(outcome)).toEqual(["Beta", "Stock"]);
        },
      },
    ],
    binrom_set_library_view: [
      {
        name: "searches the page, which then shows only what matches",
        input: { search: "beta", view: "list" },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ name: "Beta" }] } });
          await waitFor(() => expect(screen.queryAllByText("Alpha")).toHaveLength(0));
        },
      },
      {
        name: "clears the filters it set",
        input: { clearFilters: true },
        arrange: async ({ call }) => {
          await call("binrom_set_library_view", { search: "beta" });
        },
        assert: (outcome) => expect(resultOf<{ matched: number }>(outcome).matched).toBeGreaterThanOrEqual(3),
      },
      {
        name: "keeps the filters a call does not name, and adds to them",
        arrange: async ({ call }) => {
          expect(await call("binrom_set_library_view", { tags: ["boot"], pinned: "not-pinned" })).toMatchObject({ ok: true, result: { matched: 1 } });
        },
        input: { search: "a" },
        // "a" is in Alpha and in Beta; the tag still holds, so only Alpha is left.
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { matched: 1, onScreen: [{ name: "Alpha" }] } }),
      },
      {
        name: "forgets the documents opened lately, as the strip's Clear does",
        input: { clearRecent: true },
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true });
          expect(await call("binrom_list_documents", { recent: true })).toMatchObject({ ok: true, result: { matched: 0, documents: [] } });
          await waitFor(() => expect(screen.queryByRole("region", { name: "Recently opened" })).toBeNull());
          expect(localStorage.getItem(BINARY_EDITOR_STORAGE_KEY_RECENT)).toBeNull();
        },
      },
    ],
    binrom_open_document: [
      {
        name: "opens a document in the editor by its name, as Edit does",
        input: { id: "alpha", in: "editor" },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/edit?id=alpha" } });
          await waitFor(() => expect(push).toHaveBeenCalledWith("/tools/binary-rom-editor/edit?id=alpha"));
        },
      },
      {
        name: "opens a document in the export page",
        input: { id: "Beta", in: "export" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/export?id=beta" } }),
      },
      {
        name: "opens a character ROM in the Character Editor",
        input: { id: "char-cs-1", in: "character-editor" },
        arrange: async ({ call }) => {
          await waitFor(async () => expect(resultOf<{ total: number }>(await call("binrom_list_documents")).total).toBe(4));
        },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/character-rom-editor/edit?id=cs-1" } }),
      },
      {
        name: "refuses the Character Editor for a document that is not a character ROM",
        input: { id: "alpha", in: "character-editor" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
      {
        name: "says when no document has the name",
        input: { id: "Gamma", in: "editor" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } }),
      },
    ],
    binrom_update_document: [
      {
        name: "renames a document alone, as Rename does, with its toast",
        input: { id: "beta", name: "  Beta Two " },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { id: "beta", name: "Beta Two", source: "a dump" } });
          expect(storedDoc("beta")).toMatchObject({ name: "Beta Two", source: "a dump", manufacturer: "Bolt" });
          expect(toasts).toEqual(['Renamed to "Beta Two"']);
        },
      },
      {
        name: "edits the details as Edit Metadata saves them, keeping the fields not given",
        input: { id: "alpha", system: " TRS-80 ", description: "", tags: ["boot", "rom"] },
        assert: () => {
          expect(storedDoc("alpha")).toMatchObject({ name: "Alpha", manufacturer: "Acme", system: "TRS-80", description: undefined, source: "yourself", tags: ["boot", "rom"] });
          expect(toasts).toEqual(["Document updated"]);
        },
      },
      {
        name: "pins a document without a toast, as the card's Pin does",
        input: { id: "alpha", pinned: true },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { id: "alpha", pinned: true } });
          expect(storedDoc("alpha")?.isPinned).toBe(true);
          expect(toasts).toEqual([]);
        },
      },
      {
        name: "refuses to change a built-in document's details",
        input: { id: "stock", name: "Mine" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("duplicate") } });
          expect(storedDoc("stock")?.name).toBe("Stock");
        },
      },
      {
        name: "refuses a blank name",
        input: { id: "alpha", name: "   " },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    binrom_duplicate_document: [
      {
        name: "copies a document as Duplicate does, and opens the copy",
        input: { id: "Stock" },
        assert: async (outcome) => {
          const copy = stored.find((doc) => doc.metadata.name === "Stock (Copy)")?.metadata;
          expect(copy).toMatchObject({ origin: "created", isBuiltIn: false });
          expect(outcome).toEqual({ ok: true, result: { id: copy!.id, navigatingTo: `/tools/binary-rom-editor/edit?id=${copy!.id}` } });
          expect(toasts).toEqual(['Duplicated "Stock"']);
          await waitFor(() => expect(push).toHaveBeenCalled());
        },
      },
      {
        name: "copies a character ROM under a new name, staying on the library",
        input: { id: "char-cs-1", name: "My font", open: false },
        arrange: async ({ call }) => {
          await waitFor(async () => expect(resultOf<{ total: number }>(await call("binrom_list_documents")).total).toBe(4));
        },
        assert: (outcome) => {
          const copy = stored.find((doc) => doc.metadata.name === "My font")?.metadata;
          expect(outcome).toEqual({ ok: true, result: { id: copy!.id } });
          expect(copy?.fileSize).toBe(16);
        },
      },
    ],
    binrom_delete_documents: [
      {
        name: "deletes documents once the user confirms, with the page's toast",
        input: { ids: ["alpha", "Beta"] },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { deleted: ["alpha", "beta"] } });
          expect(stored.map((doc) => doc.metadata.id)).toEqual(["stock"]);
          expect(toasts).toEqual(["Deleted 2 documents"]);
        },
      },
      {
        name: "refuses a character ROM without asking, and deletes nothing",
        input: { ids: ["alpha", "char-cs-1"] },
        confirm: false,
        arrange: async ({ call }) => {
          await waitFor(async () => expect(resultOf<{ total: number }>(await call("binrom_list_documents")).total).toBe(4));
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("Character ROM Editor") } });
          expect(stored).toHaveLength(3);
        },
      },
    ],
    binrom_open_file: [
      {
        name: "hands the file to the editor, as Open File does",
        input: { file: { name: "boot.rom", base64: Buffer.from([1, 2, 3]).toString("base64") } },
        assert: async (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { name: "boot.rom", size: 3, navigatingTo: "/tools/binary-rom-editor/edit" } });
          expect(setPendingFile).toHaveBeenCalledWith("AQID", "boot.rom", undefined);
          await waitFor(() => expect(push).toHaveBeenCalledWith("/tools/binary-rom-editor/edit"));
        },
      },
      {
        name: "hands over the bytes an S-record file describes, and says it decoded them",
        input: { file: { name: "boot.s19", text: "S1070000DEADBEEFC0\nS9030000FC\n" } },
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { name: "boot.s19", size: 4, decodedFrom: "s-record", navigatingTo: "/tools/binary-rom-editor/edit" } });
          expect(setPendingFile).toHaveBeenCalledWith(Buffer.from([0xde, 0xad, 0xbe, 0xef]).toString("base64"), "boot.s19", { baseAddress: 0, entryPoint: 0 });
        },
      },
      {
        name: "refuses an Intel HEX file that does not add up, with the line that is wrong",
        input: { file: { name: "boot.hex", text: ":04000000DEADBEEFC5\n:00000001FF\n" } },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringMatching(/^Intel HEX parse error at line 1: /) } });
          expect(setPendingFile).not.toHaveBeenCalled();
          expect(push).not.toHaveBeenCalled();
        },
      },
      {
        // It was refused, with advice to use the Import page: the same file, one page on.
        name: "saves a file the session's storage has no room for to the library, and opens it from there",
        input: { file: { name: "big.rom", base64: "AA==" } },
        arrange: () => {
          setPendingFile.mockImplementation(() => {
            throw new DOMException("full", "QuotaExceededError");
          });
        },
        assert: async (outcome) => {
          const added = stored.find((doc) => doc.metadata.fileName === "big.rom");
          expect(added).toBeDefined();
          expect(outcome).toEqual({ ok: true, result: { name: "big.rom", size: 1, id: added!.metadata.id, navigatingTo: `/tools/binary-rom-editor/edit?id=${added!.metadata.id}` } });
          await waitFor(() => expect(push).toHaveBeenCalledWith(`/tools/binary-rom-editor/edit?id=${added!.metadata.id}`));
        },
      },
    ],
    binrom_go_to: [
      {
        name: "goes to the compare page",
        input: { page: "compare" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/compare/" } }),
      },
    ],
  },
});
