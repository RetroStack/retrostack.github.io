/**
 * An Invalid control is not asserted.
 *
 * A clear, a preset and an output enable assert at one level, low for all of
 * these parts. Most parts test for that level, so a control in conflict is
 * taken for released. Seven tested for the other level instead: the 74LS71
 * cleared and the 74LS72 preset on an Invalid input, the three monostables
 * cut their pulse short, and the two octal latches drove their outputs with
 * an output enable nobody could vouch for.
 *
 * Held here by comparison: with the control Invalid the part does what it
 * does with the control released.
 */
import { IC_74XX_DEVICES } from "@/tools/logic/lib/devices/74xx";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/index";
import type { DeviceContext, SignalValue } from "@/tools/logic/lib/types";

const ALL: Record<string, DeviceDefinition> = IC_74XX_DEVICES;

/** The part's answer to these inputs from this state, every other input at rest (HIGH, as a TTL input floats). */
function answer(type: string, inputs: Record<string, SignalValue>, state: Record<string, unknown>) {
  const definition = ALL[type]!;
  const layout = definition.getLayout(new Map());
  const input = new Map<string, SignalValue>();
  for (const [name, pin] of Object.entries(layout.pins)) if (pin.direction !== "output") input.set(name, true);
  for (const [name, value] of Object.entries(inputs)) input.set(name, value);
  const context = { input, output: new Map(), state: new Map(Object.entries({ ...definition.getInitialState?.(), ...state })), config: new Map(), pinConfig: new Map() } as unknown as DeviceContext;
  const results = definition.compute(context) ?? [];
  return { output: Object.assign({}, ...results.map((result) => result.output)), state: Object.assign({}, ...results.map((result) => result.state)) };
}

describe("an Invalid control is taken for released", () => {
  it.each([
    // A flip-flop that is set: an Invalid clear leaves it set.
    ["74LS71", "CLR", { q: true, prevClk: true }, { Q: true, QN: false }],
    // One that is reset: an Invalid preset leaves it reset.
    ["74LS72", "PRE", { q: false, prevClk: true }, { Q: false, QN: true }],
  ] as const)("%s: %s", (type, control, state, outputs) => {
    const released = answer(type, { [control]: true }, state);
    const invalid = answer(type, { [control]: undefined }, state);

    expect(released.output).toEqual(outputs);
    expect(invalid).toEqual(released);
    // And the control does what it is for when it is asserted.
    expect(answer(type, { [control]: false }, state).output).not.toEqual(outputs);
  });

  it.each([
    ["74LS122", "CLR", { pulseCount: 3, prevGate: false }, "Q"],
    ["74LS123", "1CLR", { pulse1: 3, pulse2: 3, pulseCount1: 3, pulseCount2: 3 }, "1Q"],
    ["74LS123", "2CLR", { pulse1: 3, pulse2: 3, pulseCount1: 3, pulseCount2: 3 }, "2Q"],
    ["74LS221", "1CLR", { pulse1: 3, locked1: true, pulse2: 3, locked2: true }, "1Q"],
    ["74LS221", "2CLR", { pulse1: 3, locked1: true, pulse2: 3, locked2: true }, "2Q"],
  ] as const)("%s: a pulse under way is not cut short by an Invalid %s", (type, control, state, q) => {
    // The trigger inputs are held where they open no gate: every A high.
    const held = Object.fromEntries(Object.keys(ALL[type]!.getLayout(new Map()).pins).filter((name) => /A\d?$/.test(name)).map((name) => [name, true]));
    const invalid = answer(type, { ...held, [control]: undefined }, state);
    const asserted = answer(type, { ...held, [control]: false }, state);

    expect(asserted.output[q]).toBe(false);
    expect(invalid.output[q]).not.toBe(false);
    expect(invalid.state).not.toMatchObject(asserted.state);
  });

  it.each(["74LS373", "74LS374"])("%s: the outputs are let go when the output enable is Invalid", (type) => {
    const definition = ALL[type]!;
    const outputs = Object.entries(definition.getLayout(new Map()).pins).filter(([, pin]) => pin.direction === "output").map(([name]) => name);
    const state = { latch: 0xa5, q: 0xa5, register: 0xa5 };

    const invalid = answer(type, { OE: undefined }, state);
    const enabled = answer(type, { OE: false }, state);

    expect(outputs.map((name) => invalid.output[name])).toEqual(outputs.map(() => null));
    // Enabled, it drives levels.
    expect(outputs.every((name) => typeof enabled.output[name] === "boolean")).toBe(true);
  });
});
