/**
 * Devices that keep time.
 *
 * A device is computed when one of its inputs changes. One that has to do
 * something with nothing changing - end a pulse it started, run an
 * oscillator - is computed once a tick as well, when its initial config has
 * `isTickDriven`. On that pass, and only on it, its inputs hold TICK_INPUT.
 * Whatever counts ticks must count there and nowhere else: a count taken on
 * every compute moves with each input change, and stands still while the
 * inputs do.
 *
 * And a compute returns a count only when it has changed it. A result is
 * applied a level after it was computed, so two computes can stand in the
 * queue that both began from the same state: an input change that hands
 * back the count it read would undo the tick that had just counted it down.
 * The same goes for an output that follows the count: an input change that
 * decides nothing while a pulse is running leaves the pulse's outputs out of
 * its result, or it would say again what the tick has just ended.
 */

import type { ConfigMetadata } from "@/tools/logic/lib/devices/device-definition";

/** Virtual input present only during a tick-driven device's per-tick compute. */
export const TICK_INPUT = "<TICK>";

/** For a definition's getInitialConfig: has the runtime compute the device once a tick. */
export const TICK_DRIVEN_CONFIG = { isTickDriven: true } as const;

/** For its getConfigMetadata: the Properties panel shows the entry and does not offer to change it. */
export const TICK_DRIVEN_METADATA: ConfigMetadata = { isTickDriven: { type: "readonly", label: "Tick Driven" } };
