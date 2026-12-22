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
