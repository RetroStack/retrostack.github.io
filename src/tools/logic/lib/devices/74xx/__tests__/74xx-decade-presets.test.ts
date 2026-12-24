/**
 * A decade counter preset past 9.
 *
 * The four flip-flops of a decade counter take any value at a preset, and
 * the six past 9 are states of the part like the other ten: the outputs show
 * what was loaded, and the sheet's state diagram says how each gets back
 * into 0 to 9, which is within two counts for all of these. The models did
 * three other things with a preset of 15: five clamped it to 9, one took it
 * modulo 10, and one stepped its divide-by-5 section from 5, 6 and 7 to 0.
 *
 * The expectations are the state diagrams as printed:
 * - 74LS160A, 162A: Motorola, FAST and LS TTL Data, 5-279
 * - 74LS168: National, LS/S/TTL Logic Databook 1989, 2-202
 * - 74LS190, 192: Motorola, FAST and LS TTL Data, 5-342 and 5-352
 * - 74LS196: National, LS/S/TTL Logic Databook 1989, 2-254
 * The 74LS176 is the '196 at a lower clock rate and is held to its diagram.
 */
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import type { DeviceContext, SignalValue } from "@/tools/logic/lib/types";

const ALL: Record<string, DeviceDefinition> = IC_74XX_DEVICES;
type Levels = Record<string, boolean>;

/** A part with every input at rest (HIGH), driven one change of inputs at a time. */
function part(type: string) {
  const definition = ALL[type]!;
  const input = new Map<string, SignalValue>();
  for (const [name, pin] of Object.entries(definition.getLayout(new Map()).pins)) if (pin.direction !== "output") input.set(name, true);
  const state = new Map<string, unknown>(Object.entries(definition.getInitialState?.() ?? {}));
  const output: Record<string, SignalValue> = {};
  const context = { input, output: new Map(), state, config: new Map(), pinConfig: new Map() } as unknown as DeviceContext;
  const set = (levels: Levels) => {
    for (const [name, level] of Object.entries(levels)) input.set(name, level);
    for (const result of definition.compute(context) ?? []) {
      Object.assign(output, result.output);
      for (const [key, value] of Object.entries(result.state ?? {})) state.set(key, value);
    }
  };
  set({});
  const value = () => ["QA", "QB", "QC", "QD"].reduce((sum, name, bit) => sum + (output[name] === true ? 1 << bit : 0), 0);
  return { set, value, output };
}

const bits = (value: number, names: string[]): Levels => Object.fromEntries(names.map((name, bit) => [name, (value & (1 << bit)) !== 0]));
const ABCD = ["A", "B", "C", "D"];

interface Driver {
  preset: (counter: ReturnType<typeof part>, value: number) => void;
  up: (counter: ReturnType<typeof part>) => void;
  down?: (counter: ReturnType<typeof part>) => void;
}

const clocked = (enable: Levels): Pick<Driver, "preset"> => ({
  // A synchronous load: the data goes in at the clock's rising edge.
  preset: (counter, value) => {
    counter.set({ ...bits(value, ABCD), LOAD: false, CLK: false });
    counter.set({ CLK: true });
    counter.set({ LOAD: true, ...enable });
  },
});
const tick = (counter: ReturnType<typeof part>) => {
  counter.set({ CLK: false });
  counter.set({ CLK: true });
};

const DRIVERS: Record<string, Driver> = {
  "74LS160": { ...clocked({ ENP: true, ENT: true }), up: tick },
  "74LS162": { ...clocked({ ENP: true, ENT: true }), up: tick },
  "74LS168": {
    ...clocked({ ENP: false, ENT: false }),
    up: (counter) => { counter.set({ "U/D": true }); tick(counter); },
    down: (counter) => { counter.set({ "U/D": false }); tick(counter); },
  },
  "74LS190": {
    preset: (counter, value) => { counter.set({ ...bits(value, ABCD), LOAD: false }); counter.set({ LOAD: true, CTEN: false }); },
    up: (counter) => { counter.set({ "D/U": false }); tick(counter); },
    down: (counter) => { counter.set({ "D/U": true }); tick(counter); },
  },
  "74LS192": {
    preset: (counter, value) => { counter.set({ CLR: false, ...bits(value, ABCD), LOAD: false }); counter.set({ LOAD: true }); },
    up: (counter) => { counter.set({ UP: false }); counter.set({ UP: true }); },
    down: (counter) => { counter.set({ DOWN: false }); counter.set({ DOWN: true }); },
  },
  "74LS176": {
    preset: (counter, value) => { counter.set({ ...bits(value, ["D0", "D1", "D2", "D3"]), LOAD: false }); counter.set({ LOAD: true }); },
    up: (counter) => { counter.set({ CLK1: false }); counter.set({ CLK1: true }); },
  },
  "74LS196": {
    // QA wired to CLK2, which makes the two sections one decade counter.
    preset: (counter, value) => { counter.set({ ...bits(value, ["AB", "B", "C", "D"]), LOAD: false }); counter.set({ CLK2: counter.output.QA === true }); counter.set({ LOAD: true }); },
    up: (counter) => { counter.set({ CLK1: true }); counter.set({ CLK1: false }); counter.set({ CLK2: counter.output.QA === true }); },
  },
};

/** From each preset past 9: the two states that follow, counting up and counting down. */
const RETURNS_BY_4_AND_0 = { 10: [11, 4], 11: [4, 5], 12: [13, 4], 13: [4, 5], 14: [15, 0], 15: [0, 1] };
const RETURNS_BY_6_4_2 = { 10: [11, 6], 11: [6, 7], 12: [13, 4], 13: [4, 5], 14: [15, 2], 15: [2, 3] };
const RETURNS_BY_2_4_6 = { 10: [11, 2], 11: [2, 3], 12: [13, 4], 13: [4, 5], 14: [15, 6], 15: [6, 7] };
const ONE_BELOW = { 10: [9, 8], 11: [10, 9], 12: [11, 10], 13: [12, 11], 14: [13, 12], 15: [14, 13] };
const SHEETS: Record<string, { up: Record<number, number[]>; down?: Record<number, number[]> }> = {
  "74LS160": { up: RETURNS_BY_4_AND_0 },
  "74LS162": { up: RETURNS_BY_4_AND_0 },
  "74LS168": { up: RETURNS_BY_4_AND_0, down: { 10: [1, 0], 11: [10, 1], 12: [3, 2], 13: [12, 3], 14: [5, 4], 15: [14, 5] } },
  "74LS190": { up: RETURNS_BY_6_4_2, down: ONE_BELOW },
  "74LS192": { up: RETURNS_BY_6_4_2, down: ONE_BELOW },
  "74LS176": { up: RETURNS_BY_2_4_6 },
  "74LS196": { up: RETURNS_BY_2_4_6 },
};

describe.each(Object.keys(SHEETS))("%s preset past 9", (type) => {
  const driver = DRIVERS[type]!;
  const sheet = SHEETS[type]!;

  it.each([10, 11, 12, 13, 14, 15])("shows %i when it is loaded", (value) => {
    const counter = part(type);
    driver.preset(counter, value);

    expect(counter.value()).toBe(value);
  });

  it.each(Object.entries(sheet.up).map(([from, to]) => [Number(from), to] as const))("counts up from %i as the state diagram has it", (from, to) => {
    const counter = part(type);
    driver.preset(counter, from);
    const seen = to.map(() => { driver.up(counter); return counter.value(); });

    expect(seen).toEqual(to);
  });

  if (sheet.down) {
    it.each(Object.entries(sheet.down).map(([from, to]) => [Number(from), to] as const))("counts down from %i as the state diagram has it", (from, to) => {
      const counter = part(type);
      driver.preset(counter, from);
      const seen = to.map(() => { driver.down!(counter); return counter.value(); });

      expect(seen).toEqual(to);
    });
  }

  it("still counts 0 to 9 and round", () => {
    const counter = part(type);
    driver.preset(counter, 0);
    const seen = Array.from({ length: 11 }, () => { driver.up(counter); return counter.value(); });

    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1]);
  });
});

describe("the 74LS196's divide-by-5 section, on its own clock", () => {
  it.each([[5, 1], [6, 2], [7, 3]])("goes from %i to %i", (from, to) => {
    const counter = part("74LS196");
    counter.set({ AB: false, ...bits(from, ["B", "C", "D"]), LOAD: false });
    counter.set({ LOAD: true });
    counter.set({ CLK2: false });

    expect(counter.value() >> 1).toBe(to);
  });
});

describe("the carry of a decade counter in a state past 9", () => {
  it("is not given by the 74LS160 and 162, whose sheet decodes 9 alone", () => {
    for (const type of ["74LS160", "74LS162"]) {
      for (const value of [10, 11, 12, 13, 14, 15]) {
        const counter = part(type);
        DRIVERS[type]!.preset(counter, value);
        expect(counter.output.RCO).toBe(false);
      }
    }
  });

  it("is given by the 74LS168 at 11, 13 and 15 counting up, as its sheet says", () => {
    const low = [9, 10, 11, 12, 13, 14, 15].filter((value) => {
      const counter = part("74LS168");
      DRIVERS["74LS168"]!.preset(counter, value);
      counter.set({ "U/D": true });
      return counter.output.RCO === false;
    });

    expect(low).toEqual([9, 11, 13, 15]);
  });

  it("is given by the 74LS190 and 192 where Q0 and Q3 are high, by their sheets' equations", () => {
    const max = [9, 10, 11, 12, 13, 14, 15].filter((value) => {
      const counter = part("74LS190");
      DRIVERS["74LS190"]!.preset(counter, value);
      counter.set({ "D/U": false });
      return counter.output.MAX === true && counter.output.RCO === false;
    });
    const carry = [9, 10, 11, 12, 13, 14, 15].filter((value) => {
      const counter = part("74LS192");
      DRIVERS["74LS192"]!.preset(counter, value);
      counter.set({ UP: false });
      return counter.output.CO === false;
    });

    expect(max).toEqual([9, 11, 13, 15]);
    expect(carry).toEqual([9, 11, 13, 15]);
  });
});
