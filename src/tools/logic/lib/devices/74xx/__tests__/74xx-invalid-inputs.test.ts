/**
 * An Invalid input is passed on.
 *
 * Invalid (`undefined`) is a conflict between drivers. A part cannot know
 * which level such an input has, so an output that the input decides is
 * Invalid as well; the devices README says so ("an `undefined` input it has
 * to pass on"). Siblings disagreed: the 74LS365 passed an Invalid on and the
 * 74LS366 made it HIGH, the 74LS244 passed it on and the 74LS541 made it LOW,
 * the 74LS138 did not decode it and the 74LS42 decoded it as 0, the 74LS283
 * did not add it and the 74LS83 added it as 0.
 *
 * The rule here is the one the well-behaved ones kept, held for every part of
 * the five folders, the gates among them (the 74LS00 passed an Invalid on and
 * the 74LS05 made it a level): put a part's inputs at some levels, and take one input
 * that is no control. If an output differs between that input LOW and that
 * input HIGH, the input decides it there, and with the input Invalid the
 * output has to be Invalid. Where the output is the same either way, it may
 * stay what it is; a part that makes it Invalid with the rest is not wrong.
 *
 * Controls keep their own rule, which was never in dispute: an enable, a
 * strobe or a blanking input asserts at one level only, and anything else,
 * Invalid included, is "not asserted".
 */
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import { withInvalidPassedOn } from "@/tools/logic/lib/devices/shared/invalid-inputs";
import type { ComputeResults, DeviceContext, SignalValue } from "@/tools/logic/lib/types";

const FOLDERS = ["74xx-arithmetic", "74xx-buffers", "74xx-encoders", "74xx-gates", "74xx-mux"];

/** Enables, strobes, direction, blanking and lamp test, by the names these parts give them. */
const CONTROL = /^(\d?OE|\d?G\d?[AB]?|GAB|GBA|DIR|EI|BI|LT|RBI)$/;
/** Data inputs that carry a control's name: the parity inputs G, and the carry generate inputs G0 to G3. */
const DATA_ALL_THE_SAME: Record<string, RegExp> = {
  "74LS180": /^G$/,
  "74LS280": /^G$/,
  "74LS182": /^G\d$/,
  // The wide gates letter their inputs A to H and beyond.
  "74LS30": /^G$/,
  "74LS54": /^G$/,
  "74LS55": /^G$/,
  "74LS133": /^G$/,
  "74LS134": /^G$/,
};

/**
 * Parts that keep what they are given: a latch or a register stores a level,
 * and their stored bits have no way to be Invalid. They are left as they are.
 */
const STORES_ITS_INPUTS = new Set(["74LS137", "74LS274", "74LS298", "74LS533", "74LS534"]);

function outputsOf(definition: DeviceDefinition, input: Map<string, SignalValue>): Record<string, SignalValue> {
  const config = new Map(Object.entries(definition.getInitialConfig?.() ?? {}));
  const context = { input: new Map(input), output: new Map(), state: new Map(Object.entries(definition.getInitialState?.() ?? {})), config, pinConfig: new Map() } as unknown as DeviceContext;
  let outputs: Record<string, SignalValue> = {};
  for (const result of definition.compute(context) ?? []) outputs = { ...outputs, ...result.output };
  return outputs;
}

const ALL: Record<string, DeviceDefinition> = IC_74XX_DEVICES;
const PARTS = Object.entries(ALL).filter(([type, definition]) => FOLDERS.includes(definition.category ?? "") && !STORES_ITS_INPUTS.has(type));

describe("an Invalid input makes Invalid the outputs it decides", () => {
  it("covers the four folders", () => {
    expect(PARTS.length).toBeGreaterThanOrEqual(105);
    for (const type of STORES_ITS_INPUTS) expect(ALL[type]).toBeDefined();
  });

  it.each(PARTS)("%s", (type, definition) => {
    const layout = definition.getLayout(new Map(Object.entries(definition.getInitialConfig?.() ?? {})));
    const inputs = Object.entries(layout.pins)
      .filter(([, pin]) => pin.direction !== "output")
      .map(([name]) => name);
    const data = inputs.filter((name) => !CONTROL.test(name) || DATA_ALL_THE_SAME[type]?.test(name));

    // The same levels every run: all low, all high, and two dozen mixtures from the part's name.
    let seed = [...type].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
    const bit = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) >>> 16) & 1;
    const settings: Array<Map<string, SignalValue>> = [new Map(inputs.map((name) => [name, false])), new Map(inputs.map((name) => [name, true]))];
    // And the data all one way with the controls the other: a wide gate behind an active-low enable decides nothing otherwise.
    settings.push(new Map(inputs.map((name) => [name, data.includes(name)])), new Map(inputs.map((name) => [name, !data.includes(name)])));
    for (let i = 0; i < 24; i += 1) settings.push(new Map(inputs.map((name) => [name, bit() === 1])));

    const cleaned = new Set<string>();
    let decided = 0;
    for (const levels of settings) {
      for (const name of data) {
        const low = outputsOf(definition, new Map(levels).set(name, false));
        const high = outputsOf(definition, new Map(levels).set(name, true));
        const invalid = outputsOf(definition, new Map(levels).set(name, undefined));
        for (const output of Object.keys(low)) {
          // Not decided by this input here: it may stay what it is, and some parts make it Invalid with the rest.
          if (low[output] === high[output]) continue;
          decided += 1;
          if (invalid[output] !== undefined) cleaned.add(`${name} to ${output}`);
        }
      }
    }

    expect([...cleaned].sort()).toEqual([]);
    // A part none of whose inputs decided anything would pass without being tested.
    expect(decided).toBeGreaterThan(0);
  });
});

describe("withInvalidPassedOn", () => {
  const contextOf = (input: Record<string, SignalValue>) => ({ input: new Map(Object.entries(input)), output: new Map(), state: new Map(), config: new Map(), pinConfig: new Map() }) as unknown as DeviceContext;
  const level = (context: DeviceContext, name: string) => context.input.get(name) === true;
  /** Y = A and B while G is low; High-Z otherwise. P = A, whatever G is. */
  const gate = withInvalidPassedOn((context) => [{ ticks: 0, output: { Y: context.input.get("G") === false ? level(context, "A") && level(context, "B") : null, P: level(context, "A") } }], ["G"]);
  const outputs = (results: ComputeResults | null) => results![0].output;

  it("computes the part as it is when no input is Invalid", () => {
    expect(outputs(gate(contextOf({ G: false, A: true, B: true })))).toEqual({ Y: true, P: true });
  });

  it("makes Invalid the outputs an Invalid input decides, and leaves the others", () => {
    // B decides Y while A is high, and never P.
    expect(outputs(gate(contextOf({ G: false, A: true, B: undefined })))).toEqual({ Y: undefined, P: true });
    // With A low, Y is low whatever B is.
    expect(outputs(gate(contextOf({ G: false, A: false, B: undefined })))).toEqual({ Y: false, P: false });
  });

  it("leaves a control to the part: an Invalid enable is not asserted", () => {
    expect(outputs(gate(contextOf({ G: undefined, A: true, B: true })))).toEqual({ Y: null, P: true });
  });

  it("keeps a disabled part's outputs as they are, however many inputs are Invalid", () => {
    const wide = withInvalidPassedOn((context) => [{ ticks: 0, output: { Y: context.input.get("G") === false ? [..."ABCDEFGH"].every((name) => level(context, `D${name}`)) : null } }], ["G"]);
    const data = Object.fromEntries([..."ABCDEFGH"].map((name) => [`D${name}`, undefined]));

    // Eight Invalid inputs are more than are counted through: the levels are sampled.
    expect(outputs(wide(contextOf({ G: true, ...data })))).toEqual({ Y: null });
    expect(outputs(wide(contextOf({ G: false, ...data })))).toEqual({ Y: undefined });
  });

  it("computes a part that keeps state as it is", () => {
    const latch = withInvalidPassedOn((context) => [{ ticks: 0, output: { Q: level(context, "D") }, state: { q: level(context, "D") } }], []);

    expect(latch(contextOf({ D: undefined }))).toEqual([{ ticks: 0, output: { Q: false }, state: { q: false } }]);
  });
});
