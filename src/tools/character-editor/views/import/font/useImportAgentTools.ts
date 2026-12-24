/**
 * The font import page's agent tools: import a TrueType, OpenType or WOFF font, rasterized in one call, as the
 * wizard's steps do, and leave for another page.
 *
 * @module tools/character-editor/views/import/font/useImportAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { importFont, latestDeps, type ImportDeps } from "@/tools/character-editor/lib/agent/imports";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { IMPORT_FONT_SPECS } from "@/tools/character-editor/lib/agent/import/specs";
import { useLatest } from "@/core/hooks/useLatest";

export function useImportAgentTools(state: ImportDeps): void {
  const latest = useLatest(state);

  useAgentTools(IMPORT_FONT_SPECS, {
    charrom_import_font: (input) => importFont(input, latestDeps(latest)),
    charrom_go_to: (input) => charromGoToBinding(latest.current.push)(input),
  });
}
