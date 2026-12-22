/**
 * Wires for a schematic that only declares connections.
 *
 * ## Why this exists
 *
 * The simulator has two document formats. A saved schematic carries a `wires`
 * list — each with its own routed points, because the user drew them. The
 * showcase format that every device demo uses carries only logical
 * `connections`: which pin joins which pin, and nothing about where the line
 * goes.
 *
 * `WiresLayer` renders from the `wires` map. So the entire device catalogue —
 * 224 loadable demos — drew **no wires at all**, while its captions said things
 * like "Both inputs are connected to VCC, so the LED lights". The circuits were
 * wired and did simulate; there was simply nothing joining the symbols on
 * screen, and a reader had no way to see what was connected to what.
 *
 * ## What it does
 *
 * Given the connections the runtime holds and where the devices sit, it routes a
 * wire between each pair of pins with the same orthogonal path the editor
 * produces when a person draws one. The result goes into the same `wires` map a
 * saved file populates, so everything downstream — rendering, colouring by
 * signal, hit-testing, selection — works without knowing where the wires came
 * from.
 *
 * ## What it is not
 *
 * This is not a routing engine. It draws the same L-shape the editor draws and
 * makes no attempt to avoid crossing a device or another wire. Demos are small
 * and laid out by hand, so an L is what they would have had anyway; anything
 * cleverer would also have to be re-run on every move, and the editor's own
 * wires have never worked that way.
 */

import { createOrthogonalPath, generateWireId, getPinAbsolutePosition } from "@/tools/logic/lib/wire-utils";
import { getEffectiveTransform } from "@/tools/logic/lib/transform-utils";
import type {
  CompositePin,
  DeviceId,
  DevicePosition,
  WireId,
  WireSegment,
} from "@/tools/logic/lib/types";

/** What this needs from the runtime: pin geometry for a device. */
export interface DeviceLayoutSource {
  getDeviceLayout: (deviceId: DeviceId) => {
    pins: Parameters<typeof getPinAbsolutePosition>[1];
    width?: number;
    height?: number;
  } | null | undefined;
}

/**
 * One wire per connection, routed between the two pins.
 *
 * Connections whose device is missing a position or a layout are skipped rather
 * than drawn at the origin — a device that failed to load should leave a gap,
 * not a line to the top-left corner.
 */
export function wiresFromConnections(
  connections: ReadonlyArray<{ from: CompositePin; to: CompositePin }>,
  positions: ReadonlyMap<DeviceId, DevicePosition>,
  runtime: DeviceLayoutSource,
): Map<WireId, WireSegment> {
  const wires = new Map<WireId, WireSegment>();

  const pinPoint = (pin: CompositePin) => {
    const position = positions.get(pin.deviceId);
    if (!position) return null;

    const layout = runtime.getDeviceLayout(pin.deviceId);
    if (!layout) return null;

    return getPinAbsolutePosition(
      position,
      layout.pins,
      pin.pinName,
      layout.width,
      layout.height,
      getEffectiveTransform(position.transform),
    );
  };

  // The pin pairs drawn so far, each under one name whichever way round it
  // is listed. A connection between two pins that go both ways is listed
  // once in each direction, and each listing was drawn: two wires on top of
  // one another, of which deleting one left the other joined to nothing.
  const drawn = new Set<string>();
  const pairOf = (a: CompositePin, b: CompositePin) => [`${a.deviceId}-${a.pinName}`, `${b.deviceId}-${b.pinName}`].sort().join("|");

  connections.forEach((connection) => {
    const from = pinPoint(connection.from);
    const to = pinPoint(connection.to);
    if (!from || !to) return;

    const pair = pairOf(connection.from, connection.to);
    if (drawn.has(pair)) return;
    drawn.add(pair);

    // An id of the form every other wire has. These were `wire-connection-<n>`,
    // which the reader of a saved file refuses: a sheet seeded this way, every
    // device showcase among them, was saved to a file that would not open.
    const id = generateWireId(wires.size);
    wires.set(id, {
      id,
      points: createOrthogonalPath(from, to),
      fromPin: connection.from,
      toPin: connection.to,
    });
  });

  return wires;
}
