/**
 * How a clock's period is shared between HIGH and LOW.
 *
 * The high ticks were floored at one and not capped, and the low ticks then
 * floored at one: a period of 2 at 75% ran two ticks high and one low, a
 * clock of three ticks under a body that reads T=2, and any period at 100%
 * ran a tick longer than it was set to.
 */
import { clockTicks } from "@/tools/logic/lib/devices/shared/clock-ticks";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";

describe("a clock's ticks", () => {
  it.each([
    [2, 0.5, 1, 1],
    [4, 0.75, 3, 1],
    [4, 0.25, 1, 3],
    [10, 0.5, 5, 5],
    // The cases that ran long: the period is kept, and the duty gives way.
    [2, 0.75, 1, 1],
    [2, 1, 1, 1],
    [4, 1, 3, 1],
    [3, 0.9, 2, 1],
    // And the ones that only could not be all LOW.
    [2, 0, 1, 1],
    [4, 0, 1, 3],
  ])("period %i at a duty of %f: %i high, %i low", (period, duty, highTicks, lowTicks) => {
    expect(clockTicks(period, duty)).toEqual({ highTicks, lowTicks });
  });

  it("always add up to the period, with at least one tick of each level", () => {
    for (let period = 2; period <= 12; period++) {
      for (let percent = 0; percent <= 100; percent += 5) {
        const { highTicks, lowTicks } = clockTicks(period, percent / 100);
        expect(highTicks + lowTicks).toBe(period);
        expect(Math.min(highTicks, lowTicks)).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

describe.each(["FREE_CLOCK", "GATED_CLOCK"])("a %s on the sheet", (type) => {
  /** The output over `ticks` ticks, as a string of 1 and 0. */
  const wave = (config: Record<string, unknown>, ticks: number) => {
    const runtime = new LogicRuntime();
    const clock = runtime.addDevice(type, config);
    // A gated clock runs while its enable is held HIGH.
    if (type === "GATED_CLOCK") runtime.addConnection({ deviceId: runtime.addDevice("VCC"), pinName: "OUT" }, { deviceId: clock, pinName: "ENABLE" });
    for (let i = 0; i < 4; i++) runtime.loop();
    let seen = "";
    for (let i = 0; i < ticks; i++) {
      runtime.loop();
      seen += runtime.getDevice(clock)!.context.output.get("OUT") === true ? "1" : "0";
    }
    return seen;
  };
  /** The length of the stretch the wave repeats in. */
  const periodOf = (seen: string) => [1, 2, 3, 4, 5, 6, 7, 8].find((length) => seen.slice(length) === seen.slice(0, -length));

  it("repeats every 2 ticks when set to a period of 2, whatever its duty", () => {
    for (const dutyCycle of [0, 0.25, 0.5, 0.75, 1]) expect(periodOf(wave({ period: 2, dutyCycle }, 24))).toBe(2);
  });

  it("repeats every 4 ticks when set to a period of 4, with three of them high at 75% and at 100%", () => {
    for (const dutyCycle of [0.75, 1]) {
      const seen = wave({ period: 4, dutyCycle }, 24);
      expect(periodOf(seen)).toBe(4);
      expect(seen.slice(4, 8).split("1").length - 1).toBe(3);
    }
  });
});
