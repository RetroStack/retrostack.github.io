/**
 * The analyzer's time axis. Every sniffer is sampled at each step, with the
 * tick it was taken at, and the analyzer drew sample number i of each sniffer
 * in column i. A sniffer added after thirty steps had its first sample, of
 * tick 31, drawn under the first sample of the others, of tick 1.
 */

import { tickColumns } from "@/tools/logic/lib/sniffer-timeline";
import type { SnifferData, SnifferId } from "@/tools/logic/lib/types";

function sniffed(id: string, ticks: number[]): SnifferData {
  return {
    sniffer: { id: id as SnifferId, target: { deviceId: "D0" as SnifferData["sniffer"]["target"]["deviceId"], pinName: "OUT" }, name: id, color: "#22c55e" },
    samples: ticks.map((tick) => ({ tick, value: true })),
  };
}

describe("tickColumns", () => {
  it("gives each tick that was sampled a column, in order", () => {
    const columns = tickColumns([sniffed("S0", [4, 5, 6])]);

    expect([...columns]).toEqual([[4, 0], [5, 1], [6, 2]]);
  });

  it("puts a sniffer that started later under the same ticks as the others", () => {
    const columns = tickColumns([sniffed("S0", [1, 2, 3, 4, 5]), sniffed("S1", [4, 5])]);

    expect(columns.get(4)).toBe(3);
    expect(columns.get(5)).toBe(4);
    expect(columns.size).toBe(5);
  });

  it("takes no room for ticks nothing was sampled at", () => {
    // A free run between two steps moves the tick count on by thousands.
    const columns = tickColumns([sniffed("S0", [1, 2, 50_000, 50_001])]);

    expect([...columns.values()]).toEqual([0, 1, 2, 3]);
  });

  it("has a column for a tick only an older sniffer has lost", () => {
    // The oldest samples are dropped past the cap, sniffer by sniffer.
    const columns = tickColumns([sniffed("S0", [3, 4]), sniffed("S1", [2, 3, 4])]);

    expect([...columns]).toEqual([[2, 0], [3, 1], [4, 2]]);
  });

  it("is empty when nothing has been sampled", () => {
    expect(tickColumns([sniffed("S0", [])]).size).toBe(0);
    expect(tickColumns([]).size).toBe(0);
  });
});
