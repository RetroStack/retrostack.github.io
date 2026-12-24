/**
 * Keep a device's wires attached to it when the device changes.
 *
 * ## Why this exists
 *
 * Dragging a device re-routes its wires, because `useDeviceDrag` does the work
 * itself. Nothing else did. Align, Distribute, Rotate and changing a device's
 * pin count all moved pins around and left every wire exactly where it was:
 * the `d` attributes came out byte-identical while the device rectangles moved.
 *
 * The result was a silently wrong drawing. The logical connections survive all
 * of those operations, so the runtime still simulates correctly and the status
 * bar still reports "No issues" — the picture is the only thing that is wrong,
 * and it is wrong in a way that looks like the user's own sloppiness. Combined
 * with there being no undo, one click on Align could ruin a schematic beyond
 * repair.
 *
 * ## What it does
 *
 * Given a device's new position, layout and transform, it moves the endpoint of
 * every wire touching that device onto the pin it belongs to, and reshapes the
 * path the same way a drag does.
 *
 * It deliberately does not re-route around obstacles. Neither does dragging, and
 * the point here is that these operations should behave the way dragging already
 * does — not that they should behave better.
 */

import { getPinAbsolutePosition, updateWireForDeviceMove } from "@/tools/logic/lib/wire-utils";
import { getEffectiveTransform } from "@/tools/logic/lib/transform-utils";
import type {
  DeviceId,
  DeviceTransform,
  Point,
  WireId,
  WireSegment,
} from "@/tools/logic/lib/types";
import type { DeviceLayout } from "@/tools/logic/lib/devices/device-definition";

export interface ReattachWiresParams {
  deviceId: DeviceId;
  /** Where the device is now. */
  position: Point;
  /** Its layout — pin offsets and dimensions — for the config it now has. */
  layout: DeviceLayout | null | undefined;
  /** Its transform now. `undefined` is the identity. */
  transform?: DeviceTransform;
  /** The wires touching it. */
  wires: readonly WireSegment[];
  /** Where the reshaped path goes. */
  onWireUpdate: (wireId: WireId, points: Point[]) => void;
}

/**
 * Move each wire's endpoint onto its pin.
 *
 * A wire naming a pin the device no longer has is left alone: that happens when
 * a pin count shrinks, and stranding the wire is at least visible, whereas
 * moving it somewhere arbitrary is not.
 */
export function reattachWiresToDevice({
  deviceId,
  position,
  layout,
  transform,
  wires,
  onWireUpdate,
}: ReattachWiresParams): void {
  if (!layout) return;

  const effective = getEffectiveTransform(transform);

  const positionOf = (pin: WireSegment["fromPin"]) =>
    pin?.deviceId === deviceId
      ? getPinAbsolutePosition(position, layout.pins, pin.pinName, layout.width, layout.height, effective)
      : undefined;

  for (const wire of wires) {
    // Each end that is on this device, the start and then the end. A wire
    // from the device back to itself has both: only the first that matched
    // used to be moved, and a feedback wire's other end stayed at the old
    // pin, in mid-air beside the device.
    const start = positionOf(wire.fromPin);
    const end = positionOf(wire.toPin);
    if (!start && !end) continue;

    let points = wire.points;
    if (start) points = updateWireForDeviceMove({ ...wire, points }, deviceId, start, true);
    if (end) points = updateWireForDeviceMove({ ...wire, points }, deviceId, end, false);
    onWireUpdate(wire.id, points);
  }
}
