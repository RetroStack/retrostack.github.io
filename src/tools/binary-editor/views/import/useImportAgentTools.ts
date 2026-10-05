/**
 * The Import page's agent tool: parse a file and save it to the library in
 * one call, as choosing a format, uploading and Import to Library do. The
 * page then shows the import as done, as it does after the button.
 *
 * @module tools/binary-editor/views/import/useImportAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { readFileArgument } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { IMPORT_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { describeImportError, importFile, type ImportResult } from "@/tools/binary-editor/lib/import/formats";
import { importedDocument } from "@/tools/binary-editor/lib/library/newDocuments";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { formatFileSize } from "@/tools/binary-editor/lib/utils/formatting";

export interface ImportAgentState {
  save(doc: BinaryDocument): Promise<void>;
  /** Shows the import as done on the page. */
  showImported(result: ImportResult, name: string): void;
  push(href: string): void;
  toast(message: string): void;
}

export function useImportAgentTools(state: ImportAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  useAgentTools(IMPORT_SPECS, {
    binrom_import_file: async ({ file, format = "auto", name = "" }, ctx) => {
      const { bytes, name: fileName } = await readFileArgument(file);
      if (bytes.length > MAX_FILE_SIZE) throw new AgentToolError("invalid-input", `File too large. Maximum size is ${formatFileSize(MAX_FILE_SIZE)}.`);
      let result: ImportResult;
      try {
        result = await importFile(new File([new Uint8Array(bytes)], fileName), format);
      } catch (error) {
        const { message, line, content } = describeImportError(error);
        throw new AgentToolError("invalid-input", content === undefined ? message : `${message}\n${line !== undefined ? `${line}: ` : ""}${content}`);
      }
      const doc = importedDocument(result, name);
      await latest.current.save(doc);
      latest.current.toast(`Imported "${doc.name}" (${formatFileSize(result.data.length)})`);
      ctx.commit(() => latest.current.showImported(result, doc.name));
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
