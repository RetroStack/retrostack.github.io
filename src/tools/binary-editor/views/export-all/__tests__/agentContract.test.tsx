/**
 * The Binary ROM Editor Export All page's agent tools, run against the real
 * page. Only the storage is replaced, as in the page's own test.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/binary-rom-editor/export-all"));
jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

let stored: SerializedBinaryDocument[] = [];
jest.mock("@/tools/binary-editor/lib/storage/documents", () => ({
  indexedDBDocumentStorage: {
    getAllSerializedDocuments: async () => stored,
    backend: async () => "indexeddb",
  },
}));

import { waitFor } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { resultOf, runAgentContracts } from "@/core/agent/testing/runAgentContracts";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { downloads, navigation, toasts } from "@/core/lib/__tests__/moduleMocks";
import { EXPORT_ALL_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { createSerializedDocument, ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";
import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page } from "@/tools/binary-editor/views/export-all/Page";
const { push } = navigation;

jest.setTimeout(30_000);

beforeEach(() => {
  stored = [
    createSerializedDocument("Alpha", { manufacturer: "Acme", updatedAt: 1_700_000_300_000 }),
    createSerializedDocument("Beta", { manufacturer: "Bolt", updatedAt: 1_700_000_200_000 }, ramp(32)),
    createSerializedDocument("Gamma", { manufacturer: "Acme", updatedAt: 1_700_000_100_000 }),
  ];
  toasts.length = 0;
  downloads.length = 0;
  push.mockReset();
  localStorage.clear();
});

const exported = (outcome: AgentResult) => JSON.parse(resultOf<{ text: string }>(outcome).text) as { format: string; count: number; documents: SerializedBinaryDocument[] };

runAgentContracts({
  surface: "/tools/binary-rom-editor/export-all",
  specs: EXPORT_ALL_SPECS,
  render: () => (
    <ToolProvider config={binaryEditorConfig}>
      <Page />
    </ToolProvider>
  ),
  snapshot: () => downloads.length,
  callTimeoutMs: 20_000,
  cases: {
    binrom_list_documents: [
      {
        name: "lists the documents the page shows, with their ids",
        input: {},
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { total: 3, matched: 3 } });
          expect(resultOf<{ documents: { id: string }[] }>(outcome).documents.map((doc) => doc.id).sort()).toEqual(["alpha", "beta", "gamma"]);
        },
      },
      {
        name: "filters as the filter bar does",
        input: { manufacturers: ["Bolt"] },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { total: 3, matched: 1, documents: [{ id: "beta", size: 32 }] } }),
      },
    ],
    binrom_export_documents: [
      {
        name: "returns Export's JSON for the documents named, as stored, without saving a file",
        input: { ids: ["Gamma", "alpha"] },
        assert: (outcome) => {
          const file = exported(outcome);
          expect(resultOf<{ documents: number; downloaded: boolean; name: string }>(outcome)).toMatchObject({
            documents: 2,
            downloaded: false,
            name: expect.stringMatching(/^binary-documents-export-\d{4}-\d\d-\d\d\.json$/),
          });
          expect(file).toMatchObject({ format: "retrostack-binary-documents", count: 2 });
          // In the library's order, as the page writes them.
          expect(file.documents.map((entry) => entry.metadata.id)).toEqual(["alpha", "gamma"]);
          expect(file.documents[0]!.binaryData).toBe(stored[0]!.binaryData);
          expect(downloads).toHaveLength(0);
          expect(toasts).toEqual([]);
        },
      },
      {
        name: "exports every document the page shows, as Select All then Export does, saving the file with the page's toast",
        input: { all: true, download: true },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { documents: 3, downloaded: true } });
          await waitFor(() => expect(downloads).toHaveLength(1));
          expect(downloads[0]!.name).toMatch(/^binary-documents-export-/);
          expect(toasts.map((toast) => toast.message)).toEqual(["Exported 3 documents"]);
        },
      },
      {
        name: "asks for the documents by id or for all of them, not both and not neither",
        input: {},
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await call("binrom_export_documents", { ids: ["alpha"], all: true })).toMatchObject({ ok: false, error: { code: "invalid-input" } });
          expect(await call("binrom_export_documents", { ids: ["nobody"] })).toMatchObject({ ok: false, error: { code: "not-found" } });
        },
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
