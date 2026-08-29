/**
 * Nav Child Grouping
 *
 * Buckets a nav section's children into their domain groups, so the tools hub,
 * the header menu, the mobile menu and the footer all group identically from
 * one implementation rather than three that drift.
 *
 * @module core/lib/navGroups
 */
import type { NavChild, ToolGroup } from "@/core/lib/constants";

export interface NavChildGroup {
  /** The group these items belong to, or null for the catch-all bucket. */
  group: ToolGroup | null;
  items: NavChild[];
}

/**
 * Bucket children into groups, in `order`.
 *
 * Total by construction: every input reaches an output group. Children with no
 * `group` land in a trailing `null` bucket rather than disappearing, so a tool
 * added to NAV_ITEMS and forgotten here still renders - navGroups.test.ts is
 * what fails, not the page.
 *
 * Empty groups are dropped, so a group whose only members are disabled (callers
 * filter on `enabled` first) does not leave a heading with nothing under it. A
 * section with no grouped children at all therefore yields a single null
 * bucket, which is exactly the flat list it rendered before.
 */
export function groupNavChildren(children: NavChild[], order: readonly ToolGroup[]): NavChildGroup[] {
  const groups: NavChildGroup[] = [];

  for (const group of order) {
    const items = children.filter((child) => child.group === group);
    if (items.length > 0) {
      groups.push({ group, items });
    }
  }

  const ungrouped = children.filter((child) => child.group === undefined || !order.includes(child.group));
  if (ungrouped.length > 0) {
    groups.push({ group: null, items: ungrouped });
  }

  return groups;
}
