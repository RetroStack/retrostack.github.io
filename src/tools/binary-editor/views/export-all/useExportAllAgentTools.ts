/**
 * The Binary ROM Editor Export All page's agent tools: listing through the
 * page's own filters, and building the file Export writes.
 *
 * @module tools/binary-editor/views/export-all/useExportAllAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { textOutput } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { useLatest } from "@/core/hooks/useLatest";
import type { UseBinaryLibraryResult } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { findDocument, libraryDocuments, listDocuments } from "@/tools/binary-editor/lib/agent/library";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { EXPORT_ALL_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { exportAllFile, exportedDocumentsMessage } from "@/tools/binary-editor/lib/export/exportAll";

export interface ExportAllAgentState {
  /** The page's library: its documents, and the filters and sort that Select All goes by. */
  library: UseBinaryLibraryResult;
  showToast(message: string, type: "success"): void;
  push(href: string): void;
}

export function useExportAllAgentTools(state: ExportAllAgentState): void {
  const latest = useLatest(state);

  useAgentTools(
    EXPORT_ALL_SPECS,
    {
      binrom_list_documents: (input) => listDocuments(latest.current.library, input),
      binrom_export_documents: ({ ids, all, download, offset, limit }) => {
        const { library, showToast } = latest.current;
        const documents = libraryDocuments(library);
        if ((ids === undefined) === (all !== true)) {
          throw new AgentToolError("invalid-input", "Give the documents to export as ids, or all: true for every document the page shows.");
        }
        const chosen = new Set((all ? library.filteredDocuments : ids!.map((ref) => findDocument(documents, ref))).map((doc) => doc.metadata.id));
        if (chosen.size === 0) throw new AgentToolError("invalid-input", "The page's filters show no documents to export.");
        // In the library's order, as the page's Export writes them.
        const selected = documents.filter((doc) => chosen.has(doc.metadata.id));
        const { json, filename } = exportAllFile(selected);
        const output = textOutput(json, { name: filename, type: "application/json", download, offset, limit });
        if (download) showToast(exportedDocumentsMessage(selected.length), "success");
        return { documents: selected.length, ...output };
      },
      binrom_go_to: (input) => binromGoToBinding(latest.current.push)(input),
    },
    { ready: !state.library.loading || state.library.error !== null },
  );
}
