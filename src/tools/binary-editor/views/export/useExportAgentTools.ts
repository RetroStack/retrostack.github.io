/**
 * The Export page's agent tools: read and set what the page will build, and
 * build it, as its controls and Export File do.
 *
 * @module tools/binary-editor/views/export/useExportAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { fileOutput, textOutput } from "@/core/agent/lib/files";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { EXPORT_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { exportDocument, exportPreview, exportProblem, sRecordFormatOf, withFormatExtension, type ExportSettings } from "@/tools/binary-editor/lib/export/exportSettings";
import type { AssemblyOptions, CArrayOptions, ExportFormat, IntelHexOptions, SRecordOptions } from "@/tools/binary-editor/lib/export/formats";
import { editHref } from "@/tools/binary-editor/lib/library/documentActions";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { useLatest } from "@/core/hooks/useLatest";

export interface ExportAgentState {
  id: string | null;
  document: BinaryDocument | null;
  loading: boolean;
  error: string | null;
  settings: ExportSettings;
  setFormat(format: ExportFormat): void;
  setFilename(filename: string): void;
  setCArrayOptions(options: CArrayOptions): void;
  setAssemblyOptions(options: AssemblyOptions): void;
  setIntelHexOptions(options: IntelHexOptions): void;
  setSRecordOptions(options: SRecordOptions): void;
  push(href: string): void;
  toast(message: string): void;
}

/** Which settings key holds each format's options; binary has none. */
const OPTIONS_KEY = { "c-array": "cArray", assembly: "assembly", "intel-hex": "intelHex", "s-record": "sRecord" } as const;

/** The options the page shows for a format, so a read reports what a user sees. */
function shownOptions(settings: ExportSettings, length: number) {
  const { format, cArray, assembly, intelHex, sRecord } = settings;
  if (format === "c-array") {
    const { arrayName, dataType, endian, bytesPerLine, uppercase, includeSize, usePragmaOnce, addConst } = cArray;
    const wide = dataType === "uint16_t" || dataType === "uint32_t";
    return { arrayName, dataType, ...(wide && { endian: endian ?? "little" }), bytesPerLine, uppercase, includeSize, usePragmaOnce, addConst };
  }
  if (format === "assembly") {
    const { label, syntax, numberFormat, bytesPerLine, startAddress, uppercase, includeSize, includeComments } = assembly;
    return { label, syntax, numberFormat, bytesPerLine, startAddress, uppercase, includeSize, includeComments };
  }
  if (format === "intel-hex") return { startAddress: intelHex.startAddress, bytesPerLine: intelHex.bytesPerLine };
  if (format === "s-record") return { format: sRecordFormatOf(sRecord, length), startAddress: sRecord.startAddress, bytesPerLine: sRecord.bytesPerLine };
  return {};
}

export function useExportAgentTools(state: ExportAgentState): void {
  const latest = useLatest(state);

  const loaded = () => {
    const { document, error } = latest.current;
    if (!document) throw new AgentToolError("not-found", error ?? "The document has not loaded.");
    return document;
  };

  const describe = () => {
    const { settings, document } = latest.current;
    const problem = document ? exportProblem(document.data, settings) : null;
    return { format: settings.format, filename: settings.filename, options: shownOptions(settings, document?.data.length ?? 0), ...(problem && { problem }) };
  };

  useAgentTools(
    EXPORT_SPECS,
    {
      binrom_get_export: () => {
        const document = loaded();
        const about = { id: latest.current.id, name: document.name, size: document.data.length };
        // Nothing is built of settings that cannot build a file; `describe` gives the reason.
        if (exportProblem(document.data, latest.current.settings)) return { document: about, ...describe(), preview: "" };
        const { lines, hasMore, totalLines } = exportPreview(exportDocument(document.data, latest.current.settings, "preview"));
        return {
          document: about,
          ...describe(),
          preview: lines.join("\n"),
          ...(hasMore && { moreLines: totalLines - lines.length }),
        };
      },
      binrom_set_export_options: async ({ format, filename, cArray, assembly, intelHex, sRecord }, ctx) => {
        loaded();
        const chosen = format ?? latest.current.settings.format;
        const given = { cArray, assembly, intelHex, sRecord };
        for (const [key, options] of Object.entries(given)) {
          if (options !== undefined && (chosen === "binary" || OPTIONS_KEY[chosen] !== key)) {
            throw new AgentToolError("conflict", `${key} options apply to another format; the format is ${chosen}.`);
          }
        }
        if (format !== undefined && format !== latest.current.settings.format) {
          const before = latest.current.settings.filename;
          ctx.commit(() => latest.current.setFormat(format));
          // The page swaps the extension in an effect once the format has changed.
          if (before) await ctx.waitFor(() => latest.current.settings.filename === withFormatExtension(before, format), { what: "the file name's extension" });
        }
        ctx.commit(() => {
          const { settings, setFilename, setCArrayOptions, setAssemblyOptions, setIntelHexOptions, setSRecordOptions } = latest.current;
          if (filename !== undefined) setFilename(filename);
          if (cArray) setCArrayOptions({ ...settings.cArray, ...cArray });
          if (assembly) setAssemblyOptions({ ...settings.assembly, ...assembly });
          if (intelHex) setIntelHexOptions({ ...settings.intelHex, ...intelHex });
          if (sRecord) setSRecordOptions({ ...settings.sRecord, ...sRecord });
        });
        return describe();
      },
      binrom_export_document: async ({ download, offset, limit }) => {
        const document = loaded();
        const problem = exportProblem(document.data, latest.current.settings);
        if (problem) throw new AgentToolError("invalid-input", problem);
        const result = exportDocument(document.data, latest.current.settings);
        const out =
          result.isText && typeof result.data === "string"
            ? textOutput(result.data, { name: result.fileName, type: result.mimeType, download, offset, limit })
            : await fileOutput(result.data as Uint8Array, { name: result.fileName, type: result.mimeType, download });
        if (out.downloaded) latest.current.toast(`Exported ${result.fileName}`);
        return out;
      },
      binrom_open_editor: () => {
        const { id, push } = latest.current;
        if (!id) throw new AgentToolError("not-found", "No document ID provided");
        // The document first, as the page's other tools ask for it: an address
        // that names one that did not open led to an editor with nothing in it.
        loaded();
        return navigateAfterCall(push, editHref(id));
      },
      binrom_go_to: (input) => binromGoToBinding(latest.current.push)(input),
    },
    { ready: !state.loading },
  );
}
