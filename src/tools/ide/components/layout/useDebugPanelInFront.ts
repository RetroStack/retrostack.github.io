/**
 * Telling the debugger which debug panel is in front.
 *
 * Step is one BASIC line while the BASIC Debug panel is the tab that is
 * selected in its tabset, and an instruction otherwise. The debugger store
 * has had a field for the panel in front all along, and nothing wrote it.
 *
 * The layout store counts every change to its model, so this reads the model
 * again on each one. On a small screen the strip of tabs keeps a selection of
 * its own and says so itself: `watching` is false there.
 *
 * @module tools/ide/components/layout/useDebugPanelInFront
 */
"use client";

import { useEffect } from "react";
import type { Model } from "flexlayout-react";
import { PANEL_IDS } from "@/tools/ide/lib/default-layout";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { isPanelInFront, useLayoutStore } from "@/tools/ide/store/layout-store";

export function useDebugPanelInFront(model: Model, watching: boolean): void {
  const revision = useLayoutStore((state) => state.revision);

  useEffect(() => {
    if (!watching) return;
    useDebuggerStore.getState().setActiveDebugPanel(isPanelInFront(model, PANEL_IDS.BASIC_DEBUG) ? PANEL_IDS.BASIC_DEBUG : null);
  }, [model, revision, watching]);
}
