/**
 * The compiler output's tabs, in the order the panel shows them.
 *
 * One list for the tab strip and the agent's `gal_set_view`, so a tab added
 * here is a tab both can reach.
 *
 * @module tools/gal/lib/outputTabs
 */

export const GAL_OUTPUT_TAB_IDS = ["jedec", "fuse", "pin", "chip", "internals"] as const;

export type GalOutputTab = (typeof GAL_OUTPUT_TAB_IDS)[number];

export const GAL_OUTPUT_TAB_LABELS: Record<GalOutputTab, string> = {
  jedec: "JEDEC",
  fuse: "Fuse Table",
  pin: "Pin Table",
  chip: "Chip Diagram",
  internals: "Internals",
};
