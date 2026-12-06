"use client";

import { useMemo } from "react";
import { FlipHorizontalIcon } from "@/core/components/icons/TransformIcons";
import { inflateBounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Overlay } from "@/tools/schematics/lib/render/core/canvasRenderer";
import { CanvasView } from "@/tools/schematics/components/viewer/CanvasView";
import { FollowToggles } from "@/tools/schematics/components/viewer/FollowToggles";
import { LayerPanel } from "@/tools/schematics/components/viewer/LayerPanel";
import { MarkLegend } from "@/tools/schematics/components/viewer/MarkLegend";
import { PaneFrame } from "@/tools/schematics/components/viewer/PaneFrame";
import { PaneToggle } from "@/tools/schematics/components/viewer/PaneToggle";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import { describeBoardHit, withMarkLabel } from "@/tools/schematics/lib/viewer/hoverText";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { markOverlay } from "@/tools/schematics/lib/viewer/partMarks";
import { markerOverlay, probeMarkers } from "@/tools/schematics/lib/viewer/probeMarkers";
import { boardScene, netBounds, paintBoardPicture } from "@/tools/schematics/lib/viewer/scenes";
import { selectedDevices, selectedNets } from "@/tools/schematics/lib/viewer/selection";
import { focusMove, followsSelection } from "@/tools/schematics/lib/viewer/viewerStore";

/** Selected footprints: a light box around them, as pcbnew outlines a selection. */
const SELECTED_FOOTPRINT: Pick<Overlay, "stroke" | "fill"> = { stroke: [255, 255, 255, 0.9], fill: [255, 255, 255, 0.1] };

const TOOL = "rounded px-1.5 text-text-muted hover:bg-retro-grid/30 hover:text-text-primary aria-pressed:text-text-primary";

/** The printed circuit board, from the front or the back, with its layer list beside it. */
export function BoardPane({ loaded }: { loaded: LoadedProject }) {
  const selection = useViewer((state) => state.selection);
  const pickNet = useViewer((state) => state.pickNet);
  const pickPin = useViewer((state) => state.pickPin);
  const pickDevice = useViewer((state) => state.pickDevice);
  const clearSelection = useViewer((state) => state.clearSelection);
  const focus = useViewer((state) => state.focus);
  const zoom = useViewer((state) => state.zoomRequests.board);
  const side = useViewer((state) => state.boardSide);
  const flipBoard = useViewer((state) => state.flipBoard);
  const hiddenLayers = useViewer((state) => state.hiddenLayers);
  const followSelection = useViewer((state) => state.followSelection);
  const zoomToFit = useViewer((state) => state.zoomToFit);
  const showLayers = useViewer((state) => state.panels.layers);
  const togglePanel = useViewer((state) => state.togglePanel);
  const marks = useViewer((state) => state.marks);
  const picture = useMemo(() => paintBoardPicture(loaded, side), [loaded, side]);
  const scene = useMemo(() => picture && boardScene(loaded, picture, side, hiddenLayers), [loaded, picture, side, hiddenLayers]);
  const highlight = useMemo(() => selectedNets(selection).pcb, [selection]);
  const boxes = useMemo(
    () =>
      [...selectedDevices(selection)].flatMap((ref): Overlay[] => {
        const bounds = scene?.hits.locate((hit) => hit.kind === "footprint" && hit.ref === ref);
        return bounds ? [{ kind: "box", bounds: inflateBounds(bounds, 0.25), ...SELECTED_FOOTPRINT }] : [];
      }),
    [selection, scene],
  );
  // A diagnosis colours each part's footprint, under the selection's boxes; it is not a selection, so nothing follows it.
  const marked = useMemo(
    () =>
      [...marks].flatMap(([ref, state]): Overlay[] => {
        const bounds = scene?.hits.locate((hit) => hit.kind === "footprint" && hit.ref === ref);
        return bounds ? [markOverlay(state, bounds, "board")] : [];
      }),
    [marks, scene],
  );
  const probes = useMemo(
    () =>
      probeMarkers(loaded.annotations).flatMap((marker) => {
        const pad = scene?.hits.locate((hit) => hit.kind === "pad" && hit.ref === marker.ref && hit.pin === marker.pin);
        return pad ? [markerOverlay(marker, [(pad.minX + pad.maxX) / 2, (pad.minY + pad.maxY) / 2])] : [];
      }),
    [loaded.annotations, scene],
  );
  const overlays = useMemo(() => [...marked, ...boxes, ...probes], [marked, boxes, probes]);
  const pad = useMemo(() => focus && scene?.hits.locate((hit) => hit.kind === "pad" && hit.ref === focus.ref && hit.pin === focus.pin), [focus, scene]);
  const follow = useMemo(() => {
    const { focus: item, origin, id } = selection;
    if (!item || !scene || !followsSelection({ followSelection }, "board", origin)) return undefined;
    // A pin clicked in the schematic is shown by its pad alone, not with its whole net.
    if (focus?.origin === "schematic" && pad) return undefined;
    const bounds = item.kind === "net" ? netBounds(scene, new Set(item.pcb)) : scene.hits.locate((hit) => hit.kind === "footprint" && hit.ref === item.ref);
    return bounds && { id, bounds, zoom: zoomToFit.board };
  }, [selection, followSelection, zoomToFit, focus, pad, scene]);
  const focusPad = useMemo(() => {
    const move = focus && focusMove({ followSelection, zoomToFit }, "board", focus);
    return move && pad && { id: focus.id, bounds: pad, zoom: move.zoom };
  }, [focus, followSelection, zoomToFit, pad]);
  if (!scene || !loaded.board) return null;
  // Beside the side it names; the layer list opens on the right, so its toggle sits by Close.
  const viewBack = (
    <PaneToggle label="View back" tooltip="View the board from the back, as pcbnew's Flip Board View" pressed={side === "back"} onToggle={flipBoard}>
      <FlipHorizontalIcon size="sm" aria-hidden="true" />
    </PaneToggle>
  );
  const layersToggle = (
    <button type="button" aria-pressed={showLayers} onClick={() => togglePanel("layers")} className={TOOL}>
      Layers
    </button>
  );
  return (
    <PaneFrame pane="board" title={`PCB · ${side === "front" ? "Front" : "Back"}`} leading={viewBack} center={<FollowToggles pane="board" />} trailing={layersToggle}>
      <div className="flex h-full">
        <div className="relative min-w-0 flex-1">
          <CanvasView
            scene={scene}
            highlight={highlight}
            follow={follow}
            focus={focusPad}
            zoom={zoom}
            describe={(hit) => withMarkLabel(describeBoardHit(loaded, hit), hit.ref === undefined ? undefined : marks.get(hit.ref))}
            overlays={overlays}
            onPick={(hit, mode) => {
              if (hit?.kind === "footprint" && hit.ref) return pickDevice("board", hit.ref, mode);
              if (hit?.kind === "pad" && hit.ref && hit.pin) return pickPin("board", hit.net, { ref: hit.ref, pin: hit.pin }, mode);
              pickNet("board", hit?.net ?? 0, mode);
            }}
            onEscape={clearSelection}
            label="Printed circuit board"
          />
          <MarkLegend />
        </div>
        {showLayers && (
          <div className="w-52 shrink-0 border-l border-retro-grid/50 bg-retro-navy">
            <LayerPanel layers={loaded.board.layers} />
          </div>
        )}
      </div>
    </PaneFrame>
  );
}
