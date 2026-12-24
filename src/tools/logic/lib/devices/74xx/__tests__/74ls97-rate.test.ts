/**
 * The 74LS97 is a rate multiplier: of every 64 clocks it passes as many to Z
 * as its rate inputs say, spread through the cycle. The model held Z high
 * while its counter was below the rate, which is one long pulse a cycle
 * whatever the rate, so a counter clocked from Z advanced once in 64 clocks
 * where it should advance `rate` times.
 *
 * The spread is the data sheet's (National 5497/DM7497): the gate of the
 * input of weight 32 is open every other clock period, that of weight 16
 * every fourth, and so on, no two at once, and none with the counter at all
 * ones. A pulse is the low half of an open period's clock.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { CompositePin, DeviceId } from "@/tools/logic/lib/types";

const pin = (deviceId: DeviceId, pinName: string): CompositePin => ({ deviceId, pinName });
const RATE_PINS = ["A", "B", "C", "D", "E", "F"];

/** Runs `clocks` clock periods at a rate and returns, for each period, whether Z pulsed in it. */
function pulses(rate: number, clocks = 64): boolean[] {
  const runtime = new LogicRuntime();
  const vcc = runtime.addDevice("VCC");
  const gnd = runtime.addDevice("GND");
  const clock = runtime.addDevice("SHEET_INPUT", { label: "CLK" });
  const part = runtime.addDevice("74LS97", undefined, undefined, { count: 0, prevClk: true });
  for (const name of ["CLR", "EN", "STRB"]) runtime.addConnection(pin(vcc, "OUT"), pin(part, name));
  RATE_PINS.forEach((name, bit) => runtime.addConnection(pin((rate >> bit) & 1 ? vcc : gnd, "OUT"), pin(part, name)));
  runtime.addConnection(pin(clock, "OUT"), pin(part, "CLK"));
  const settle = () => {
    for (let i = 0; i < 4; i++) runtime.loop();
  };
  const z = () => runtime.getDevice(part)!.context.output.get("Z") === true;
  runtime.setSheetInputValue(clock, true);
  settle();

  const seen: boolean[] = [];
  for (let i = 0; i < clocks; i++) {
    // A period as the part sees it: the low half, in which a pulse is passed, then the edge that counts.
    runtime.setSheetInputValue(clock, false);
    settle();
    const low = z();
    runtime.setSheetInputValue(clock, true);
    settle();
    expect(z()).toBe(false);
    seen.push(low);
  }
  return seen;
}
const count = (seen: boolean[]) => seen.filter(Boolean).length;

describe("74LS97 rate multiplier", () => {
  it.each([0, 1, 2, 19, 32, 45, 63])("passes %d of 64 clocks", (rate) => {
    expect(count(pulses(rate))).toBe(rate);
  });

  it("spreads them: weight 32 passes every other clock, starting with the counter at zero", () => {
    const seen = pulses(32);

    expect(seen.slice(0, 8)).toEqual([true, false, true, false, true, false, true, false]);
  });

  it("passes the one clock of weight 1 half way through the cycle, and never the last", () => {
    const seen = pulses(1);

    expect(seen.indexOf(true)).toBe(31);
    expect(pulses(63)[63]).toBe(false);
  });

  it("passes the same clocks in the next cycle", () => {
    const seen = pulses(19, 128);

    expect(seen.slice(64)).toEqual(seen.slice(0, 64));
  });
});
