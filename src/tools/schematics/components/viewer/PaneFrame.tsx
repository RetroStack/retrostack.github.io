import type { ReactNode } from "react";
import type { PaneId } from "@/tools/schematics/lib/viewer/viewerStore";
import { useViewer } from "@/tools/schematics/hooks/useViewer";

interface PaneFrameProps {
  pane: PaneId;
  title: ReactNode;
  /** Tools right after the title, such as the toggle of a panel that opens on the left. */
  leading?: ReactNode;
  /** Tools in the middle of the bar. */
  center?: ReactNode;
  /** Tools just before the close button, such as the toggle of a panel that opens on the right. */
  trailing?: ReactNode;
  children: ReactNode;
}

/**
 * A pane's title bar above the pane content: the title and its tools on the left, tools in the
 * middle, and tools and the close button on the right. The two sides share the spare width
 * equally, which keeps the middle centred; in a narrow pane the title truncates first, and the
 * middle moves off-centre before anything overlaps it.
 */
export function PaneFrame({ pane, title, leading, center, trailing, children }: PaneFrameProps) {
  const togglePane = useViewer((state) => state.togglePane);
  const isLast = useViewer((state) => Object.values(state.panes).filter(Boolean).length === 1);
  return (
    <section className="flex h-full flex-col" aria-label={pane === "schematic" ? "Schematic" : "PCB"}>
      <div className="grid min-h-8 shrink-0 grid-cols-[minmax(min-content,1fr)_auto_minmax(max-content,1fr)] items-center gap-2 border-b border-retro-grid/50 bg-retro-navy px-2 text-xs text-text-secondary">
        <div className={`grid min-w-0 items-center gap-2 ${leading ? "grid-cols-[minmax(0,max-content)_max-content]" : "grid-cols-[minmax(0,max-content)]"}`}>
          <div className="min-w-0 truncate">{title}</div>
          {leading}
        </div>
        <div className="flex items-center">{center}</div>
        <div className="flex items-center justify-end gap-2">
          {trailing}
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
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </section>
  );
}
