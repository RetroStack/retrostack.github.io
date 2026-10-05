/**
 * The Character ROM Editor New page's agent tools.
 *
 * A create call builds the set as Create & Edit does, through `buildNewSet`,
 * and opens the id the library saved it under.
 *
 * @module tools/character-editor/views/add/useAddAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { UseCharacterLibraryResult } from "@/tools/character-editor/hooks/useCharacterLibrary";
import { describeSet, findSet } from "@/tools/character-editor/lib/agent/library";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { ADD_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { buildNewSet, copySources } from "@/tools/character-editor/lib/library/newSets";
import { editHref } from "@/tools/character-editor/lib/library/setActions";
import { createDefaultConfig } from "@/tools/character-editor/lib/types";

export interface AddAgentState {
  library: Pick<UseCharacterLibraryResult, "characterSets" | "loading" | "error" | "save">;
  push(href: string): void;
}

export function useAddAgentTools(state: AddAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const sets = () => {
    const { library } = latest.current;
    if (library.error) throw new AgentToolError("unavailable", `The library could not be read: ${library.error}`);
    return library.characterSets;
  };

  useAgentTools(
    ADD_SPECS,
    {
      charrom_create_set: async ({ name, width, height, characters, copyFrom, anchor, ...details }) => {
        if (!name.trim()) throw new AgentToolError("invalid-input", "A character set needs a name.");
        if (copyFrom !== undefined && characters !== undefined) throw new AgentToolError("invalid-input", "A copy has the characters of the set it copies; leave out characters.");
        if (copyFrom === undefined && anchor !== undefined) throw new AgentToolError("invalid-input", "The anchor places a resized copy; give copyFrom too.");
        const from = copyFrom === undefined ? null : findSet(sets(), copyFrom, "charrom_list_copy_sources");
        const config = { ...createDefaultConfig(), width: width ?? from?.config.width ?? 8, height: height ?? from?.config.height ?? 8 };
        const newDetails = {
          name,
          description: details.description ?? "",
          source: details.source ?? "",
          manufacturer: details.manufacturer ?? "",
          system: details.system ?? "",
          chip: details.chip ?? "",
          locale: details.locale ?? "",
          tags: details.tags ?? [],
        };
        const set = from
          ? buildNewSet(newDetails, { mode: "copy", config, from, anchor: anchor ?? "tl" })
          : buildNewSet(newDetails, { mode: "new", config, characterCount: characters ?? 256 });
        const id = await latest.current.library.save(set);
        return navigateAfterCall(latest.current.push, editHref(id), { id, width: config.width, height: config.height, characters: set.characters.length });
      },
      charrom_list_copy_sources: ({ search, offset = 0, limit = 50 }) => {
        const matched = copySources(sets(), search ?? "");
        return { matched: matched.length, offset, sets: matched.slice(offset, offset + limit).map(describeSet) };
      },
      charrom_go_to: (input) => charromGoToBinding(latest.current.push)(input),
    },
    { ready: !state.library.loading || state.library.error !== null },
  );
}
