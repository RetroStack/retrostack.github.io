/**
 * Junction bookkeeping: which pins a junction joins, and what goes when wires do.
 *
 * A wire that ends at a junction carries no runtime connection of its own:
 * the runtime holds one connection per pair of pins that meet through the
 * junction. A junction's wires can lead to other junctions, so the pins that
 * meet are those of the whole net (netOfJunction), not only the ones a single
 * wire away.
 *
 * Removing a wire therefore means dropping every pair of pins that nothing
 * joins once it is gone, taking the wire out of its junctions, and - once the
 * document state has settled - either cleaning a junction up (one wire or
 * none left) or rebuilding it. planWireRemoval works that out for any number
 * of wires at once, so deleting a device (all of its wires) and deleting one
 * wire follow the same rules.
 */

import type { CompositePin, Junction, JunctionId, Point, WireId, WireSegment } from "@/tools/logic/lib/types";
import { distance, ON_SEGMENT, pointNearLineSegment, simplifyWirePath, snapPointToGrid } from "@/tools/logic/lib/wire-utils";

export type PendingJunctionOp = "cleanup" | "rebuild";

export interface WireRemovalPlan {
  /** Runtime connections to drop: direct pin-to-pin wires, and both directions of every pair a removed wire formed through a junction. */
  connectionsToRemove: Array<{ from: CompositePin; to: CompositePin }>;
  /** Per affected junction, the removed wires to detach from it. */
  junctionUpdates: Array<{ junctionId: JunctionId; wireIds: WireId[] }>;
  /** Per affected junction, what to do after the state updates: cleanup when at most one wire remains, rebuild otherwise. */
  pendingOps: Array<{ junctionId: JunctionId; operation: PendingJunctionOp }>;
}

type Wires = ReadonlyMap<WireId, WireSegment>;
type Junctions = ReadonlyMap<JunctionId, Junction>;

/** The wires and junctions of a sheet, as they are before or after a change. */
export interface WiredSheet {
  wires: Wires;
  junctions: Junctions;
}

/** Everything one junction is joined to. */
export interface JunctionNet {
  junctionIds: JunctionId[];
  wireIds: WireId[];
  /** The pins the net's wires end on, each once. */
  pins: CompositePin[];
}

const pinKey = (pin: CompositePin) => `${pin.deviceId}-${pin.pinName}`;

/** The wires that end on each junction, by what the wires themselves say. */
function wiresAtJunctions(wires: Wires): Map<JunctionId, WireSegment[]> {
  const attached = new Map<JunctionId, WireSegment[]>();
  for (const wire of wires.values()) {
    for (const junctionId of new Set([wire.fromJunction, wire.toJunction])) {
      if (!junctionId) continue;
      const list = attached.get(junctionId);
      if (list) list.push(wire);
      else attached.set(junctionId, [wire]);
    }
  }
  return attached;
}

function walkNet(start: JunctionId, attached: ReadonlyMap<JunctionId, WireSegment[]>, junctions: Junctions): JunctionNet {
  const net: JunctionNet = { junctionIds: [], wireIds: [], pins: [] };
  if (!junctions.has(start)) return net;
  const seenJunctions = new Set([start]);
  const seenWires = new Set<WireId>();
  const seenPins = new Set<string>();
  net.junctionIds.push(start);
  // The list grows as wires lead on to further junctions.
  for (let i = 0; i < net.junctionIds.length; i += 1) {
    for (const wire of attached.get(net.junctionIds[i]) ?? []) {
      if (seenWires.has(wire.id)) continue;
      seenWires.add(wire.id);
      net.wireIds.push(wire.id);
      for (const pin of [wire.fromPin, wire.toPin]) {
        if (!pin || seenPins.has(pinKey(pin))) continue;
        seenPins.add(pinKey(pin));
        net.pins.push(pin);
      }
      for (const next of [wire.fromJunction, wire.toJunction]) {
        if (!next || seenJunctions.has(next) || !junctions.has(next)) continue;
        seenJunctions.add(next);
        net.junctionIds.push(next);
      }
    }
  }
  return net;
}

/**
 * The net a junction is part of: the junctions its wires lead to, on through
 * theirs, and the pins all those wires end on. It goes by the ends the wires
 * name, which is what the drawing shows.
 */
export function netOfJunction(junctionId: JunctionId, wires: Wires, junctions: Junctions): JunctionNet {
  return walkNet(junctionId, wiresAtJunctions(wires), junctions);
}

/** Whether something on the sheet joins two pins: a wire from one to the other, or a net both are on. */
function joinedOn({ wires, junctions }: WiredSheet): (a: CompositePin, b: CompositePin) => boolean {
  const direct = new Set<string>();
  for (const wire of wires.values()) {
    if (!wire.fromPin || !wire.toPin) continue;
    direct.add(`${pinKey(wire.fromPin)}>${pinKey(wire.toPin)}`);
    direct.add(`${pinKey(wire.toPin)}>${pinKey(wire.fromPin)}`);
  }
  const attached = wiresAtJunctions(wires);
  const netsOfPin = new Map<string, Set<number>>();
  const visited = new Set<JunctionId>();
  let netCount = 0;
  for (const junctionId of junctions.keys()) {
    if (visited.has(junctionId)) continue;
    const net = walkNet(junctionId, attached, junctions);
    for (const id of net.junctionIds) visited.add(id);
    for (const pin of net.pins) {
      const nets = netsOfPin.get(pinKey(pin));
      if (nets) nets.add(netCount);
      else netsOfPin.set(pinKey(pin), new Set([netCount]));
    }
    netCount += 1;
  }
  return (a, b) => {
    if (direct.has(`${pinKey(a)}>${pinKey(b)}`)) return true;
    const netsOfB = netsOfPin.get(pinKey(b));
    if (!netsOfB) return false;
    for (const net of netsOfPin.get(pinKey(a)) ?? []) {
      if (netsOfB.has(net)) return true;
    }
    return false;
  };
}

/**
 * The runtime connections to drop when the nets of `junctionIds` change from
 * `before` to `after`: every two pins such a net joined that nothing joins
 * any more, in both directions. A pair that a remaining wire or net still
 * joins is left alone, so nothing has to be put back.
 */
export function partedPairs(junctionIds: Iterable<JunctionId>, before: WiredSheet, after: WiredSheet): Array<{ from: CompositePin; to: CompositePin }> {
  const attached = wiresAtJunctions(before.wires);
  const stillJoined = joinedOn(after);
  const walked = new Set<JunctionId>();
  const parted: Array<{ from: CompositePin; to: CompositePin }> = [];
  for (const junctionId of junctionIds) {
    if (walked.has(junctionId)) continue;
    const net = walkNet(junctionId, attached, before.junctions);
    for (const id of net.junctionIds) walked.add(id);
    for (let i = 0; i < net.pins.length; i += 1) {
      for (let j = i + 1; j < net.pins.length; j += 1) {
        if (stillJoined(net.pins[i], net.pins[j])) continue;
        parted.push({ from: net.pins[i], to: net.pins[j] }, { from: net.pins[j], to: net.pins[i] });
      }
    }
  }
  return parted;
}

/**
 * The junctions with `replaced` wires taken out of their lists and, in their
 * place, those of `replacements` that end on the junction. A wire that is cut
 * in two or merged with another gets new ids; the junction at its far end
 * went on listing the old one, and a file saved like that does not open.
 * Returns the same map when no junction listed any of them.
 */
export function relistReplacedWires(junctions: Map<JunctionId, Junction>, replaced: Iterable<WireId>, replacements: readonly WireSegment[]): Map<JunctionId, Junction> {
  const gone = new Set(replaced);
  let relisted: Map<JunctionId, Junction> | null = null;
  for (const junction of junctions.values()) {
    if (!junction.wireIds.some((wireId) => gone.has(wireId))) continue;
    const reaching = replacements.filter((wire) => wire.fromJunction === junction.id || wire.toJunction === junction.id).map((wire) => wire.id);
    const wireIds: WireId[] = [];
    let placed = false;
    for (const wireId of junction.wireIds) {
      if (!gone.has(wireId)) {
        wireIds.push(wireId);
      } else if (!placed) {
        wireIds.push(...reaching);
        placed = true;
      }
    }
    relisted ??= new Map(junctions);
    relisted.set(junction.id, { ...junction, wireIds: [...new Set(wireIds)] });
  }
  return relisted ?? junctions;
}

export function planWireRemoval(
  wireIds: Iterable<WireId>,
  wires: Wires,
  junctions: Junctions
): WireRemovalPlan {
  const removed = new Set<WireId>();
  for (const wireId of wireIds) {
    if (wires.has(wireId)) removed.add(wireId);
  }

  const connectionsToRemove: WireRemovalPlan["connectionsToRemove"] = [];
  const seenPairs = new Set<string>();
  const removeConnection = (from: CompositePin, to: CompositePin) => {
    const key = `${pinKey(from)}>${pinKey(to)}`;
    if (seenPairs.has(key)) return;
    seenPairs.add(key);
    connectionsToRemove.push({ from, to });
  };

  const remaining = new Map<WireId, WireSegment>();
  for (const [wireId, wire] of wires) {
    if (!removed.has(wireId)) remaining.set(wireId, wire);
  }
  const after: WiredSheet = { wires: remaining, junctions };
  const stillJoined = joinedOn(after);

  const removedPerJunction = new Map<JunctionId, WireId[]>();

  for (const wireId of removed) {
    const wire = wires.get(wireId)!;

    if (wire.fromPin && wire.toPin && !stillJoined(wire.fromPin, wire.toPin)) {
      removeConnection(wire.fromPin, wire.toPin);
    }

    for (const junctionId of [wire.fromJunction, wire.toJunction]) {
      if (!junctionId || !junctions.has(junctionId)) continue;
      const list = removedPerJunction.get(junctionId) ?? [];
      list.push(wireId);
      removedPerJunction.set(junctionId, list);
    }
  }

  // The pins of each net a removed wire was on met through it, however many
  // junctions lay between them; those that no longer meet are parted.
  for (const { from, to } of partedPairs(removedPerJunction.keys(), { wires, junctions }, after)) {
    removeConnection(from, to);
  }

  const junctionUpdates: WireRemovalPlan["junctionUpdates"] = [];
  const pendingOps: WireRemovalPlan["pendingOps"] = [];
  for (const [junctionId, removedWireIds] of removedPerJunction) {
    junctionUpdates.push({ junctionId, wireIds: removedWireIds });
    const remaining = junctions.get(junctionId)!.wireIds.filter((id) => !removed.has(id)).length;
    pendingOps.push({ junctionId, operation: remaining <= 1 ? "cleanup" : "rebuild" });
  }

  return { connectionsToRemove, junctionUpdates, pendingOps };
}

/**
 * Result of splitting a wire at a point
 * - "split": Wire was split into two new segments
 * - "vertex": Split point was at an existing vertex (wire start or end, or bend point)
 * - null: Split point was not on the wire
 */
export type SplitWireResult =
  | { type: "split"; wires: [WireSegment, WireSegment] }
  | { type: "vertex"; vertexIndex: number; isWireStart: boolean; isWireEnd: boolean }
  | null;

/**
 * Split a wire at a given point for junction creation
 * Returns the split result with details about how the wire should be handled
 */
export function splitWireAtPointForJunction(
  wire: WireSegment,
  splitPoint: Point,
  junctionId: JunctionId,
  newId1: WireId,
  newId2: WireId
): SplitWireResult {
  const gridPoint = snapPointToGrid(splitPoint);

  // Find which segment contains the split point
  for (let i = 0; i < wire.points.length - 1; i++) {
    const start = wire.points[i];
    const end = wire.points[i + 1];

    // The grid point nearest the split point where that is on this segment;
    // or the split point as it is, on a wire that is off the grid (see
    // snapOntoSegment, which is where such a point comes from).
    const snappedPoint = pointNearLineSegment(gridPoint, start, end, ON_SEGMENT) ? gridPoint : splitPoint;
    if (!pointNearLineSegment(snappedPoint, start, end, 2)) {
      continue;
    }

    // Check if split point is at an existing point (no need to split)
    const isAtStart = distance(snappedPoint, start) < 2;
    const isAtEnd = distance(snappedPoint, end) < 2;

    if (isAtStart) {
      // Split point is at the start of this segment
      const isWireStart = i === 0;
      const isWireEnd = false;
      return { type: "vertex", vertexIndex: i, isWireStart, isWireEnd };
    }

    if (isAtEnd) {
      // Split point is at the end of this segment
      const isWireStart = false;
      const isWireEnd = i + 1 === wire.points.length - 1;
      return { type: "vertex", vertexIndex: i + 1, isWireStart, isWireEnd };
    }

    // Build first half: from original start to split point
    const firstHalfPoints: Point[] = [...wire.points.slice(0, i + 1), snappedPoint];
    const firstHalf: WireSegment = {
      id: newId1,
      points: firstHalfPoints,
      fromPin: wire.fromPin,
      fromJunction: wire.fromJunction,
      toJunction: junctionId,
    };

    // Build second half: from split point to original end
    const secondHalfPoints: Point[] = [snappedPoint, ...wire.points.slice(i + 1)];
    const secondHalf: WireSegment = {
      id: newId2,
      points: secondHalfPoints,
      fromJunction: junctionId,
      toPin: wire.toPin,
      toJunction: wire.toJunction,
    };

    return { type: "split", wires: [firstHalf, secondHalf] };
  }

  return null;
}

/**
 * Merge two wires at a junction point
 * Used when deleting a junction with exactly 2 wires to create a single continuous wire
 *
 * @param wire1 - First wire connected to the junction
 * @param wire2 - Second wire connected to the junction
 * @param junctionId - The junction being removed
 * @param newWireId - ID for the merged wire
 * @returns Merged wire segment, or null if wires cannot be merged
 */
export function mergeWiresAtJunction(
  wire1: WireSegment,
  wire2: WireSegment,
  junctionId: JunctionId,
  newWireId: WireId
): WireSegment | null {
  // Determine which end of each wire is at the junction
  const wire1AtFrom = wire1.fromJunction === junctionId;
  const wire1AtTo = wire1.toJunction === junctionId;
  const wire2AtFrom = wire2.fromJunction === junctionId;
  const wire2AtTo = wire2.toJunction === junctionId;

  // Get the points for the merged wire
  // We need to combine the points, removing the duplicate junction point
  let mergedPoints: Point[];
  let fromPin: typeof wire1.fromPin;
  let toPin: typeof wire1.toPin;
  let fromJunction: JunctionId | undefined;
  let toJunction: JunctionId | undefined;

  if (wire1AtTo && wire2AtFrom) {
    // wire1 ends at junction, wire2 starts at junction
    // wire1 points (minus last) + wire2 points
    mergedPoints = [...wire1.points.slice(0, -1), ...wire2.points];
    fromPin = wire1.fromPin;
    fromJunction = wire1.fromJunction;
    toPin = wire2.toPin;
    toJunction = wire2.toJunction;
  } else if (wire1AtFrom && wire2AtTo) {
    // wire1 starts at junction, wire2 ends at junction
    // wire2 points (minus last) + wire1 points
    mergedPoints = [...wire2.points.slice(0, -1), ...wire1.points];
    fromPin = wire2.fromPin;
    fromJunction = wire2.fromJunction;
    toPin = wire1.toPin;
    toJunction = wire1.toJunction;
  } else if (wire1AtTo && wire2AtTo) {
    // Both wires end at junction
    // wire1 points (minus last) + wire2 points reversed
    const wire2Reversed = [...wire2.points].reverse();
    mergedPoints = [...wire1.points.slice(0, -1), ...wire2Reversed];
    fromPin = wire1.fromPin;
    fromJunction = wire1.fromJunction;
    toPin = wire2.fromPin;
    toJunction = wire2.fromJunction;
  } else if (wire1AtFrom && wire2AtFrom) {
    // Both wires start at junction
    // wire1 points reversed (minus last) + wire2 points
    const wire1Reversed = [...wire1.points].reverse();
    mergedPoints = [...wire1Reversed.slice(0, -1), ...wire2.points];
    fromPin = wire1.toPin;
    fromJunction = wire1.toJunction;
    toPin = wire2.toPin;
    toJunction = wire2.toJunction;
  } else {
    // Invalid configuration - wires not properly connected to junction
    return null;
  }

  // Simplify the merged path
  mergedPoints = simplifyWirePath(mergedPoints);

  const mergedWire: WireSegment = {
    id: newWireId,
    points: mergedPoints,
    fromPin,
    toPin,
    fromJunction,
    toJunction,
  };

  return mergedWire;
}
