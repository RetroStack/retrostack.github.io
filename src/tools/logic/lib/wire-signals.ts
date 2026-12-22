/**
 * What each wire and junction of a drawing carries while the circuit runs.
 *
 * A wire has no value of its own; its net has one. The drawing's nets are the
 * wires that junctions join, and a net's value is read at the pins it is on:
 * at an input, which holds what every driver of the net has made of it, or
 * failing that at the outputs that drive it. Which end a wire was drawn from
 * has nothing to do with it.
 */

import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { CompositePin, Junction, JunctionId, SignalValue, WireId, WireSegment } from "@/tools/logic/lib/types";
import { applySignalInversion, resolveDrivers } from "@/tools/logic/lib/utils";

export interface WireSignals {
  wires: Map<WireId, SignalValue>;
  junctions: Map<JunctionId, SignalValue>;
}

/** The value of a net that is on these pins. High-Z when it is on none that says. */
function netValue(pins: CompositePin[], runtime: Pick<LogicRuntime, "getDevice" | "getDeviceLayout">): SignalValue {
  const driven: SignalValue[] = [];
  for (const pin of pins) {
    const device = runtime.getDevice(pin.deviceId);
    const direction = runtime.getDeviceLayout(pin.deviceId)?.pins[pin.pinName]?.direction;
    if (!device || !direction) continue;
    if (direction === "input") {
      if (!device.context.input.has(pin.pinName)) continue;
      // The pin holds the level after its own inversion bubble; the wire is before it.
      const inverted = device.context.pinConfig.get(pin.pinName)?.inverted ?? false;
      return applySignalInversion(device.context.input.get(pin.pinName), inverted);
    }
    // `has`, not `?? null`: an output that is Invalid is in the map as undefined, and is not High-Z.
    if (device.context.output.has(pin.pinName)) driven.push(device.context.output.get(pin.pinName));
  }
  return driven.length > 0 ? resolveDrivers(driven) : null;
}

export function wireSignals(
  wires: ReadonlyMap<WireId, WireSegment>,
  junctions: ReadonlyMap<JunctionId, Junction>,
  runtime: Pick<LogicRuntime, "getDevice" | "getDeviceLayout">,
): WireSignals {
  // The wires on each junction, from both records of it: a wire names its
  // junctions and a junction lists its wires.
  const onJunction = new Map<JunctionId, Set<WireId>>();
  const join = (junctionId: JunctionId, wireId: WireId) => {
    if (!wires.has(wireId)) return;
    const joined = onJunction.get(junctionId) ?? new Set<WireId>();
    joined.add(wireId);
    onJunction.set(junctionId, joined);
  };
  for (const [wireId, wire] of wires) {
    if (wire.fromJunction) join(wire.fromJunction, wireId);
    if (wire.toJunction) join(wire.toJunction, wireId);
  }
  for (const [junctionId, junction] of junctions) {
    for (const wireId of junction.wireIds) join(junctionId, wireId);
  }

  // Nets: each wire with every wire it reaches through junctions.
  const net = new Map<WireId, WireId>();
  const root = (wireId: WireId): WireId => {
    let at = wireId;
    while (net.get(at) !== undefined && net.get(at) !== at) at = net.get(at)!;
    return at;
  };
  for (const wireId of wires.keys()) net.set(wireId, wireId);
  for (const joined of onJunction.values()) {
    const [first, ...rest] = joined;
    for (const wireId of rest) net.set(root(wireId), root(first));
  }

  const pinsOfNet = new Map<WireId, CompositePin[]>();
  for (const [wireId, wire] of wires) {
    const pins = pinsOfNet.get(root(wireId)) ?? [];
    if (wire.fromPin) pins.push(wire.fromPin);
    if (wire.toPin) pins.push(wire.toPin);
    pinsOfNet.set(root(wireId), pins);
  }
  const valueOfNet = new Map<WireId, SignalValue>();
  for (const [netId, pins] of pinsOfNet) valueOfNet.set(netId, netValue(pins, runtime));

  // Every wire is in a net and every net has a value, which may be Invalid (undefined): no `?? null` here.
  const result: WireSignals = { wires: new Map(), junctions: new Map() };
  for (const wireId of wires.keys()) result.wires.set(wireId, valueOfNet.get(root(wireId)));
  for (const junctionId of junctions.keys()) {
    const [first] = onJunction.get(junctionId) ?? [];
    result.junctions.set(junctionId, first === undefined ? null : valueOfNet.get(root(first)));
  }
  return result;
}
