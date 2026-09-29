import { CenterIcon } from "@/core/components/icons/TransformIcons";
import { PaneToggle } from "@/tools/schematics/components/viewer/PaneToggle";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import type { PaneId } from "@/tools/schematics/lib/viewer/viewerStore";

const OTHER: Record<PaneId, string> = { schematic: "the PCB", board: "the schematic" };

/** A magnifier over a small box: zoom to what is followed. The canvas's own "Fit view" fits the whole view, and has corner brackets. */
function ZoomToFollowedIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6.5" cy="6.5" r="4.75" />
      <path d="M10 10l4.25 4.25" />
      <rect x="4.75" y="4.75" width="3.5" height="3.5" />
    </svg>
  );
}

/** A pane's cross-probing toggles, as KiCad's "Center view on" and "Zoom to fit cross-probed items". */
export function FollowToggles({ pane }: { pane: PaneId }) {
  const follow = useViewer((state) => state.followSelection[pane]);
  const zoom = useViewer((state) => state.zoomToFit[pane]);
  const setFollowSelection = useViewer((state) => state.setFollowSelection);
  const setZoomToFit = useViewer((state) => state.setZoomToFit);
  return (
    <div role="group" aria-label="Cross-probing" className="flex items-center gap-1">
      <PaneToggle
        label="Follow"
        tooltip={`Bring what is picked in ${OTHER[pane]} into view here${pane === "schematic" ? ", switching sheets" : ""}`}
        pressed={follow}
        onToggle={() => setFollowSelection(pane, !follow)}
      >
        <CenterIcon size="sm" aria-hidden="true" />
      </PaneToggle>
      <PaneToggle label="Zoom to fit" tooltip="Zoom to fit what is followed, not only centre it" pressed={zoom} disabled={!follow} onToggle={() => setZoomToFit(pane, !zoom)}>
        <ZoomToFollowedIcon />
      </PaneToggle>
    </div>
  );
}
