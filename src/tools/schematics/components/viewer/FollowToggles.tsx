import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import type { PaneId } from "@/tools/schematics/lib/viewer/viewerStore";

const OTHER: Record<PaneId, string> = { schematic: "the PCB", board: "the schematic" };

/** A pane's cross-probing switches, as KiCad's "Center view on" and "Zoom to fit cross-probed items". */
export function FollowToggles({ pane }: { pane: PaneId }) {
  const follow = useViewer((state) => state.followSelection[pane]);
  const zoom = useViewer((state) => state.zoomToFit[pane]);
  const setFollowSelection = useViewer((state) => state.setFollowSelection);
  const setZoomToFit = useViewer((state) => state.setZoomToFit);
  return (
    <>
      <label className="flex shrink-0 items-center gap-1.5" title={`Bring what is picked in ${OTHER[pane]} into view here${pane === "schematic" ? ", switching sheets" : ""}`}>
        <ToggleSwitch checked={follow} onChange={(checked) => setFollowSelection(pane, checked)} aria-label="Follow" />
        Follow
      </label>
      <label className="flex shrink-0 items-center gap-1.5" title="Zoom to fit what is followed, not only centre it">
        <ToggleSwitch checked={zoom} disabled={!follow} onChange={(checked) => setZoomToFit(pane, checked)} aria-label="Zoom to fit" />
        <span className={follow ? "" : "opacity-40"}>Zoom to fit</span>
      </label>
    </>
  );
}
