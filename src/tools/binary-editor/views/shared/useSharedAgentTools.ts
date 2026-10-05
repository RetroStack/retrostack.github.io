/**
 * The Shared page's agent tools: read the binary a share link carries, save
 * it to the library, or download it, as the page's buttons do.
 *
 * @module tools/binary-editor/views/shared/useSharedAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { fileOutput } from "@/core/agent/lib/files";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { SHARED_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { BINARY_EDITOR_PATH } from "@/tools/binary-editor/lib/library/documentActions";
import { hexDumpLines, sharedChecksum, sharedDocument } from "@/tools/binary-editor/lib/library/newDocuments";
import type { SharedBinaryData } from "@/tools/binary-editor/lib/storage/sharing";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";

export interface SharedAgentState {
  sharedData: SharedBinaryData | null;
  error: string | null;
  save(doc: BinaryDocument): Promise<void>;
  push(href: string): void;
  toast(message: string): void;
}

export function useSharedAgentTools(state: SharedAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const shared = () => {
    const { sharedData, error } = latest.current;
    if (!sharedData) throw new AgentToolError("not-found", error ?? "The share link has not been read yet.");
    return sharedData;
  };

  useAgentTools(
    SHARED_SPECS,
    {
      binrom_get_shared: () => {
        const { name, description, data } = shared();
        const { lines, moreBytes } = hexDumpLines(data);
        return {
          name,
          ...(description && { description }),
          size: data.length,
          checksum: sharedChecksum(data),
          preview: lines.map((line) => `${line.offset.toString(16).padStart(8, "0")}  ${line.hex}  ${line.ascii}`).join("\n"),
          ...(moreBytes > 0 && { moreBytes }),
        };
      },
      binrom_save_shared: async () => {
        const doc = sharedDocument(shared());
        await latest.current.save(doc);
        latest.current.toast("Saved to library");
        return navigateAfterCall(latest.current.push, `${BINARY_EDITOR_PATH}/edit?id=${doc.id}`, { id: doc.id, name: doc.name });
      },
      binrom_export_shared: async ({ download }) => {
        const { name, data } = shared();
        const out = await fileOutput(data, { name: `${name}.bin`, type: "application/octet-stream", download });
        if (out.downloaded) latest.current.toast("File downloaded");
        return out;
      },
      binrom_go_to: (input) => binromGoToBinding(latest.current.push)(input),
    },
    { ready: state.sharedData !== null || state.error !== null },
  );
}
