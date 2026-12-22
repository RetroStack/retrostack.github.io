/**
 * The time axis of the Digital Analyzer.
 */

import type { SnifferData } from "@/tools/logic/lib/types";

/**
 * The analyzer's column for each tick that any sniffer was sampled at, in
 * order of tick. Sniffers are placed by it, so samples of one tick stand in
 * one column whenever each sniffer was added. A tick nothing was sampled at
 * has no column: only steps are sampled, and a free run between two of them
 * moves the tick count on by thousands.
 */
export function tickColumns(sniffers: Iterable<SnifferData>): Map<number, number> {
  const ticks = new Set<number>();
  for (const { samples } of sniffers) {
    for (const sample of samples) ticks.add(sample.tick);
  }
  return new Map([...ticks].sort((a, b) => a - b).map((tick, column) => [tick, column]));
}
