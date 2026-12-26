"use client";

/**
 * The IDE on a screen too narrow to dock panels side by side.
 *
 * flexlayout splits the width between whatever is open, and the default layout
 * opens fourteen panels. Measured at 390px: the Monaco editor was **133px wide**
 * and 6 of the 14 tabs sat off the right edge of the strip; at 820px it was
 * 284px with 3 tabs unreachable. Neither is an editor anyone can type in.
 *
 * So below `lg` the dock is replaced by one panel at a time, chosen from a
 * scrollable strip. The panels themselves are unchanged — this renders the same
 * `renderPanel` the dock does.
 *
 * ## Two decisions worth stating
 *
 * **The editor stays mounted.** It is rendered behind `display: none` when
 * another panel is showing, because unmounting Monaco loses the cursor position,
 * the selection, the undo history and the scroll offset — every time the user
 * looks at the emulator and comes back.
 *
 * **This does not write through to the saved layout.** The persisted flexlayout
 * model is the desktop arrangement; a phone, or a laptop window dragged narrow,
 * must not rewrite it. The active tab here is local state, so rotating a device
 * and rotating it back finds the desktop layout exactly as it was.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Model } from "flexlayout-react";
import { useTabList } from "@/core/hooks/useTabList";
import { PANEL_IDS, PANEL_LABELS, DEBUG_PANEL_IDS } from "@/tools/ide/lib/default-layout";
import DebugControlButtons from "@/tools/ide/components/ui/DebugControlButtons";
import { useLayoutStore } from "@/tools/ide/store/layout-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import AssembleButton from "@/tools/ide/components/ui/AssembleButton";
import EmulatorControls from "@/tools/ide/components/ui/EmulatorControls";

export interface SmallScreenDockProps {
  /** The layout model, read for which panels are open. Never written to. */
  model: Model;
  /** The dock's own panel renderer, so both layouts draw the same panels. */
  renderPanel: (component: string | undefined) => ReactNode;
}

/** Every panel the saved layout has open, in the order the model holds them. */
function openPanelIds(model: Model): string[] {
  const ids: string[] = [];
  model.visitNodes((node) => {
    const component = (node as { getComponent?: () => string | undefined }).getComponent?.();
    if (component && !ids.includes(component)) ids.push(component);
  });
  return ids;
}

export default function SmallScreenDock({ model, renderPanel }: SmallScreenDockProps) {
  // Read again whenever the layout changes. The store changes its model in
  // place, so `model` alone is the same object before and after: a panel
  // added or hidden from the menus never reached this strip.
  const revision = useLayoutStore((s) => s.revision);
  const panels = useMemo(() => openPanelIds(model), [model, revision]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedId, setSelectedId] = useState<string>(PANEL_IDS.EDITOR);
  const stripRef = useRef<HTMLDivElement>(null);

  // A panel closed from the View menu cannot stay selected, so the choice is
  // resolved against what is actually open rather than stored and corrected.
  const activeId = panels.includes(selectedId) ? selectedId : (panels[0] ?? selectedId);

  // One stop for the strip, and the arrow keys along it: with fourteen panels
  // open it was fourteen presses of Tab to get past it.
  const tabs = useMemo(() => panels.map((id) => ({ id })), [panels]);
  const { tabListProps, getTabProps, getPanelProps } = useTabList({ tabs, activeTab: activeId, onSelect: setSelectedId });

  // Keep the selected tab in view: with fourteen of them the strip is several
  // screens wide, and the one being looked at should not be one of the offscreen
  // ones.
  useEffect(() => {
    stripRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeId]);

  // Step is one BASIC line while the BASIC Debug panel is the one shown: this strip is what knows.
  useEffect(() => {
    useDebuggerStore.getState().setActiveDebugPanel(activeId === PANEL_IDS.BASIC_DEBUG ? activeId : null);
  }, [activeId]);

  const isDebugPanel = (DEBUG_PANEL_IDS as readonly string[]).includes(activeId);

  return (
    <div className="h-full flex flex-col min-h-0 bg-retro-dark">
      {/* Panel strip */}
      <div
        ref={stripRef}
        {...tabListProps}
        aria-label="Panels"
        className="flex shrink-0 overflow-x-auto border-b border-retro-grid/50 bg-retro-navy/50"
      >
        {panels.map((id) => (
          <button
            key={id}
            {...getTabProps(id)}
            type="button"
            onClick={() => setSelectedId(id)}
            className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs transition-colors ${
              activeId === id
                ? "text-white border-b-2 border-retro-cyan bg-retro-dark"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            {PANEL_LABELS[id] ?? id}
          </button>
        ))}
      </div>

      {/*
        The controls the dock hangs off its tabset headers. On a narrow screen
        there is no header to hang them from, so they sit above the panel they
        belong to — and only then, or they would crowd out the panel itself.
      */}
      {(activeId === PANEL_IDS.EDITOR ||
        activeId === PANEL_IDS.EMULATOR_DISPLAY ||
        isDebugPanel) && (
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-retro-grid/50 bg-retro-navy/30 px-2 py-1">
          {activeId === PANEL_IDS.EDITOR && <AssembleButton />}
          {activeId === PANEL_IDS.EMULATOR_DISPLAY && <EmulatorControls />}
          {isDebugPanel && <DebugControlButtons />}
        </div>
      )}

      <div {...getPanelProps(activeId)} className="flex-1 min-h-0 relative">
        {/*
          The editor is always mounted. Hiding it rather than unmounting it is
          what keeps the cursor, the selection, the undo history and the scroll
          position across a look at the emulator and back.
        */}
        <div
          className="absolute inset-0"
          style={{ display: activeId === PANEL_IDS.EDITOR ? "block" : "none" }}
        >
          {renderPanel(PANEL_IDS.EDITOR)}
        </div>

        {activeId !== PANEL_IDS.EDITOR && (
          <div className="absolute inset-0 overflow-auto">{renderPanel(activeId)}</div>
        )}
      </div>
    </div>
  );
}
