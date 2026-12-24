/**
 * The text import page's agent tools: import byte values pasted or read from a text file in one call, as the
 * wizard's steps do, and leave for another page.
 *
 * @module tools/character-editor/views/import/text/useImportAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { importText, latestDeps, type ImportDeps } from "@/tools/character-editor/lib/agent/imports";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { IMPORT_TEXT_SPECS } from "@/tools/character-editor/lib/agent/specs";

export function useImportAgentTools(state: ImportDeps): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  useAgentTools(IMPORT_TEXT_SPECS, {
    charrom_import_text: (input) => importText(input, latestDeps(latest)),
    charrom_go_to: (input) => charromGoToBinding(latest.current.push)(input),
  });
}
