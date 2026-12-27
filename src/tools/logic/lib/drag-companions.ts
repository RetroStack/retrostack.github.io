/**
 * What else moves when one of several selected items is dragged.
 *
 * A drag belongs to the item under the pointer: `useDeviceDrag` moves a
 * device and `useDecorationDrag` a decoration, and each decides how far the
 * item has come (the grid, a held Shift). The other selected devices and
 * decorations are its companions. They are put as far from where they stood
 * as the dragged item has come, so the selection moves as one.
 *
 * A wire between two devices that both move is moved whole, every point of
 * it. A wire to a device that stays keeps that end and follows with the
 * other, as it does when one device is dragged. Junctions and wires that are
 * selected by themselves stay where they are.
 */

import { translateDecoration } from "@/tools/logic/lib/decoration-geometry";
import type { DeviceLayout } from "@/tools/logic/lib/devices/device-definition";
import { reattachWiresToDevice } from "@/tools/logic/lib/reattach-wires";
import type { Decoration, DecorationId, DeviceId, DevicePosition, Point, SelectionTarget, WireId, WireSegment } from "@/tools/logic/lib/types";

/** The sheet as a drag needs it: what is where, and how to move it. */
export interface CompanionSheet {
  positions: ReadonlyMap<DeviceId, DevicePosition>;
  decorations: ReadonlyMap<DecorationId, Decoration>;
  /** The wires touching a device, as they are now. */
  wiresOf: (deviceId: DeviceId) => readonly WireSegment[];
  layoutOf: (deviceId: DeviceId) => DeviceLayout | null | undefined;
  setDevicePosition: (deviceId: DeviceId, position: Point) => void;
  setWirePoints: (wireId: WireId, points: Point[]) => void;
  updateDecoration: (decorationId: DecorationId, updates: Partial<Decoration>) => void;
}

/** The companions of a drag, as they were when it began. */
export interface DragCompanions {
  /** The other selected devices, and where each stood. */
  devices: ReadonlyMap<DeviceId, Point>;
  /** The other selected decorations, as they were. A locked one is not among them. */
  decorations: ReadonlyMap<DecorationId, Decoration>;
  /** The points of every wire on one of those devices. */
  wires: ReadonlyMap<WireId, Point[]>;
  /** Of those wires, the ones between two devices that move: they move whole. */
  rigidWireIds: ReadonlySet<WireId>;
}

/**
 * The companions of a drag on `lead`, or null when it moves by itself: when
 * it is not one of several selected items, or nothing else selected can move.
 */
export function gatherCompanions(selection: SelectionTarget, lead: DeviceId | DecorationId, sheet: Pick<CompanionSheet, "positions" | "decorations" | "wiresOf">): DragCompanions | null {
  if (selection?.type !== "multi") return null;
  const decorationIds = selection.decorationIds ?? [];
  if (!selection.deviceIds.includes(lead as DeviceId) && !decorationIds.includes(lead as DecorationId)) return null;

  const devices = new Map<DeviceId, Point>();
  for (const deviceId of selection.deviceIds) {
    const position = sheet.positions.get(deviceId);
    if (deviceId !== lead && position) devices.set(deviceId, { x: position.x, y: position.y });
  }
  const decorations = new Map<DecorationId, Decoration>();
  for (const decorationId of decorationIds) {
    const decoration = sheet.decorations.get(decorationId);
    if (decorationId !== lead && decoration && !decoration.locked) decorations.set(decorationId, decoration);
  }
  if (devices.size + decorations.size === 0) return null;

  // Every selected device moves, the dragged one with them.
  const moves = (pin: WireSegment["fromPin"]) => pin !== undefined && selection.deviceIds.includes(pin.deviceId);
  const wires = new Map<WireId, Point[]>();
  const rigidWireIds = new Set<WireId>();
  for (const deviceId of devices.keys()) {
    for (const wire of sheet.wiresOf(deviceId)) {
      wires.set(wire.id, wire.points);
      if (moves(wire.fromPin) && moves(wire.toPin)) rigidWireIds.add(wire.id);
    }
  }
  return { devices, decorations, wires, rigidWireIds };
}

/** Put the companions `dx` and `dy` from where they were when the drag began. */
export function moveCompanions(companions: DragCompanions, dx: number, dy: number, sheet: CompanionSheet): void {
  for (const [deviceId, origin] of companions.devices) {
    const position = { x: origin.x + dx, y: origin.y + dy };
    sheet.setDevicePosition(deviceId, position);
    reattachWiresToDevice({
      deviceId,
      position,
      layout: sheet.layoutOf(deviceId),
      transform: sheet.positions.get(deviceId)?.transform,
      wires: sheet.wiresOf(deviceId).filter((wire) => !companions.rigidWireIds.has(wire.id)),
      onWireUpdate: sheet.setWirePoints,
    });
  }
  // Last, so that it stands over what the dragged device's own drag made of a wire the two share.
  for (const wireId of companions.rigidWireIds) {
    sheet.setWirePoints(
      wireId,
      companions.wires.get(wireId)!.map((point) => ({ x: point.x + dx, y: point.y + dy })),
    );
  }
  for (const [decorationId, original] of companions.decorations) {
    sheet.updateDecoration(decorationId, translateDecoration(original, dx, dy));
  }
}

/** Put the companions back where they were when the drag began: a cancelled drag. */
export function restoreCompanions(companions: DragCompanions, sheet: Pick<CompanionSheet, "setDevicePosition" | "setWirePoints" | "updateDecoration">): void {
  for (const [deviceId, origin] of companions.devices) sheet.setDevicePosition(deviceId, origin);
  for (const [wireId, points] of companions.wires) sheet.setWirePoints(wireId, points);
  for (const [decorationId, original] of companions.decorations) sheet.updateDecoration(decorationId, original);
}
