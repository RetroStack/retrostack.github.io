/**
 * The value helpers every device compute is built on.
 *
 * Four values travel on a pin — HIGH, LOW, High-Z (null) and Invalid
 * (undefined) — and almost every function here exists to keep the last two
 * from being mistaken for the first two. A helper that treats High-Z as LOW
 * turns an undriven bus into a confidently wrong reading in 214 device files.
 */
import {
  applyInversion,
  applyOpenCollector,
  applySignalInversion,
  applySignalOpenCollector,
  arePinWidthsCompatible,
  busLinesAs,
  formatBusValue,
  formatDeviceId,
  formatDeviceIdentifier,
  formatLogicValue,
  formatSignalValue,
  getBusInput,
  getBusSignalColor,
  getDisplayColor,
  getDisplayValueColor,
  getRawInput,
  readPinValue,
  getSignalColor,
  getSignalValueColor,
  getSingleInput,
  isFallingEdge,
  isHighZ,
  isRisingEdge,
  mergeBusValues,
  resolveDrivers,
} from "@/tools/logic/lib/utils";
import { SIGNAL_COLORS } from "@/tools/logic/lib/constants";
import { SINGLE_BIT_KEY } from "@/tools/logic/lib/types";
import type { BusValue, LogicValue, PinConfigOptions, SignalValue } from "@/tools/logic/lib/types";

const inputs = (entries: Record<string, SignalValue>) => new Map(Object.entries(entries));

describe("colours", () => {
  it("gives each of the four states its own colour", () => {
    expect(getSignalColor(true)).toBe(SIGNAL_COLORS.high);
    expect(getSignalColor(false)).toBe(SIGNAL_COLORS.low);
    expect(getSignalColor(null)).toBe(SIGNAL_COLORS.highZ);
    expect(getSignalColor(undefined)).toBe(SIGNAL_COLORS.invalid);
  });

  it("greys everything out in edit mode", () => {
    // In edit mode the simulation is not the point, and colouring pins by a
    // stale value reads as a live circuit that is not running.
    expect(getDisplayColor(true, "edit")).toBe(SIGNAL_COLORS.edit);
    expect(getDisplayColor(true, "run")).toBe(SIGNAL_COLORS.high);
    expect(getDisplayValueColor(true, "edit")).toBe(SIGNAL_COLORS.edit);
    expect(getDisplayValueColor({ 0: true }, "debug")).toBe(SIGNAL_COLORS.high);
  });

  it("colours a bus by what is on it", () => {
    expect(getBusSignalColor({})).toBe(SIGNAL_COLORS.highZ);
    expect(getBusSignalColor({ 0: true, 1: true })).toBe(SIGNAL_COLORS.high);
    expect(getBusSignalColor({ 0: false, 1: false })).toBe(SIGNAL_COLORS.low);
    expect(getBusSignalColor({ 0: null, 1: null })).toBe(SIGNAL_COLORS.highZ);
    expect(getBusSignalColor({ 0: true, 1: undefined })).toBe(SIGNAL_COLORS.invalid);
    // Mixed gets its own colour rather than rounding to one of the two.
    expect(getBusSignalColor({ 0: true, 1: false })).not.toBe(SIGNAL_COLORS.high);
    expect(getBusSignalColor({ 0: true, 1: false })).not.toBe(SIGNAL_COLORS.low);
  });

  it("routes a signal to the right colouring by its shape", () => {
    expect(getSignalValueColor({ 0: true })).toBe(SIGNAL_COLORS.high);
    expect(getSignalValueColor(false)).toBe(SIGNAL_COLORS.low);
  });
});

describe("inversion", () => {
  it("inverts a driven value and passes the undriven ones through", () => {
    expect(applyInversion(true, true)).toBe(false);
    expect(applyInversion(false, true)).toBe(true);
    expect(applyInversion(true, false)).toBe(true);
    // A High-Z line is not driven low by an inverting input.
    expect(applyInversion(null, true)).toBeNull();
    expect(applyInversion(undefined, true)).toBeUndefined();
  });

  it("inverts every line of a bus", () => {
    expect(applySignalInversion({ 0: true, 1: false, 2: null }, true)).toEqual({
      0: false,
      1: true,
      2: null,
    });
    expect(applySignalInversion({ 0: true }, false)).toEqual({ 0: true });
    expect(applySignalInversion(true, true)).toBe(false);
  });

  it("recovers the wire value behind an inverting pin", () => {
    // The input map stores the post-inversion value, so the UI has to invert
    // it back to show what is actually on the wire.
    const pinConfig = new Map<string, PinConfigOptions>([["A", { inverted: true }]]);

    expect(getRawInput(inputs({ A: false }), pinConfig, "A")).toBe(true);
    expect(getRawInput(inputs({ A: true }), new Map(), "A")).toBe(true);
  });

  it("refuses a bus pin, since inversion there is per line", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

    // Invalid, which is how its callers draw it. It also warned, from inside every
    // render of the device, with the pin's name and no device to look for.
    expect(getRawInput(inputs({ A: { 0: true } }), new Map(), "A")).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();

    warn.mockRestore();
  });
});

describe("open collector", () => {
  it("drives LOW and floats instead of driving HIGH", () => {
    expect(applyOpenCollector(false, true)).toBe(false);
    expect(applyOpenCollector(true, true)).toBeNull();
    expect(applyOpenCollector(null, true)).toBeNull();
    expect(applyOpenCollector(undefined, true)).toBeUndefined();
    expect(applyOpenCollector(true, false)).toBe(true);
  });

  it("applies to every line of a bus", () => {
    expect(applySignalOpenCollector({ 0: true, 1: false }, true)).toEqual({ 0: null, 1: false });
    expect(applySignalOpenCollector({ 0: true }, false)).toEqual({ 0: true });
    expect(applySignalOpenCollector(true, true)).toBeNull();
  });
});

describe("edges", () => {
  it("sees a rising and a falling edge only between driven values", () => {
    expect(isRisingEdge(false, true)).toBe(true);
    expect(isFallingEdge(true, false)).toBe(true);
    expect(isRisingEdge(true, true)).toBe(false);
    // Coming out of High-Z is not a clock edge — a floating clock line would
    // otherwise clock every flip-flop in the circuit once.
    expect(isRisingEdge(null, true)).toBe(false);
    expect(isFallingEdge(undefined, false)).toBe(false);
  });
});

describe("formatting", () => {
  it("writes each state as one character", () => {
    expect(formatLogicValue(true)).toBe("1");
    expect(formatLogicValue(false)).toBe("0");
    expect(formatLogicValue(null)).toBe("Z");
    // The panels each wrote this state themselves, as X; this wrote "?", which is what an agent read.
    expect(formatLogicValue(undefined)).toBe("X");
  });

  it("writes an invalid line of a bus as it writes an invalid signal", () => {
    expect(formatBusValue({ d: true, q: undefined })).toBe("d:1 q:X");
    expect(formatSignalValue(undefined)).toBe("X");
  });

  it("writes an indexed bus as hex, with line 0 as the most significant bit", () => {
    // Ascending index order left to right, so {0:1, 1:0, 2:1, 3:0} reads
    // 1010 — not the 0101 a little-endian reading would give.
    expect(formatBusValue({ 0: true, 1: false, 2: true, 3: false })).toBe("0xA");
    expect(formatBusValue({})).toBe("[]");
  });

  it("falls back to listing the lines when hex would lie", () => {
    // A bus with an undriven line has no numeric value; showing one would
    // read as a measurement.
    expect(formatBusValue({ 0: true, 1: null })).toContain("Z");
    expect(formatBusValue({ d: true, q: false })).toBe("d:1 q:0");
  });

  it("routes a signal to the right formatter by its shape", () => {
    expect(formatSignalValue({ 0: true, 1: true })).toBe("0x3");
    expect(formatSignalValue(null)).toBe("Z");
  });

  it("names a device with its reference designator when it has one", () => {
    expect(formatDeviceId("D0")).toBe("D0");
    expect(formatDeviceId("D0", "U1")).toBe("D0 (U1)");
    expect(formatDeviceIdentifier("D0", "U1", "Buffer")).toBe("D0 (U1) Buffer");
    expect(formatDeviceIdentifier("D0", undefined, "Buffer")).toBe("D0 Buffer");
    expect(formatDeviceIdentifier("D0")).toBe("D0");
  });
});

describe("reading inputs", () => {
  it("reads a single-bit pin", () => {
    expect(getSingleInput(inputs({ A: true }), "A")).toBe(true);
    expect(getSingleInput(inputs({}), "A")).toBeUndefined();
  });

  it("throws when a bus arrives on a single-bit pin", () => {
    // Silently taking the first line would compute a plausible wrong answer;
    // the throw is caught per device and surfaces as a fault.
    expect(() => getSingleInput(inputs({ A: { 0: true } }), "A")).toThrow(/single-bit/);
  });

  it("reads a bus pin, wrapping a single bit that arrives on it", () => {
    expect(getBusInput(inputs({ A: { 0: true } }), "A")).toEqual({ 0: true });
    expect(getBusInput(inputs({}), "A")).toEqual({});
    expect(getBusInput(inputs({ A: true }), "A")).toEqual({ [SINGLE_BIT_KEY]: true });
  });

  it("merges buses, later values winning", () => {
    expect(mergeBusValues([{ 0: true, 1: false }, { 1: true }])).toEqual({ 0: true, 1: true });
    expect(mergeBusValues([])).toEqual({});
  });
});

describe("pin widths", () => {
  it.each([
    [undefined, undefined, true],
    [undefined, 1, true],
    [4, 4, true],
    [4, 8, false],
    [["a", "b"], 2, true],
    [["a", "b"], 3, false],
  ])("compares %p with %p as %p", (a, b, compatible) => {
    expect(arePinWidthsCompatible(a as never, b as never)).toBe(compatible);
  });
});

describe("resolving what several drivers put on one net", () => {
  const resolve = (...values: SignalValue[]) => resolveDrivers(values);

  it("leaves a net with no driver floating", () => {
    expect(resolve()).toBeNull();
    expect(resolve(null, null)).toBeNull();
  });

  it("takes the value of the one driver that is driving", () => {
    expect(resolve(null, true, null)).toBe(true);
    expect(resolve(false, null)).toBe(false);
  });

  it("lets drivers that agree drive", () => {
    expect(resolve(true, true)).toBe(true);
  });

  it("makes a net invalid when two drivers disagree", () => {
    // This is the short circuit: two outputs fighting over one wire.
    expect(resolve(true, false)).toBeUndefined();
  });

  it("propagates an invalid driver", () => {
    expect(resolve(undefined, true)).toBeUndefined();
  });

  it("resolves a bus line by line", () => {
    const resolved = resolve(
      { 0: true, 1: null } as BusValue,
      { 0: null, 1: false } as BusValue,
    );

    expect(resolved).toEqual({ 0: true, 1: false });
  });

  it("marks only the lines that conflict", () => {
    const resolved = resolve({ 0: true, 1: true } as BusValue, { 0: false, 1: true } as BusValue) as BusValue;

    expect(resolved[0]).toBeUndefined();
    expect(resolved[1]).toBe(true);
  });

  it("treats a line missing from one bus as that driver not driving it", () => {
    expect(resolve({ 0: true } as BusValue, { 1: false } as BusValue)).toEqual({ 0: true, 1: false });
  });

  // Every bus input comes through here, one driver or several. An Invalid
  // line was read as `?? null`, which made it High-Z before it was looked at.
  it("keeps a line that its one driver carries as Invalid", () => {
    const resolved = resolve({ D0: undefined, D1: true } as BusValue) as BusValue;

    expect("D0" in resolved).toBe(true);
    expect(resolved.D0).toBeUndefined();
    expect(resolved.D1).toBe(true);
  });
});

describe("high-z", () => {
  it.each([
    [null, true],
    [{ 0: null, 1: null } as BusValue, true],
    [{ 0: null, 1: false } as BusValue, false],
    [false, false],
    [undefined, false],
  ])("reports %p as %p", (value, expected) => {
    expect(isHighZ(value as LogicValue)).toBe(expected);
  });
});

/*
 * What a probe reads on a pin. The sniffers, the truth table and the agent's
 * reads each did this themselves, as `output.get(pin) ?? null` for an output
 * and `input.get(pin) ?? null` for an input: Invalid came out as High-Z, and a
 * pin that is both an input and an output matched neither and always read High-Z.
 */
describe("readPinValue", () => {
  const context = (input: Record<string, LogicValue>, output: Record<string, LogicValue>) => ({
    input: new Map(Object.entries(input)),
    output: new Map(Object.entries(output)),
  });

  it("reads what an output drives and what reaches an input", () => {
    const pins = context({ A: true, Y: false }, { Y: true, A: false });

    expect(readPinValue(pins, "output", "Y")).toBe(true);
    expect(readPinValue(pins, "input", "A")).toBe(true);
  });

  it("keeps Invalid as Invalid, on an output and on an input", () => {
    const pins = context({ A: undefined }, { Y: undefined });

    expect(readPinValue(pins, "output", "Y")).toBeUndefined();
    expect(readPinValue(pins, "input", "A")).toBeUndefined();
  });

  it("reads High-Z for a pin that has no value yet", () => {
    const pins = context({}, {});

    expect(readPinValue(pins, "output", "Y")).toBeNull();
    expect(readPinValue(pins, "input", "A")).toBeNull();
    expect(readPinValue(pins, "bidirectional", "P")).toBeNull();
  });

  it("reads what a pin that is both drives, and what reaches it when it drives nothing", () => {
    expect(readPinValue(context({ P: false }, { P: true }), "bidirectional", "P")).toBe(true);
    // An open switch drives High-Z on its pin; the level on the wire is what is there.
    expect(readPinValue(context({ P: false }, { P: null }), "bidirectional", "P")).toBe(false);
    expect(readPinValue(context({ P: true }, {}), "bidirectional", "P")).toBe(true);
    expect(readPinValue(context({ P: true }, { P: undefined }), "bidirectional", "P")).toBeUndefined();
  });

  it("reads High-Z for a pin the device does not have", () => {
    expect(readPinValue(context({ A: true }, { A: true }), undefined, "A")).toBeNull();
  });
});

describe("busLinesAs", () => {
  const value: BusValue = { A: true, B: false, C: null, D: undefined };

  it("leaves a bus as it is for a pin that names the same lines, in any order", () => {
    expect(busLinesAs(value, ["A", "B", "C", "D"], ["A", "B", "C", "D"])).toBe(value);
    expect(busLinesAs(value, ["A", "B", "C", "D"], ["D", "C", "B", "A"])).toBe(value);
  });

  it("takes the lines by position for a pin that names them otherwise, keeping High-Z and Invalid apart", () => {
    expect(busLinesAs(value, ["A", "B", "C", "D"], ["D0", "D1", "D2", "D3"])).toEqual({ D0: true, D1: false, D2: null, D3: undefined });
    expect(busLinesAs(value, ["A", "B", "C", "D"], ["B", "A", "X", "Y"])).toEqual({ B: true, A: false, X: null, Y: undefined });
    // A pin that numbers its lines names them 0, 1, 2, 3.
    expect(busLinesAs(value, ["A", "B", "C", "D"], 4)).toEqual({ 0: true, 1: false, 2: null, 3: undefined });
  });

  it("leaves out a line the value does not carry", () => {
    expect(busLinesAs({ A: true }, ["A", "B"], ["X", "Y"])).toEqual({ X: true });
  });

  it("leaves alone what is not a bus, and a bus between two widths", () => {
    expect(busLinesAs(true, ["A", "B"], ["X", "Y"])).toBe(true);
    expect(busLinesAs(null, undefined, ["X", "Y"])).toBeNull();
    expect(busLinesAs(value, ["A", "B", "C", "D"], ["X", "Y"])).toBe(value);
  });
});
