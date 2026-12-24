/**
 * The binary import page's agent tools: import a ROM file, a bundled example or what the Binary ROM Editor sent in one call, as the
 * wizard's steps do, and leave for another page.
 *
 * @module tools/character-editor/views/import/binary/useImportAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { importBinary, latestDeps, type HandedOffBytes, type ImportDeps } from "@/tools/character-editor/lib/agent/imports";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { IMPORT_BINARY_SPECS } from "@/tools/character-editor/lib/agent/specs";

export interface BinaryImportAgentState extends ImportDeps {
  /** What the Binary ROM Editor sent, when the page was opened from it. */
  handedOff: HandedOffBytes | null;
}

export function useImportAgentTools(state: BinaryImportAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  useAgentTools(IMPORT_BINARY_SPECS, {
    charrom_import_binary: (input) => importBinary(input, { ...latestDeps(latest), handedOff: latest.current.handedOff }),
    charrom_go_to: (input) => charromGoToBinding(latest.current.push)(input),
  });
}
