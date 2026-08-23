/**
 * Selection Utilities
 *
 * Pure functions for manipulating SelectionTarget state.
 */

import type { DeviceId, WireId, JunctionId, SelectionTarget } from "@/tools/logic/lib/types";

/**
 * Get all device IDs from a selection
 */
export function getDeviceIdsFromSelection(selection: SelectionTarget): DeviceId[] {
  if (!selection) return [];
  if (selection.type === "device") return [selection.deviceId];
  if (selection.type === "multi") return selection.deviceIds;
  return [];
}

/**
 * Get all wire IDs from a selection
 */
export function getWireIdsFromSelection(selection: SelectionTarget): WireId[] {
  if (!selection) return [];
  if (selection.type === "wire") return [selection.wireId];
  if (selection.type === "multi") return selection.wireIds;
  return [];
}

/**
 * Get all junction IDs from a selection
 */
export function getJunctionIdsFromSelection(selection: SelectionTarget): JunctionId[] {
  if (!selection) return [];
  if (selection.type === "junction") return [selection.junctionId];
  if (selection.type === "multi") return selection.junctionIds ?? [];
  return [];
}

/**
 * Check if a device is in the selection
 */
export function isDeviceInSelection(selection: SelectionTarget, deviceId: DeviceId): boolean {
  if (!selection) return false;
  if (selection.type === "device") return selection.deviceId === deviceId;
  if (selection.type === "multi") return selection.deviceIds.includes(deviceId);
  return false;
}

/**
 * Check if a wire is in the selection
 */
export function isWireInSelection(selection: SelectionTarget, wireId: WireId): boolean {
  if (!selection) return false;
  if (selection.type === "wire") return selection.wireId === wireId;
  if (selection.type === "multi") return selection.wireIds.includes(wireId);
  return false;
}

/**
 * Check if a junction is in the selection
 */
export function isJunctionInSelection(selection: SelectionTarget, junctionId: JunctionId): boolean {
  if (!selection) return false;
  if (selection.type === "junction") return selection.junctionId === junctionId;
  if (selection.type === "multi") return (selection.junctionIds ?? []).includes(junctionId);
  return false;
}

/**
 * Create a selection from a single device ID
 */
export function createSelectionFromDeviceId(deviceId: DeviceId): SelectionTarget {
  return { type: "device", deviceId };
}

/**
 * Create a selection from multiple device IDs
 */
export function createSelectionFromDeviceIds(deviceIds: DeviceId[]): SelectionTarget {
  if (deviceIds.length === 0) return null;
  if (deviceIds.length === 1) return { type: "device", deviceId: deviceIds[0] };
  return { type: "multi", deviceIds, wireIds: [] };
}

/**
 * Create a selection from a single wire ID
 */
export function createSelectionFromWireId(wireId: WireId): SelectionTarget {
  return { type: "wire", wireId };
}

/**
 * Create a selection from multiple wire IDs
 */
export function createSelectionFromWireIds(wireIds: WireId[]): SelectionTarget {
  if (wireIds.length === 0) return null;
  if (wireIds.length === 1) return { type: "wire", wireId: wireIds[0] };
  return { type: "multi", deviceIds: [], wireIds };
}

/**
 * Add a device to an existing selection
 */
export function addDeviceToSelection(selection: SelectionTarget, deviceId: DeviceId): SelectionTarget {
  if (isDeviceInSelection(selection, deviceId)) return selection;

  const currentIds = getDeviceIdsFromSelection(selection);
  const currentWireIds = getWireIdsFromSelection(selection);
  const newIds = [...currentIds, deviceId];

  if (newIds.length === 1 && currentWireIds.length === 0) {
    return { type: "device", deviceId: newIds[0] };
  }
  return { type: "multi", deviceIds: newIds, wireIds: currentWireIds };
}

/**
 * Remove a device from an existing selection
 */
export function removeDeviceFromSelection(selection: SelectionTarget, deviceId: DeviceId): SelectionTarget {
  if (!isDeviceInSelection(selection, deviceId)) return selection;

  const currentIds = getDeviceIdsFromSelection(selection);
  const currentWireIds = getWireIdsFromSelection(selection);
  const newIds = currentIds.filter((id) => id !== deviceId);

  if (newIds.length === 0 && currentWireIds.length === 0) {
    return null;
  }
  if (newIds.length === 1 && currentWireIds.length === 0) {
    return { type: "device", deviceId: newIds[0] };
  }
  if (newIds.length === 0 && currentWireIds.length === 1) {
    return { type: "wire", wireId: currentWireIds[0] };
  }
  return { type: "multi", deviceIds: newIds, wireIds: currentWireIds };
}

/**
 * Toggle a device in the selection
 */
export function toggleDeviceInSelection(selection: SelectionTarget, deviceId: DeviceId): SelectionTarget {
  if (isDeviceInSelection(selection, deviceId)) {
    return removeDeviceFromSelection(selection, deviceId);
  }
  return addDeviceToSelection(selection, deviceId);
}

/**
 * Merge multiple device IDs into a selection with a modifier
 */
export function mergeDevicesIntoSelection(
  selection: SelectionTarget,
  deviceIds: DeviceId[],
  modifier: "replace" | "add" | "remove" | "toggle"
): SelectionTarget {
  const currentIds = getDeviceIdsFromSelection(selection);
  const currentWireIds = getWireIdsFromSelection(selection);

  let finalIds: DeviceId[];

  switch (modifier) {
    case "replace":
      finalIds = deviceIds;
      break;
    case "add":
      finalIds = [...new Set([...currentIds, ...deviceIds])];
      break;
    case "remove":
      finalIds = currentIds.filter((id) => !deviceIds.includes(id));
      break;
    case "toggle": {
      const idsToAdd = deviceIds.filter((id) => !currentIds.includes(id));
      const idsToRemove = deviceIds.filter((id) => currentIds.includes(id));
      finalIds = [...currentIds.filter((id) => !idsToRemove.includes(id)), ...idsToAdd];
      break;
    }
  }

  // Clear wire selection when modifier is replace
  const wireIds = modifier === "replace" ? [] : currentWireIds;

  if (finalIds.length === 0 && wireIds.length === 0) {
    return null;
  }
  if (finalIds.length === 1 && wireIds.length === 0) {
    return { type: "device", deviceId: finalIds[0] };
  }
  if (finalIds.length === 0 && wireIds.length === 1) {
    return { type: "wire", wireId: wireIds[0] };
  }
  return { type: "multi", deviceIds: finalIds, wireIds };
}
