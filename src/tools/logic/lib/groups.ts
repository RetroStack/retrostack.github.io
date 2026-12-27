/**
 * Groups of devices and decorations that are selected and moved together.
 */

import type { SelectionItem } from "@/tools/logic/lib/selection";
import type { DecorationId, DeviceId, GroupId, SelectionGroup } from "@/tools/logic/lib/types";

/** What selecting a group selects: every member, its devices and then its decorations. */
export function groupItems(group: SelectionGroup): SelectionItem[] {
  return [
    ...group.deviceIds.map((deviceId): SelectionItem => ({ type: "device", deviceId })),
    ...group.decorationIds.map((decorationId): SelectionItem => ({ type: "decoration", decorationId })),
  ];
}

/**
 * The groups without the devices and decorations that were deleted. A group
 * left with fewer than two members is no group and goes with them. Returns
 * the same map when no group had any of them.
 */
export function pruneGroups(groups: Map<GroupId, SelectionGroup>, deletedDeviceIds: Iterable<DeviceId>, deletedDecorationIds: Iterable<DecorationId>): Map<GroupId, SelectionGroup> {
  const devices = new Set(deletedDeviceIds);
  const decorations = new Set(deletedDecorationIds);
  let pruned: Map<GroupId, SelectionGroup> | null = null;
  for (const group of groups.values()) {
    const deviceIds = group.deviceIds.filter((id) => !devices.has(id));
    const decorationIds = group.decorationIds.filter((id) => !decorations.has(id));
    if (deviceIds.length === group.deviceIds.length && decorationIds.length === group.decorationIds.length) continue;
    pruned ??= new Map(groups);
    if (deviceIds.length + decorationIds.length < 2) pruned.delete(group.id);
    else pruned.set(group.id, { ...group, deviceIds, decorationIds });
  }
  return pruned ?? groups;
}
