/**
 * The Export page's agent tools, run against the real page and exporters,
 * over a stand-in library holding one document.
 */
const push = jest.fn();
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("id=doc-1"),
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn() }),
  usePathname: () => "/tools/binary-rom-editor/export",
}));

const toasts: string[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    showToast: (message: string, kind = "info") => toasts.push(kind === "success" ? message : `${kind}: ${message}`),
    success: (message: string) => toasts.push(message),
    error: (message: string) => toasts.push(`error: ${message}`),
    info: jest.fn(),
    warning: jest.fn(),
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

const DOC: BinaryDocument = {
  id: "doc-1",
  name: "kernal.rom",
  metadata: { id: "doc-1", name: "kernal.rom", fileName: "kernal.rom", fileSize: 4, origin: "uploaded", createdAt: 0, updatedAt: 0 },
  data: new Uint8Array([0xde, 0xad, 0xbe, 0xef]),
  regions: [],
  bookmarks: [],
};
// Stable, as the real hook's are: the page reloads the document whenever they change.
const library = { getById: async (id: string) => (id === "doc-1" ? DOC : null), loadCharacterRom: async () => null };
jest.mock("@/tools/binary-editor/hooks/useBinaryLibrary", () => ({ useBinaryLibrary: () => library }));

const downloads: string[] = [];
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (_blob: Blob, name: string) => downloads.push(name),
}));

import { screen } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { EXPORT_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page } from "@/tools/binary-editor/views/export/Page";

jest.setTimeout(30_000);

beforeEach(() => {
  toasts.length = 0;
  downloads.length = 0;
  push.mockReset();
});

const choosing =
  (input: Record<string, unknown>) =>
  async ({ call }: AgentContractContext) => {
    expect(await call("binrom_set_export_options", input)).toMatchObject({ ok: true });
  };
const result = <T,>(outcome: AgentResult) => (outcome.ok ? outcome.result : undefined) as T;

runAgentContracts({
  surface: "/tools/binary-rom-editor/export",
  specs: EXPORT_SPECS,
  render: () => <Page />,
  snapshot: () => null,
  callTimeoutMs: 20_000,
  cases: {
    binrom_get_export: [
      {
        name: "reads the document, the format and file name it starts with, and the preview",
        input: {},
        assert: (outcome) =>
          expect(outcome).toEqual({
            ok: true,
            result: { document: { id: "doc-1", name: "kernal.rom", size: 4 }, format: "binary", filename: "kernal", options: {}, preview: "0000: DE AD BE EF" },
          }),
      },
    ],
    binrom_set_export_options: [
      {
        name: "chooses a format, which swaps the extension, then sets its options; the preview follows",
        input: { format: "c-array", cArray: { arrayName: "rom", dataType: "uint16_t", endian: "big" } },
        arrange: choosing({ filename: "kernal.bin" }),
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { format: "c-array", filename: "kernal.h", options: { arrayName: "rom", dataType: "uint16_t", endian: "big" } } });
          expect(await screen.findByText(/0xDEAD, 0xBEEF/)).toBeInTheDocument();
        },
      },
      {
        name: "sets a file name typed after the format",
        input: { format: "intel-hex", filename: "out.ihex", intelHex: { startAddress: 0x100, bytesPerLine: 2 } },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { filename: "out.ihex", options: { startAddress: 0x100, bytesPerLine: 2 } } }),
      },
      {
        name: "refuses one format's options while another is chosen",
        input: { sRecord: { format: "S28" } },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("binary") } }),
      },
    ],
    binrom_export_document: [
      {
        name: "returns a text format as the text Copy copies",
        input: {},
        arrange: choosing({ format: "intel-hex", intelHex: { startAddress: 0x100, bytesPerLine: 2 } }),
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "kernal.hex", downloaded: false, text: ":02010000DEAD72\n:02010200BEEF4E\n:00000001FF\n" } });
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "returns a binary inline",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { name: "kernal.bin", size: 4, base64: "3q2+7w==" } }),
      },
      {
        name: "saves the file when asked, with Export File's toast",
        input: { download: true },
        arrange: choosing({ format: "assembly" }),
        assert: (outcome) => {
          expect(result<{ downloaded: boolean }>(outcome).downloaded).toBe(true);
          expect(downloads).toEqual(["kernal.asm"]);
          expect(toasts).toEqual(["Exported kernal.asm"]);
        },
      },
    ],
    binrom_open_editor: [
      {
        name: "goes back to the document's editor",
        input: {},
        assert: (outcome) => expect(outcome).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/edit?id=doc-1" } }),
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
