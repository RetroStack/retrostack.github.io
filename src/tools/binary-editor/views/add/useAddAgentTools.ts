/**
 * The New page's agent tools: create a document in one call, as the page's
 * three steps do, and list what it can be copied from.
 *
 * @module tools/binary-editor/views/add/useAddAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { UseBinaryLibraryResult } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { binromGoToBinding } from "@/tools/binary-editor/lib/agent/navigation";
import { ADD_SPECS } from "@/tools/binary-editor/lib/agent/specs";
import { BINARY_EDITOR_PATH } from "@/tools/binary-editor/lib/library/documentActions";
import { copySources, createdDocument, filledBytes } from "@/tools/binary-editor/lib/library/newDocuments";

export interface AddAgentState {
  library: UseBinaryLibraryResult;
  push(href: string): void;
}

export function useAddAgentTools(state: AddAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const sources = (search = "") => {
    const { library } = latest.current;
    if (library.error) throw new AgentToolError("unavailable", `The library could not be read: ${library.error}`);
    return copySources(library.documents, library.isCharacterRom, search);
  };

  useAgentTools(
    ADD_SPECS,
    {
      binrom_list_copy_sources: ({ search, offset = 0, limit = 50 }) => {
        const matched = sources(search);
        return {
          matched: matched.length,
          offset,
          documents: matched.slice(offset, offset + limit).map(({ metadata }) => ({
            id: metadata.id,
            name: metadata.name,
            size: metadata.fileSize,
            ...(metadata.description && { description: metadata.description }),
          })),
        };
      },
      binrom_create_document: async ({ name, size, fill, copyFrom, ...details }) => {
        if (!name.trim()) throw new AgentToolError("invalid-input", "Please provide a name for the document");
        const { library, push } = latest.current;
        let data: Uint8Array;
        if (copyFrom !== undefined) {
          if (size !== undefined || fill !== undefined) throw new AgentToolError("invalid-input", "A copy takes its size and bytes from its source; leave out size and fill.");
          const candidates = sources();
          const byId = candidates.find((doc) => doc.metadata.id === copyFrom);
          const named = candidates.filter((doc) => doc.metadata.name.trim().toLowerCase() === copyFrom.trim().toLowerCase());
          if (!byId && named.length > 1) throw new AgentToolError("invalid-input", `${named.length} documents are named "${copyFrom}"; give one of their ids: ${named.map((doc) => doc.metadata.id).join(", ")}.`);
          const source = byId ?? named[0];
          if (!source) throw new AgentToolError("not-found", `No document to copy has the id or name "${copyFrom}" (see binrom_list_copy_sources; character ROMs are copied with binrom_duplicate_document).`);
          const loaded = await library.getById(source.metadata.id);
          if (!loaded) throw new AgentToolError("not-found", "Failed to load source document");
          data = new Uint8Array(loaded.data);
        } else {
          data = filledBytes(size ?? 4096, fill ?? "zero");
        }
        const doc = createdDocument({ name, ...details }, data);
        await library.save(doc);
        return navigateAfterCall(push, `${BINARY_EDITOR_PATH}/edit?id=${doc.id}`, { id: doc.id, name: doc.name, size: data.length });
      },
      binrom_go_to: (input) => binromGoToBinding(latest.current.push)(input),
    },
    { ready: !state.library.loading || state.library.error !== null },
  );
}
