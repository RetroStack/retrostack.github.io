/**
 * The editor inspector's tabs, in the order the panel shows them.
 *
 * One list for the tab strip and the agent's `chiptune_set_view`, so a tab
 * added here is a tab both can reach.
 *
 * @module tools/chiptune/lib/inspectorTabs
 */

export const INSPECTOR_TAB_IDS = ["clip", "instrument", "scope"] as const;

export type InspectorTab = (typeof INSPECTOR_TAB_IDS)[number];

export const INSPECTOR_TAB_LABELS: Record<InspectorTab, string> = {
  clip: "Clip",
  instrument: "Sound",
  scope: "Scope",
};
