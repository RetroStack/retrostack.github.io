/**
 * The editor's config-edit path.
 *
 * Setting one config value can require others to follow - pin names that
 * track a bus width, a constant clamped to a new bit count. A definition
 * declares that through onConfigChange; this helper writes the value and then
 * applies whatever the definition asks for. It deliberately lives in the UI
 * layer rather than in LogicRuntime.setConfig: duplicating a device replays
 * every key of the source config verbatim, and that copy must not have the
 * cascade re-run on top of it.
 */

import type { DeviceId, DevicePosition, Point, WireId, WireSegment } from "@/tools/logic/lib/types";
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
): void {
  const device = api.runtime.getDevice(deviceId);
  if (!device) return;

  api.setConfig(deviceId, key, value);

  const updates = device.definition.onConfigChange?.(key, value, device.context.config);
  if (updates) {
    for (const [updateKey, updateValue] of Object.entries(updates)) {
      api.setConfig(deviceId, updateKey, updateValue);
    }
  }

  // A config change can move the pins — raising a gate's input count respaces
  // every pin on that edge — and the wires used to stay on the old positions,
  // leaving them ending in mid-air beside the device they belong to. Same
  // silent-wrongness as Align: the connections survive, so the simulation is
  // right and only the picture is wrong.
  if (!drawing) return;
  const position = drawing.positions.get(deviceId);
  if (!position) return;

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
}
