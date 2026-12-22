/**
 * The Character ROM Editor Shared page's agent tools: reading the set a link
 * carries, glyphs as rows of text, and saving it as Save to Library does.
 *
 * @module tools/character-editor/views/shared/useSharedAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { SHARED_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { characterRows } from "@/tools/character-editor/lib/glyphText";
import type { SharedSet } from "@/tools/character-editor/lib/library/newSets";
import { editHref } from "@/tools/character-editor/lib/library/setActions";

export interface SharedAgentState {
  loading: boolean;
  error: string | null;
  shared: SharedSet | null;
  /** The name in the page's Save as field. */
  importName: string;
  /** Saves the link's set under a name, as the page's button does, and answers what it was saved as. */
  saveShared(shared: SharedSet, name: string): Promise<{ id: string; name: string }>;
  push(href: string): void;
}

export function useSharedAgentTools(state: SharedAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const shared = () => {
    const { shared: set, error } = latest.current;
    if (!set) throw new AgentToolError("unavailable", error ?? "This page's link carries no character set.");
    return set;
  };

  useAgentTools(
    SHARED_SPECS,
    {
      charrom_get_shared: ({ offset = 0, limit = 16 }) => {
        const set = shared();
        return {
          name: set.name,
          ...(set.description && { description: set.description }),
          width: set.config.width,
          height: set.config.height,
          characters: set.characters.length,
          glyphs: set.characters.slice(offset, offset + limit).map((character, index) => ({ index: offset + index, rows: characterRows(character) })),
        };
      },
      charrom_save_shared: async ({ name }) => {
        const saved = await latest.current.saveShared(shared(), name ?? latest.current.importName);
        return navigateAfterCall(latest.current.push, editHref(saved.id), saved);
      },
      charrom_go_to: (input) => charromGoToBinding(latest.current.push)(input),
    },
    { ready: !state.loading },
  );
}
