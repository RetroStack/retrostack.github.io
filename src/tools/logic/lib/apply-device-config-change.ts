/**
 * The editor's config-edit path.
 *
 * Setting one config value can require others to follow - pin names that
 * track a bus width, a constant clamped to a new bit count. A definition
 * declares that through onConfigChange; this helper writes the value and then
 * applies whatever the definition asks for. It is deliberately a step the
 * editor takes rather than part of LogicRuntime.setConfig: duplicating a
 * device replays every key of the source config verbatim, and that copy must
 * not have the cascade re-run on top of it.
 */

import type { DeviceId, DevicePosition, PinName, Point, WireId, WireSegment } from "@/tools/logic/lib/types";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { reattachWiresToDevice } from "@/tools/logic/lib/reattach-wires";

export type ConfigWriter = Pick<UseLogicRuntimeReturn, "runtime" | "setConfig">;

/**
 * What is needed to keep the wires attached across a config change.
 *
 * Optional: the duplicate path and the tests write config without a drawing to
 * keep in step.
 */
export interface ConfigChangeDrawing {
  positions: ReadonlyMap<DeviceId, DevicePosition>;
  wires: ReadonlyMap<WireId, WireSegment>;
  updateWirePoints: (wireId: WireId, points: Point[]) => void;
  updateWire: (wireId: WireId, updates: Partial<WireSegment>) => void;
}

/** What a config edit took away: the pins the device no longer has, and the drawn wires that were on them. */
export interface ConfigChangeResult {
  removedPins: PinName[];
  detachedWires: WireId[];
}

/**
 * Set `key` on a device and apply the dependent updates its definition's
 * onConfigChange returns. onConfigChange sees the config with `key` already
 * written. No-op for an unknown device.
 */
export function applyDeviceConfigChange(
  api: ConfigWriter,
  deviceId: DeviceId,
  key: string,
  value: unknown,
  drawing?: ConfigChangeDrawing
): ConfigChangeResult {
  const result: ConfigChangeResult = { removedPins: [], detachedWires: [] };
  const device = api.runtime.getDevice(deviceId);
  if (!device) return result;

  const pinsBefore = Object.keys(api.runtime.getDeviceLayout(deviceId)?.pins ?? {});

  api.setConfig(deviceId, key, value);

  const updates = device.definition.onConfigChange?.(key, value, device.context.config);
  if (updates) {
    for (const [updateKey, updateValue] of Object.entries(updates)) {
      api.setConfig(deviceId, updateKey, updateValue);
    }
  }

  // The device computes from its config: run it on the new one, once for
  // the edit. Its pins kept what the old config gave them until a Reset.
  api.runtime.refreshDevice(deviceId);

  // A config change can move the pins — raising a gate's input count respaces
  // every pin on that edge — and the wires used to stay on the old positions,
  // leaving them ending in mid-air beside the device they belong to. Same
  // silent-wrongness as Align: the connections survive, so the simulation is
  // right and only the picture is wrong.
  const layout = api.runtime.getDeviceLayout(deviceId);
  result.removedPins = pinsBefore.filter((pinName) => !(pinName in (layout?.pins ?? {})));
  if (!drawing) return result;

  // The runtime has let go of a removed pin's connections. The drawn wire
  // stays where it is, with that end on nothing: it is still there to see and
  // to put on another pin, and a floating end is something a saved file may
  // have, where an end on a pin the device lacks makes the file unopenable.
  const gone = (pin: WireSegment["fromPin"]) => pin?.deviceId === deviceId && result.removedPins.includes(pin.pinName);
  for (const wire of drawing.wires.values()) {
    const fromGone = gone(wire.fromPin);
    const toGone = gone(wire.toPin);
    if (!fromGone && !toGone) continue;
    drawing.updateWire(wire.id, { ...(fromGone && { fromPin: undefined }), ...(toGone && { toPin: undefined }) });
    result.detachedWires.push(wire.id);
  }

  const position = drawing.positions.get(deviceId);
  if (!position) return result;

  reattachWiresToDevice({
    deviceId,
    position,
    layout: api.runtime.getDeviceLayout(deviceId),
    transform: position.transform,
    wires: [...drawing.wires.values()].filter(
      (wire) => wire.fromPin?.deviceId === deviceId || wire.toPin?.deviceId === deviceId,
    ),
    onWireUpdate: drawing.updateWirePoints,
  });
  return result;
}
