/**
 * Counters chained by their carry outputs.
 *
 * A carry output is a clock for the next stage: it repeats the low part of
 * the clock that takes the stage past its terminal count, so its rising edge
 * comes as the stage rolls over. The 74LS191's and the 74LS192's were low
 * during the high part instead, a half period early: two 192s read 19 between
 * 09 and 10, and a 191 enabled by the one before it never counted. A device's
 * own sequences cannot show that; it takes two of them.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { CompositePin, DeviceId } from "@/tools/logic/lib/types";

const pin = (deviceId: DeviceId, pinName: string): CompositePin => ({ deviceId, pinName });
const settle = (runtime: LogicRuntime) => {
  for (let i = 0; i < 6; i++) runtime.loop();
};
const count = (runtime: LogicRuntime, deviceId: DeviceId) => runtime.getDevice(deviceId)!.context.state.get("count") as number;

interface Parts {
  clock: DeviceId;
  /** Asserted once, with the clock at rest, to start both stages from zero. */
  zero: DeviceId;
  low: DeviceId;
  high: DeviceId;
  vcc: DeviceId;
  gnd: DeviceId;
}

/**
 * Two stages on one sheet clock; `wire` connects them. Returns what the pair
 * reads after each half period. `zeroLevel` is the level that zeroes them.
 */
function run(type: string, radix: number, pulses: number, zeroLevel: boolean, wire: (runtime: LogicRuntime, parts: Parts) => void): number[] {
  const runtime = new LogicRuntime();
  const vcc = runtime.addDevice("VCC");
  const gnd = runtime.addDevice("GND");
  const clock = runtime.addDevice("SHEET_INPUT", { label: "CLK" });
  const zero = runtime.addDevice("SHEET_INPUT", { label: "ZERO" });
  const low = runtime.addDevice(type);
  const high = runtime.addDevice(type);
  wire(runtime, { clock, zero, low, high, vcc, gnd });
  // Clocks rest HIGH: the carry outputs pulse on the low part.
  runtime.setSheetInputValue(clock, true);
  runtime.setSheetInputValue(zero, zeroLevel);
  settle(runtime);
  runtime.setSheetInputValue(zero, !zeroLevel);
  settle(runtime);
  expect([count(runtime, low), count(runtime, high)]).toEqual([0, 0]);

  const seen: number[] = [];
  for (let i = 0; i < pulses; i++) {
    for (const level of [false, true]) {
      runtime.setSheetInputValue(clock, level);
      settle(runtime);
      seen.push(count(runtime, high) * radix + count(runtime, low));
    }
  }
  return seen;
}

describe("two 74LS192 decade counters, the first's carry clocking the second", () => {
  const readings = () =>
    run("74LS192", 10, 21, true, (runtime, { clock, zero, low, high, vcc }) => {
      for (const part of [low, high]) {
        runtime.addConnection(pin(zero, "OUT"), pin(part, "CLR"));
        runtime.addConnection(pin(vcc, "OUT"), pin(part, "LOAD"));
        runtime.addConnection(pin(vcc, "OUT"), pin(part, "DOWN"));
      }
      runtime.addConnection(pin(clock, "OUT"), pin(low, "UP"));
      runtime.addConnection(pin(low, "CO"), pin(high, "UP"));
    });

  it("count 0 to 20 and on, a step for each clock pulse", () => {
    // Read after each rising edge: the odd places.
    expect(readings().filter((_, i) => i % 2 === 1)).toEqual([...Array(21).keys()].map((n) => n + 1));
  });

  it("never read 19 on the way from 9 to 10: the second stage steps as the first rolls over, not as it reaches 9", () => {
    const seen = readings();
    const nine = seen.indexOf(9);

    expect(seen.slice(nine, nine + 3)).toEqual([9, 9, 10]);
  });
});

describe("two 74LS191 counters", () => {
  /** Counting up, and loading zero while the zero line is low. */
  const common = (runtime: LogicRuntime, { zero, low, high, gnd }: Parts) => {
    for (const part of [low, high]) {
      runtime.addConnection(pin(zero, "OUT"), pin(part, "LOAD"));
      runtime.addConnection(pin(gnd, "OUT"), pin(part, "D/U"));
      for (const data of ["A", "B", "C", "D"]) runtime.addConnection(pin(gnd, "OUT"), pin(part, data));
    }
  };

  it("count to 35 with the first's ripple clock as the second's clock", () => {
    const seen = run("74LS191", 16, 35, false, (runtime, parts) => {
      const { clock, low, high, gnd } = parts;
      common(runtime, parts);
      runtime.addConnection(pin(gnd, "OUT"), pin(low, "E"));
      runtime.addConnection(pin(gnd, "OUT"), pin(high, "E"));
      runtime.addConnection(pin(clock, "OUT"), pin(low, "CLK"));
      runtime.addConnection(pin(low, "RCO"), pin(high, "CLK"));
    });

    expect(seen.filter((_, i) => i % 2 === 1)).toEqual([...Array(35).keys()].map((n) => n + 1));
    // Not 31 on the way from 15 to 16: the pulse is the low part of the clock, and its rising edge the rollover.
    const fifteen = seen.indexOf(15);
    expect(seen.slice(fifteen, fifteen + 3)).toEqual([15, 15, 16]);
  });

  /** Both stages on one clock, the first's ripple clock enabling the second; `clocked` is the order their clock wires were drawn in. */
  const onOneClock = (clocked: "second stage first" | "first stage first") =>
    run("74LS191", 16, 35, false, (runtime, parts) => {
      const { clock, low, high, gnd } = parts;
      common(runtime, parts);
      runtime.addConnection(pin(gnd, "OUT"), pin(low, "E"));
      runtime.addConnection(pin(low, "RCO"), pin(high, "E"));
      for (const part of clocked === "second stage first" ? [high, low] : [low, high]) runtime.addConnection(pin(clock, "OUT"), pin(part, "CLK"));
    }).filter((_, i) => i % 2 === 1);

  it("count to 35 on one clock, the first's ripple clock enabling the second", () => {
    expect(onOneClock("second stage first")).toEqual([...Array(35).keys()].map((n) => n + 1));
  });

  // Not the counter's doing, and so marked as failing rather than left out. On
  // a clock edge the runtime computes the first stage, then the second, and
  // queues both results. Applying the first one's raises the second stage's
  // enable, which computes that stage again from the state its own queued
  // result is about to replace; the later result then writes over the count.
  // The order the clock wires were drawn in decides. It is the register's
  // ADD-209 (how a level's computes are ordered), which waits for the owner.
  it.failing("count to 35 on one clock whichever clock wire was drawn first", () => {
    expect(onOneClock("first stage first")).toEqual([...Array(35).keys()].map((n) => n + 1));
  });
});

describe("a 74LS191's MAX/MIN output", () => {
  it("shows the terminal count whether or not the counter is enabled", () => {
    // It was gated by the enable, so a counter stopped at 15 did not say so.
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const gnd = runtime.addDevice("GND");
    const part = runtime.addDevice("74LS191");
    // Loads 15 (the data inputs float HIGH, as TTL inputs do) and stays disabled.
    runtime.addConnection(pin(gnd, "OUT"), pin(part, "LOAD"));
    runtime.addConnection(pin(vcc, "OUT"), pin(part, "E"));
    runtime.addConnection(pin(gnd, "OUT"), pin(part, "D/U"));
    settle(runtime);

    expect(count(runtime, part)).toBe(15);
    expect(runtime.getDevice(part)!.context.output.get("MAX/MIN")).toBe(true);
    expect(runtime.getDevice(part)!.context.output.get("RCO")).toBe(true);
  });
});

/*
 * The 74LS92 with QA wired to CLKB, as a divide-by-twelve. Its second section
 * is a divide-by-three (QB, QC) followed by a divide-by-two (QD): the data
 * sheets' count table never has QC and QB high together, and QD is high for
 * the second six counts, a square wave at a twelfth of the clock. The model
 * counted the section in plain binary to five, so QC and QB read 11 at
 * counts 6 and 7 and QD was high for the last four counts only.
 */
describe("74LS92 as a divide-by-twelve", () => {
  it("counts through the data sheets' table, QD QC QB QA", () => {
    const runtime = new LogicRuntime();
    const clock = runtime.addDevice("SHEET_INPUT", { label: "CLK" });
    const zero = runtime.addDevice("SHEET_INPUT", { label: "ZERO" });
    const counter = runtime.addDevice("74LS92");
    runtime.addConnection(pin(zero, "OUT"), pin(counter, "R01"));
    runtime.addConnection(pin(zero, "OUT"), pin(counter, "R02"));
    runtime.addConnection(pin(clock, "OUT"), pin(counter, "CLKA"));
    runtime.addConnection(pin(counter, "QA"), pin(counter, "CLKB"));
    // Reset once, with the clock at rest: CLKB is open until QA first drives it, which counts as an edge.
    runtime.setSheetInputValue(clock, true);
    runtime.setSheetInputValue(zero, true);
    settle(runtime);
    runtime.setSheetInputValue(zero, false);
    settle(runtime);
    const read = () => ["QD", "QC", "QB", "QA"].map((name) => (runtime.getDevice(counter)!.context.output.get(name) === true ? "1" : "0")).join("");
    const start = read();

    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      runtime.setSheetInputValue(clock, false);
      settle(runtime);
      seen.push(read());
      runtime.setSheetInputValue(clock, true);
      settle(runtime);
    }

    expect(start).toBe("0000");
    expect(seen).toEqual(["0001", "0010", "0011", "0100", "0101", "1000", "1001", "1010", "1011", "1100", "1101", "0000"]);
  });
});
