/**
 * What each pin option is called, in the Properties panel's rows for one
 * device and for several, and in the side panel's.
 */

import type { PinConfigOptionType } from "@/tools/logic/lib/types";

export const PIN_OPTION_LABELS: Record<PinConfigOptionType, string> = {
  inverted: "Inverted",
  openCollector: "Open-Collector",
  terminated: "Terminated",
};
