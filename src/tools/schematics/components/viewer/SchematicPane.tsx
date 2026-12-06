"use client";

import { useMemo } from "react";
import { inflateBounds, mergeBounds, type Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import { parsePinKey, pinKey } from "@/tools/schematics/lib/kicad/schematic/itemKeys";
import type { Overlay } from "@/tools/schematics/lib/render/core/canvasRenderer";
import { withAlpha } from "@/tools/schematics/lib/render/core/color";
import { SCHEMATIC_COLORS } from "@/tools/schematics/lib/render/theme/defaultTheme";
import { CanvasView } from "@/tools/schematics/components/viewer/CanvasView";
import { FollowToggles } from "@/tools/schematics/components/viewer/FollowToggles";
import { HierarchyTree } from "@/tools/schematics/components/viewer/HierarchyTree";
import { MarkLegend } from "@/tools/schematics/components/viewer/MarkLegend";
import { PaneFrame } from "@/tools/schematics/components/viewer/PaneFrame";
import { SheetBreadcrumb } from "@/tools/schematics/components/viewer/SheetBreadcrumb";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import { describeSchematicHit, withMarkLabel } from "@/tools/schematics/lib/viewer/hoverText";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { netBounds, schematicScene } from "@/tools/schematics/lib/viewer/scenes";
import { symbolNet } from "@/tools/schematics/lib/viewer/devices";
import { markOverlay } from "@/tools/schematics/lib/viewer/partMarks";
import { markerOverlay, probeMarkers } from "@/tools/schematics/lib/viewer/probeMarkers";
import { selectedDevices, selectedNets } from "@/tools/schematics/lib/viewer/selection";
import { focusMove, followsSelection } from "@/tools/schematics/lib/viewer/viewerStore";

/** Selected symbols get KiCad's highlight colour, as a box around the body. */
const SELECTED_SYMBOL = { stroke: SCHEMATIC_COLORS.brightened, fill: withAlpha(SCHEMATIC_COLORS.brightened, 0.08) };

/** The schematic sheet on screen, with the sheet hierarchy beside it. */
export function SchematicPane({ loaded }: { loaded: LoadedProject }) {
  const { instances } = loaded.project;
  const sheetPath = useViewer((state) => state.sheetPath);
  const selection = useViewer((state) => state.selection);
  const followSelection = useViewer((state) => state.followSelection);
  const zoomToFit = useViewer((state) => state.zoomToFit);
  const focus = useViewer((state) => state.focus);
  const zoom = useViewer((state) => state.zoomRequests.schematic);
  const pickNet = useViewer((state) => state.pickNet);
  const pickPin = useViewer((state) => state.pickPin);
  const pickDevice = useViewer((state) => state.pickDevice);
  const devices = useViewer((state) => state.devices);
  const clearSelection = useViewer((state) => state.clearSelection);
  const enterSheet = useViewer((state) => state.enterSheet);
  const leaveSheet = useViewer((state) => state.leaveSheet);
  const showTree = useViewer((state) => state.panels.sheets);
  const togglePanel = useViewer((state) => state.togglePanel);
  const marks = useViewer((state) => state.marks);
  // The board pane shows the legend when it is open.
  const boardOpen = useViewer((state) => state.panes.board);
  const instance = instances.find((i) => i.path === sheetPath) ?? instances[0]!;
  const scene = useMemo(() => schematicScene(loaded, instance), [loaded, instance]);
  const highlight = useMemo(() => selectedNets(selection).sch, [selection]);
  const boxes = useMemo(
    () =>
      [...selectedDevices(selection)].flatMap((ref) =>
        (devices.byRef.get(ref)?.units ?? []).flatMap((unit): Overlay[] => {
          if (unit.sheet !== instance.path) return [];
          const bounds = scene.hits.locate((hit) => hit.kind === "symbol" && hit.key === unit.symbol);
          return bounds ? [{ kind: "box", bounds: inflateBounds(bounds, 0.5), ...SELECTED_SYMBOL }] : [];
        }),
      ),
    [selection, devices, instance.path, scene],
  );
  // A diagnosis colours each unit of a part on the sheet on screen, in the paper's darker tones.
  const marked = useMemo(
    () =>
      [...marks].flatMap(([ref, state]) =>
        (devices.byRef.get(ref)?.units ?? []).flatMap((unit): Overlay[] => {
          if (unit.sheet !== instance.path) return [];
          const bounds = scene.hits.locate((hit) => hit.kind === "symbol" && hit.key === unit.symbol);
          return bounds ? [markOverlay(state, inflateBounds(bounds, 0.5), "schematic")] : [];
        }),
      ),
    [marks, devices, instance.path, scene],
  );
  // Probes sit where they would clip on: the pin's connection end, which KiCad stores as its position.
  const probes = useMemo(
    () =>
      probeMarkers(loaded.annotations).flatMap((marker) =>
        (devices.byRef.get(marker.ref)?.units ?? []).flatMap((unit): Overlay[] => {
          if (unit.sheet !== instance.path) return [];
          const key = pinKey(unit.symbol, marker.pin);
          const shape = scene.hits.find((hit) => hit.kind === "pin" && hit.key === key)?.shape;
          return shape?.kind === "polyline" ? [markerOverlay(marker, shape.points[shape.points.length - 1]!)] : [];
        }),
      ),
    [loaded.annotations, devices, instance.path, scene],
  );
  const overlays = useMemo(() => [...marked, ...boxes, ...probes], [marked, boxes, probes]);
  const follow = useMemo(() => {
    const { focus: item, origin, id } = selection;
    if (!item || !followsSelection({ followSelection }, "schematic", origin)) return undefined;
    // A pin clicked on the board is shown by itself, not with its whole net.
    if (focus?.origin === "board" && focus.symbol !== undefined) return undefined;
    let bounds: Bounds | undefined;
    if (item.kind === "net") bounds = netBounds(scene, new Set(item.sch));
    else {
      for (const unit of devices.byRef.get(item.ref)?.units ?? []) {
        const symbol = unit.sheet === instance.path ? scene.hits.locate((hit) => hit.kind === "symbol" && hit.key === unit.symbol) : undefined;
        if (symbol) bounds = mergeBounds(bounds, symbol);
      }
    }
    return bounds && { id, bounds, zoom: zoomToFit.schematic };
  }, [selection, followSelection, zoomToFit, focus, scene, devices, instance.path]);
  const focusPin = useMemo(() => {
    if (focus?.symbol === undefined || focus.sheet !== instance.path) return undefined;
    const move = focusMove({ followSelection, zoomToFit }, "schematic", focus);
    const key = pinKey(focus.symbol, focus.pin);
    const bounds = move && scene.hits.locate((hit) => hit.kind === "pin" && hit.key === key);
    return bounds && { id: focus.id, bounds, zoom: move.zoom };
  }, [focus, followSelection, zoomToFit, scene, instance.path]);
  // The sheet tree opens on the left, so its toggle follows the sheet path.
  const sheetsToggle = (
    <button type="button" aria-pressed={showTree} onClick={() => togglePanel("sheets")} className="rounded px-1.5 text-text-muted hover:bg-retro-grid/30 hover:text-text-primary aria-pressed:text-text-primary">
      Sheets
    </button>
  );
  return (
    <PaneFrame pane="schematic" title={<SheetBreadcrumb instances={instances} />} leading={sheetsToggle} center={<FollowToggles pane="schematic" />}>
      <div className="flex h-full">
        {showTree && (
          <div className="w-44 shrink-0 border-r border-retro-grid/50 bg-retro-navy">
            <HierarchyTree instances={instances} netlist={loaded.netlist} />
          </div>
        )}
        <div
          className="relative min-w-0 flex-1"
          onKeyDown={(event) => {
            // KiCad's Leave Sheet.
            if (event.altKey && event.key === "Backspace") {
              event.preventDefault();
              leaveSheet();
            }
          }}
        >
          <CanvasView
            scene={scene}
            highlight={highlight}
            follow={follow}
            focus={focusPin}
            zoom={zoom}
            describe={(hit) => {
              const ref = hit.kind === "symbol" ? devices.refAt(instance.path, hit.key) : undefined;
              return withMarkLabel(describeSchematicHit(loaded, instance, hit), ref === undefined ? undefined : marks.get(ref));
            }}
            overlays={overlays}
            onPick={(hit, mode) => {
              const pin = hit?.kind === "pin" ? parsePinKey(hit.key) : undefined;
              const pinRef = pin && devices.refAt(instance.path, pin.symbol);
              // Pins of parts are shown on the board too; power symbols stand for their net alone.
              if (hit && pin && pinRef !== undefined && !pinRef.startsWith("#")) return pickPin("schematic", hit.net, { ref: pinRef, pin: pin.pin, sheet: instance.path, symbol: pin.symbol }, mode);
              if (hit?.kind !== "symbol") return pickNet("schematic", hit?.net ?? -1, mode);
              const ref = devices.refAt(instance.path, hit.key);
              // A power symbol is not a device; it stands for its net.
              if (ref === undefined || ref.startsWith("#")) return pickNet("schematic", symbolNet(loaded.netlist, instance.path, hit.key), mode);
              pickDevice("schematic", ref, mode);
            }}
            onActivate={(hit) => {
              if (hit?.kind === "sheet") enterSheet(hit.key);
            }}
            onEscape={clearSelection}
            label={`Schematic sheet ${instance.humanPath}`}
          />
          {!boardOpen && <MarkLegend />}
        </div>
      </div>
    </PaneFrame>
  );
}
