/**
 * The Import page's agent tool: parse a file and save it to the library in
 * one call, as choosing a format, uploading and Import to Library do. The
 * page then shows the import as done, as it does after the button.
 *
 * @module tools/binary-editor/views/import/useImportAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { IMPORT_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { refusedFile } from "@/tools/binary-editor/lib/agent/openFile";
import { importFile, type ImportResult } from "@/tools/binary-editor/lib/import/formats";
import { importedDocument } from "@/tools/binary-editor/lib/library/newDocuments";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { readRomArgument } from "@/tools/binary-editor/lib/library/documentActions";
import { useLatest } from "@/core/hooks/useLatest";
import { asFile } from "@/core/agent/lib/files";

export interface ImportAgentState {
  save(doc: BinaryDocument): Promise<void>;
  /** Shows the import as done on the page, for the document saved under `id`. */
  showImported(result: ImportResult, name: string, id: string): void;
  push(href: string): void;
  toast(message: string): void;
}

export function useImportAgentTools(state: ImportAgentState): void {
  const latest = useLatest(state);

  useAgentTools(IMPORT_SPECS, {
    binrom_import_file: async ({ file, format = "auto", name = "" }, ctx) => {
      const { bytes, name: fileName } = await readRomArgument(file);
      let result: ImportResult;
      try {
        result = await importFile(asFile({ name: fileName, bytes }), format);
      } catch (error) {
        throw refusedFile(error);
      }
      const doc = importedDocument(result, name);
      await latest.current.save(doc);
      latest.current.toast(`Imported "${doc.name}" (${formatFileSize(result.data.length)})`);
      ctx.commit(() => latest.current.showImported(result, doc.name, doc.id));
      return {
        id: doc.id,
        name: doc.name,
        format: result.format,
        size: result.data.length,
        ...(result.startAddress !== undefined && { startAddress: result.startAddress, endAddress: result.endAddress ?? result.startAddress }),
        ...(result.entryPoint !== undefined && { entryPoint: result.entryPoint }),
        warnings: result.warnings,
      };
    },
    binrom_go_to: (input) => binromGoToBinding(latest.current.push)(input),
  });
}
