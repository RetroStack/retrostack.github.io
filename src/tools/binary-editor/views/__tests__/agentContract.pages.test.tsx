/**
 * The agent tools on the Binary ROM Editor's New, Import and Shared pages,
 * run against the real pages. Only storage is replaced, with a store that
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
    showToast: (message: string, kind = "info") => toasts.push(kind === "success" ? message : `${kind}: ${message}`),
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => ({
  characterStorage: { getAll: async () => [], getById: async () => null, save: async () => "" },
}));

let stored: SerializedBinaryDocument[] = [];
const saveDocument = async (doc: BinaryDocument) => {
  stored = [...stored, { metadata: doc.metadata, binaryData: Buffer.from(doc.data).toString("base64"), regions: doc.regions, bookmarks: doc.bookmarks }];
};
jest.mock("@/tools/binary-editor/lib/storage/documents", () => ({
  indexedDBDocumentStorage: {
    getAllSerializedDocuments: async () => stored,
    loadDocument: async (id: string): Promise<BinaryDocument | null> => {
      const doc = stored.find((d) => d.metadata.id === id);
      return doc ? { id, name: doc.metadata.name, metadata: doc.metadata, data: new Uint8Array(Buffer.from(doc.binaryData, "base64")), regions: [], bookmarks: [] } : null;
    },
    saveDocument: (doc: BinaryDocument) => saveDocument(doc),
    documentNameExists: async () => false,
  },
}));

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

import { fireEvent, screen, waitFor } from "@testing-library/react";
import { mountAgentSurface, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { ADD_SPECS, IMPORT_SPECS, SHARED_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { createSerializedDocument, ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import { encodeBinaryData } from "@/tools/binary-editor/lib/storage/sharing";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";
import type { BinaryDocument, SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page as AddPage } from "@/tools/binary-editor/views/add/Page";
import { Page as ImportPage } from "@/tools/binary-editor/views/import/Page";
import { Page as SharedPage } from "@/tools/binary-editor/views/shared/Page";
import { downloads, navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.setTimeout(30_000);

const SHARE = { name: "Shared boot", description: "From a friend", data: new Uint8Array([0x41, 0x42, 0x43, 0x00, 0xff]) };

beforeEach(() => {
  stored = [createSerializedDocument("Boot ROM", { description: "The BIOS" }, ramp(32)), createSerializedDocument("Monitor", {}, ramp(8))];
  toasts.length = 0;
  downloads.length = 0;
  push.mockReset();
  window.location.hash = `#${encodeBinaryData(SHARE.name, SHARE.data, SHARE.description)}`;
});

const newest = () => stored[stored.length - 1]!;
const bytesOf = (doc: SerializedBinaryDocument) => [...Buffer.from(doc.binaryData, "base64")];

runAgentContracts({
  surface: "/tools/binary-rom-editor/add",
  specs: ADD_SPECS,
  render: () => <AddPage />,
  snapshot: () => stored.length,
  callTimeoutMs: 20_000,
  cases: {
    binrom_create_document: [
      {
        name: "creates an empty document of the size and fill asked for, with its details, and opens it",
        input: { name: " Blank ", size: 4, fill: "ff", manufacturer: "Acme", tags: ["new"] },
        assert: async (outcome) => {
          const doc = newest();
          expect(outcome).toEqual({ ok: true, result: { id: doc.metadata.id, name: "Blank", size: 4, navigatingTo: `/tools/binary-rom-editor/edit?id=${doc.metadata.id}` } });
          expect(doc.metadata).toMatchObject({ name: "Blank", origin: "created", manufacturer: "Acme", source: "yourself", tags: ["new"] });
          expect(bytesOf(doc)).toEqual([0xff, 0xff, 0xff, 0xff]);
          await waitFor(() => expect(push).toHaveBeenCalledWith(`/tools/binary-rom-editor/edit?id=${doc.metadata.id}`));
        },
      },
      {
        name: "makes 4 KB of zeroes when no size or fill is given, as the page starts",
        input: { name: "Default" },
        assert: () => {
          expect(bytesOf(newest())).toEqual(new Array(4096).fill(0));
        },
      },
      {
        name: "copies another document's bytes, found by its name",
        input: { name: "Copy", copyFrom: "monitor" },
        assert: () => {
          expect(newest().metadata).toMatchObject({ name: "Copy", fileSize: 8, origin: "created" });
          expect(bytesOf(newest())).toEqual([...ramp(8)]);
        },
      },
      {
        name: "refuses a size or fill with a copy, which takes its source's",
        input: { name: "Copy", copyFrom: "monitor", size: 16 },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(stored).toHaveLength(2);
        },
      },
      {
        name: "says when there is no such document to copy",
        input: { name: "Copy", copyFrom: "Gone" },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "not-found", message: expect.stringContaining("binrom_list_copy_sources") } }),
      },
      {
        name: "refuses a blank name, as the page's Next does",
        input: { name: "   " },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    binrom_list_copy_sources: [
      {
        name: "lists what can be copied, searched as the page searches",
        input: { search: "bios" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { matched: 1, offset: 0, documents: [{ id: "boot-rom", name: "Boot ROM", size: 32, description: "The BIOS" }] } }),
      },
    ],
    binrom_go_to: [
      {
        name: "goes back to the library",
        input: { page: "library" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/" } }),
      },
    ],
  },
});

const INTEL_HEX = ":0401000041424344F1\n:00000001FF\n";

runAgentContracts({
  surface: "/tools/binary-rom-editor/import",
  specs: IMPORT_SPECS,
  render: () => (
    <ToolProvider config={binaryEditorConfig}>
      <ImportPage />
    </ToolProvider>
  ),
  snapshot: () => stored.length,
  callTimeoutMs: 20_000,
  cases: {
    binrom_import_file: [
      {
        name: "parses an Intel HEX file, saves it as Import to Library does, and the page shows it done",
        input: { file: { name: "boot.hex", text: INTEL_HEX } },
        assert: async (outcome) => {
          const doc = newest();
          expect(outcome).toEqual({
            ok: true,
            result: { id: doc.metadata.id, name: "boot", format: "intel-hex", size: 4, startAddress: 0x100, endAddress: 0x103, warnings: [] },
          });
          expect(doc.metadata).toMatchObject({ description: "Imported from intel-hex (address: 0x100)", tags: ["imported-intel-hex"] });
          expect(bytesOf(doc)).toEqual([0x41, 0x42, 0x43, 0x44]);
          expect(toasts).toEqual(['Imported "boot" (4 bytes)']);
          expect(await screen.findByText("Import Successful!")).toBeInTheDocument();
          // The page it leaves offers the document it made, as it does after the button.
          fireEvent.click(screen.getByRole("button", { name: "Open in Editor" }));
          expect(push).toHaveBeenCalledWith(`/tools/binary-rom-editor/edit?id=${doc.metadata.id}`);
        },
      },
      {
        name: "takes the format and name given",
        input: { file: { name: "data.txt", base64: Buffer.from([1, 2, 3]).toString("base64") }, format: "binary", name: "Raw" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Raw", format: "binary", size: 3 } });
          expect(newest().metadata.tags).toBeUndefined();
        },
      },
      {
        name: "says which line of a broken file failed, saving nothing",
        input: { file: { name: "bad.hex", text: ":0401000041424344F1\n:zz\n" }, format: "intel-hex" },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("2: :zz") } });
          expect(stored).toHaveLength(2);
        },
      },
      {
        // It came in as the text it is written in: forty-odd bytes of digits, letters and spaces.
        name: "imports a monitor's listing as the bytes it shows, at the address it names",
        input: { file: { name: "woz.txt", text: "FF00: A9 00 8D 00 02\nFF05: 60\n" } },
        assert: (outcome) => {
          const doc = newest();
          expect(outcome).toMatchObject({ ok: true, result: { format: "hex-dump", size: 6, startAddress: 0xff00, endAddress: 0xff05 } });
          expect(bytesOf(doc)).toEqual([0xa9, 0x00, 0x8d, 0x00, 0x02, 0x60]);
          expect(doc.metadata).toMatchObject({ baseAddress: 0xff00, tags: ["imported-hex-dump"] });
        },
      },
    ],
    binrom_go_to: [
      {
        name: "goes to the New page",
        input: { page: "add" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/add/" } }),
      },
    ],
  },
});

runAgentContracts({
  surface: "/tools/binary-rom-editor/shared",
  specs: SHARED_SPECS,
  render: () => <SharedPage />,
  snapshot: () => stored.length,
  callTimeoutMs: 20_000,
  cases: {
    binrom_get_shared: [
      {
        name: "reads what the link carries, with the page's checksum and hex preview",
        input: {},
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: true,
            result: { name: "Shared boot", description: "From a friend", size: 5, checksum: expect.stringMatching(/^[0-9A-F]{8}$/), preview: `00000000  41 42 43 00 FF${" ".repeat(33)}  ABC..` },
          }),
      },
    ],
    binrom_save_shared: [
      {
        name: "saves the binary to the library and opens it, with the page's toast",
        input: {},
        assert: (outcome) => {
          const doc = newest();
          expect(outcome).toEqual({ ok: true, result: { id: doc.metadata.id, name: "Shared boot", navigatingTo: `/tools/binary-rom-editor/edit?id=${doc.metadata.id}` } });
          expect(doc.metadata).toMatchObject({ fileName: "Shared boot.bin", description: "From a friend", origin: "uploaded" });
          expect(bytesOf(doc)).toEqual([...SHARE.data]);
          expect(toasts).toEqual(["Saved to library"]);
        },
      },
    ],
    binrom_export_shared: [
      {
        name: "returns the bytes inline",
        input: {},
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "Shared boot.bin", size: 5, downloaded: false, base64: Buffer.from(SHARE.data).toString("base64") } });
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "saves the file when asked, with the page's toast",
        input: { download: true },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { downloaded: true } });
          expect(downloads.map((download) => download.name)).toEqual(["Shared boot.bin"]);
          expect(toasts).toEqual(["File downloaded"]);
        },
      },
    ],
    binrom_go_to: [
      {
        name: "goes to the library",
        input: { page: "library" },
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/" } }),
      },
    ],
  },
});

describe("the Shared page's agent tools, when the link carries nothing", () => {
  it("say why, as the page does", async () => {
    window.location.hash = "";
    const { ctx } = await mountAgentSurface(<SharedPage />, { surface: "/tools/binary-rom-editor/shared", confirm: false, toastProvider: false });
    const nothingShared = { ok: false, error: { code: "not-found", message: expect.stringContaining("No shared data found") } };

    expect(await ctx.call("binrom_save_shared")).toMatchObject(nothingShared);
    // This read "the result is undefined", which a failed call's was: the reason went unread.
    expect(await ctx.call("binrom_get_shared")).toMatchObject(nothingShared);
  });
});
