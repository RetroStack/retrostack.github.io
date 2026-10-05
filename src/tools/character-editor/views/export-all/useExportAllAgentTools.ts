/**
 * The Character ROM Editor Export All page's agent tools: listing through the
 * page's own filters, and building the file Export writes.
 *
 * @module tools/character-editor/views/export-all/useExportAllAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { textOutput } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { findSet, listSets } from "@/tools/character-editor/lib/agent/library";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { EXPORT_ALL_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { exportAllFile } from "@/tools/character-editor/lib/exports/exportAll";
import type { LibraryFilterState, SortDirection, SortField } from "@/tools/character-editor/lib/library/filters";
import type { SerializedCharacterSet } from "@/tools/character-editor/lib/types";

export interface ExportAllAgentState {
  characterSets: SerializedCharacterSet[];
  loading: boolean;
  error: string | null;
  filters: LibraryFilterState;
  sortField: SortField;
  sortDirection: SortDirection;
  /** What the page shows after its filters, which Select All selects. */
  filteredSets: SerializedCharacterSet[];
  sizes: { width: number; height: number }[];
  showToast(message: string, type: "success"): void;
  push(href: string): void;
}

export function useExportAllAgentTools(state: ExportAllAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const sets = () => {
    const { characterSets, error } = latest.current;
    if (error) throw new AgentToolError("unavailable", `The library could not be read: ${error}`);
    return characterSets;
  };

  useAgentTools(
    EXPORT_ALL_SPECS,
    {
      charrom_list_sets: (input) => {
        const { filters, sortField, sortDirection, sizes } = latest.current;
        return listSets(sets(), input, { filters, sortField, sortDirection, sizes });
      },
      charrom_export_sets: ({ ids, all, download, offset, limit }) => {
        if ((ids === undefined) === (all !== true)) throw new AgentToolError("invalid-input", "Give the sets to export as ids, or all: true for every set the page shows.");
        const chosen = new Set((all ? latest.current.filteredSets : ids!.map((ref) => findSet(sets(), ref))).map((set) => set.metadata.id));
        if (chosen.size === 0) throw new AgentToolError("invalid-input", "The page's filters show no sets to export.");
        // In the library's order, as the page's Export writes them.
        const selected = sets().filter((set) => chosen.has(set.metadata.id));
        const { json, filename } = exportAllFile(selected);
        const output = textOutput(json, { name: filename, type: "application/json", download, offset, limit });
        if (download) latest.current.showToast(`Exported ${selected.length} character set${selected.length !== 1 ? "s" : ""}`, "success");
        return { sets: selected.length, ...output };
      },
      charrom_go_to: (input) => charromGoToBinding(latest.current.push)(input),
    },
    { ready: !state.loading || state.error !== null },
  );
}
