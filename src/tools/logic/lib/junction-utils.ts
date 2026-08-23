/**
 * Junction bookkeeping for wire removal.
 *
 * A wire that ends at a junction carries no runtime connection of its own:
 * the runtime holds one connection per pair of pins that meet through the
 * junction. Removing such a wire therefore means dropping every pair its pin
 * formed, taking the wire out of the junction, and - once the document state
 * has settled - either cleaning the junction up (one wire or none left) or
 * rebuilding the pairs among the wires that remain. planWireRemoval works
 * that out for any number of wires at once, so deleting a device (all of its
 * wires) and deleting one wire follow the same rules.
 */

import type { CompositePin, Junction, JunctionId, WireId, WireSegment } from "@/tools/logic/lib/types";

export type PendingJunctionOp = "cleanup" | "rebuild";

export interface WireRemovalPlan {
  /** Runtime connections to drop: direct pin-to-pin wires, and both directions of every pair a removed wire formed through a junction. */
  connectionsToRemove: Array<{ from: CompositePin; to: CompositePin }>;
  /** Per affected junction, the removed wires to detach from it. */
  junctionUpdates: Array<{ junctionId: JunctionId; wireIds: WireId[] }>;
  /** Per affected junction, what to do after the state updates: cleanup when at most one wire remains, rebuild otherwise. */
  pendingOps: Array<{ junctionId: JunctionId; operation: PendingJunctionOp }>;
}

/** The pin a wire presents at the far end from `junctionId`, if that end is a pin. */
function pinAwayFrom(wire: WireSegment, junctionId: JunctionId): CompositePin | undefined {
  if (wire.fromJunction === junctionId) return wire.toPin;
  if (wire.toJunction === junctionId) return wire.fromPin;
  return undefined;
}

export function planWireRemoval(
  wireIds: Iterable<WireId>,
  wires: ReadonlyMap<WireId, WireSegment>,
  junctions: ReadonlyMap<JunctionId, Junction>
): WireRemovalPlan {
  const removed = new Set<WireId>();
  for (const wireId of wireIds) {
    if (wires.has(wireId)) removed.add(wireId);
  }

  const connectionsToRemove: WireRemovalPlan["connectionsToRemove"] = [];
  const seenPairs = new Set<string>();
  const removeConnection = (from: CompositePin, to: CompositePin) => {
    const key = `${from.deviceId}-${from.pinName}>${to.deviceId}-${to.pinName}`;
    if (seenPairs.has(key)) return;
    seenPairs.add(key);
    connectionsToRemove.push({ from, to });
  };

  const removedPerJunction = new Map<JunctionId, WireId[]>();

  for (const wireId of removed) {
    const wire = wires.get(wireId)!;

    if (wire.fromPin && wire.toPin) {
      removeConnection(wire.fromPin, wire.toPin);
    }

    for (const junctionId of [wire.fromJunction, wire.toJunction]) {
      if (!junctionId) continue;
      const junction = junctions.get(junctionId);
      if (!junction) continue;

      const list = removedPerJunction.get(junctionId) ?? [];
      list.push(wireId);
      removedPerJunction.set(junctionId, list);

      // The pin this wire brought to the junction was connected to the pin of
      // every other wire there; drop those pairs in both directions.
      const wirePin = pinAwayFrom(wire, junctionId);
      if (!wirePin) continue;
      for (const otherWireId of junction.wireIds) {
        if (otherWireId === wireId) continue;
        const otherWire = wires.get(otherWireId);
        const otherPin = otherWire && pinAwayFrom(otherWire, junctionId);
        if (!otherPin) continue;
        removeConnection(wirePin, otherPin);
        removeConnection(otherPin, wirePin);
      }
    }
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
