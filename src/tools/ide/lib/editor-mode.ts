/**
 * Switching the editor between assembly and BASIC, with the panels each mode
 * brings.
 *
 * @module tools/ide/lib/editor-mode
 */

import {
  ASSEMBLY_ONLY_PANEL_IDS,
  ASSEMBLY_PANEL_IDS,
  BASIC_PANEL_IDS,
  PANEL_IDS,
} from "@/tools/ide/lib/default-layout";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { EditorMode } from "@/tools/ide/store/editor-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { GROUP_ASSEMBLY, GROUP_BASIC, useLayoutStore } from "@/tools/ide/store/layout-store";

/**
 * Switch the editor between assembly and BASIC.
 *
 * Three things had to happen here and only the first one did.
 *
 * The panel groups were toggled rather than shown, and only when *none* of
 * the group was visible — so with one BASIC panel already open, clicking Basic
 * changed the mode and nothing else. The other mode's panels were never
 * withdrawn, so switching back to Assembly left BASIC Output, BASIC Debug and
 * BASIC Variables sitting in the workspace. And no tab was ever selected, so
 * the editor could be present but behind whatever happened to be on top —
 * clicking Basic landed the user on "BASIC Variables" instead of their source.
 *
 * The editor itself belongs to both modes, so it is added rather than
 * withdrawn, and it is what gets selected either way.
 */
export function switchEditorMode(mode: EditorMode): void {
  const editor = useEditorStore.getState();
  const layout = useLayoutStore.getState();
  if (editor.editorMode !== mode) editor.setEditorMode(mode);

  if (mode === "assembly") {
    layout.showPanelGroup(GROUP_ASSEMBLY, ASSEMBLY_PANEL_IDS);
    layout.hidePanelGroup(GROUP_BASIC, BASIC_PANEL_IDS);
  } else {
    layout.showPanelGroup(GROUP_BASIC, BASIC_PANEL_IDS);
    layout.hidePanelGroup(GROUP_ASSEMBLY, ASSEMBLY_ONLY_PANEL_IDS);
  }

  layout.addPanel(PANEL_IDS.EDITOR);
  layout.selectPanel(PANEL_IDS.EDITOR);
}

/**
 * Put the editor back in assembly when the machine it is now on has no BASIC.
 *
 * Called when a machine's config has loaded, which is when that is known.
 * Switching from a machine with BASIC to one without, while in BASIC mode,
 * left the editor in a mode the toolbar no longer offers and whose Build did
 * nothing.
 */
export function leaveBasicWithoutDialect(config: MachineConfig): void {
  const editor = useEditorStore.getState();
  // The config import is async; one for a machine the editor has left says nothing about this one.
  if (editor.machineId !== config.id) return;
  if (editor.editorMode === "basic" && !config.basicDialect) switchEditorMode("assembly");
}
