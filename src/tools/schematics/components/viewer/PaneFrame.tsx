import type { ReactNode } from "react";
import type { PaneId } from "@/tools/schematics/lib/viewer/viewerStore";
import { useViewer } from "@/tools/schematics/hooks/useViewer";

/** A pane's title bar with its tools and close button, above the pane content. */
export function PaneFrame({ pane, title, tools, children }: { pane: PaneId; title: ReactNode; tools?: ReactNode; children: ReactNode }) {
  const togglePane = useViewer((state) => state.togglePane);
  const isLast = useViewer((state) => Object.values(state.panes).filter(Boolean).length === 1);
  return (
    <section className="flex h-full flex-col" aria-label={pane === "schematic" ? "Schematic" : "PCB"}>
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-retro-grid/50 bg-retro-navy px-2 text-xs text-text-secondary">
        <div className="min-w-0 flex-1 truncate">{title}</div>
        {tools}
        <button
          type="button"
          onClick={() => togglePane(pane)}
          disabled={isLast}
          title={isLast ? "The last open pane cannot be closed" : "Close pane"}
          aria-label="Close pane"
          className="rounded px-1.5 text-text-muted hover:bg-retro-grid/30 hover:text-text-primary disabled:opacity-30 disabled:hover:bg-transparent"
        >
          ✕
        </button>
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </section>
  );
}
