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

import type { DeviceId } from "@/tools/logic/lib/types";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";

export type ConfigWriter = Pick<UseLogicRuntimeReturn, "runtime" | "setConfig">;

/**
 * Set `key` on a device and apply the dependent updates its definition's
 * onConfigChange returns. onConfigChange sees the config with `key` already
 * written. No-op for an unknown device.
 */
export function applyDeviceConfigChange(
  api: ConfigWriter,
  deviceId: DeviceId,
  key: string,
  value: unknown
): void {
  const device = api.runtime.getDevice(deviceId);
  if (!device) return;

  api.setConfig(deviceId, key, value);

  const updates = device.definition.onConfigChange?.(key, value, device.context.config);
  if (!updates) return;
  for (const [updateKey, updateValue] of Object.entries(updates)) {
    api.setConfig(deviceId, updateKey, updateValue);
  }
}
