/**
 * `binrom_open_editor` on an export page whose document did not open.
 *
 * It went to the editor for whatever id the address had, a document that is
 * not there included, where every other tool of the page refuses. It asks for
 * the document first now, as they do.
 */
import { mountAgentSurface } from "@/core/agent/testing/runAgentContracts";
import type { ExportSettings } from "@/tools/binary-editor/lib/export/exportSettings";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { useExportAgentTools, type ExportAgentState } from "@/tools/binary-editor/views/export/useExportAgentTools";

const push = jest.fn();
const nothing = () => {};
const state = (over: Partial<ExportAgentState>): ExportAgentState => ({
  id: "doc-1",
  document: null,
  loading: false,
  error: null,
  // No tool this test calls reads the settings.
  settings: {} as ExportSettings,
  setFormat: nothing,
  setFilename: nothing,
  setCArrayOptions: nothing,
  setAssemblyOptions: nothing,
  setIntelHexOptions: nothing,
  setSRecordOptions: nothing,
  push,
  toast: nothing,
  ...over,
});

function Tools({ of }: { of: ExportAgentState }) {
  useExportAgentTools(of);
  return null;
}

const DOC = { id: "x&charSetId=y", name: "kernal.rom", data: new Uint8Array(4) } as BinaryDocument;
const open = async (of: ExportAgentState) => {
  const { ctx } = await mountAgentSurface(<Tools of={of} />, { surface: "/tools/binary-rom-editor/export" });
  return ctx.call("binrom_open_editor", {});
};

beforeEach(() => push.mockReset());

describe("binrom_open_editor", () => {
  it("refuses where the document did not open, with the page's own reason", async () => {
    expect(await open(state({ id: "gone", error: "Document not found" }))).toEqual({ ok: false, error: { code: "not-found", message: "Document not found" } });
    expect(push).not.toHaveBeenCalled();
  });

  it("refuses where the address names no document", async () => {
    expect(await open(state({ id: null }))).toMatchObject({ ok: false, error: { code: "not-found" } });
  });

  it("goes to the editor of the document that is open, its id written as one value", async () => {
    expect(await open(state({ id: DOC.id, document: DOC }))).toEqual({ ok: true, result: { navigatingTo: "/tools/binary-rom-editor/edit?id=x%26charSetId%3Dy" } });
  });
});
