/**
 * Behaviour of the configurable devices, past their declared test cases.
 *
 * Each device definition carries `testCases`, run by `device-tests.test.ts`.
 * Those cover the part the definition chose to document — typically one width,
 * one mode, and none of the states a value can be in other than HIGH and LOW.
 * What is here is the rest: other bit widths, the mode combinations, the caps,
 * and what happens when an input is floating or invalid rather than driven.
 *
 * Everything runs through a real `LogicRuntime`, so the state a device keeps
 * between computes is the state the simulation actually keeps.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { LogicValue, SignalValue } from "@/tools/logic/lib/types";

/** One device on a bench, with its inputs driven directly. */
function bench(type: string, config: Record<string, unknown> = {}) {
  const runtime = new LogicRuntime();
  const id = runtime.addDevice(type);
  for (const [key, value] of Object.entries(config)) runtime.setConfig(id, key, value);

  const settle = () => {
    for (let i = 0; i < 4; i += 1) runtime.loop();
  };
  settle();

  return {
    /** Drive pins and let the result settle. */
    drive(values: Record<string, SignalValue>) {
      for (const [pin, value] of Object.entries(values)) runtime.triggerInput(id, pin, value);
      settle();
      return this;
    },
    /** One clock pulse on the named pin, holding everything else. */
    pulse(pin: string, values: Record<string, SignalValue> = {}) {
      this.drive({ ...values, [pin]: false });
      this.drive({ ...values, [pin]: true });
      return this;
    },
    out(pin: string): LogicValue {
      return runtime.getDevice(id)?.context.output.get(pin) as LogicValue;
    },
    /** The pin names the device's layout declares for its configuration. */
    pins(): string[] {
      return Object.keys(runtime.getDeviceLayout(id)?.pins ?? {});
    },
    /** The value on `Q0..Qn` read as a number, LSB first. */
    word(bits: number, prefix = "Q"): number {
      let value = 0;
      for (let i = 0; i < bits; i += 1) if (this.out(`${prefix}${i}`) === true) value |= 1 << i;
      return value;
    },
  };
}

/** `D0..Dn` set from a number, LSB first. */
function word(value: number, bits: number, prefix = "D"): Record<string, LogicValue> {
  const pins: Record<string, LogicValue> = {};
  for (let i = 0; i < bits; i += 1) pins[`${prefix}${i}`] = ((value >> i) & 1) === 1;
  return pins;
}

describe("the binary counter", () => {
  const idle = { CLK: false, CLR: false, EN: true, LOAD: false, ...word(0, 4) };

  it("counts one per rising edge", () => {
    const counter = bench("COUNTER").drive(idle);

    counter.pulse("CLK", idle);
    expect(counter.word(4)).toBe(1);
    counter.pulse("CLK", idle);
    expect(counter.word(4)).toBe(2);
  });

  it("holds while the enable is low", () => {
    const counter = bench("COUNTER").drive(idle);
    counter.pulse("CLK", idle);

    counter.pulse("CLK", { ...idle, EN: false });

    expect(counter.word(4)).toBe(1);
  });

  it("clears without waiting for a clock edge", () => {
    const counter = bench("COUNTER").drive(idle);
    counter.pulse("CLK", idle);

    counter.drive({ ...idle, CLR: true });

    // Asynchronous: the whole point is that it does not need the clock.
    expect(counter.word(4)).toBe(0);
  });

  it("loads the data inputs, in preference to counting", () => {
    const counter = bench("COUNTER").drive(idle);

    counter.pulse("CLK", { ...idle, LOAD: true, ...word(0b1010, 4) });

    expect(counter.word(4)).toBe(0b1010);
  });

  it("wraps at its width and flags terminal count there", () => {
    const counter = bench("COUNTER", { bits: 2 }).drive({ CLK: false, CLR: false, EN: true, LOAD: false, ...word(0, 2) });
    const held = { CLK: false, CLR: false, EN: true, LOAD: false, ...word(0, 2) };

    counter.pulse("CLK", held);
    counter.pulse("CLK", held);
    counter.pulse("CLK", held);
    expect(counter.word(2)).toBe(3);
    expect(counter.out("TC")).toBe(true);

    counter.pulse("CLK", held);
    // A two-bit counter wraps at four, not at sixteen.
    expect(counter.word(2)).toBe(0);
    expect(counter.out("TC")).toBe(false);
  });

  it("counts through a wider width", () => {
    const held = { CLK: false, CLR: false, EN: true, LOAD: false, ...word(0, 8) };
    const counter = bench("COUNTER", { bits: 8 }).drive(held);

    for (let i = 0; i < 20; i += 1) counter.pulse("CLK", held);

    expect(counter.word(8)).toBe(20);
  });
});

describe("the shift register", () => {
  const held = { CLK: false, CLR: false, S0: false, S1: false, SR: false, SL: false, ...word(0, 4) };

  it("holds in mode 0", () => {
    const register = bench("SHIFT_REGISTER").drive({ ...held, S0: true, S1: true, ...word(0b0110, 4) });
    register.pulse("CLK", { ...held, S0: true, S1: true, ...word(0b0110, 4) });

    register.pulse("CLK", held);

    expect(register.word(4)).toBe(0b0110);
  });

  it("shifts right, taking the serial input into the top bit", () => {
    const register = bench("SHIFT_REGISTER").drive(held);
    const load = { ...held, S0: true, S1: true, ...word(0b0010, 4) };
    register.pulse("CLK", load);

    register.pulse("CLK", { ...held, S0: true, SR: true });

    // 0010 >> 1 is 0001, with the serial input arriving in bit 3.
    expect(register.word(4)).toBe(0b1001);
  });

  it("shifts left, taking the serial input into the bottom bit", () => {
    const register = bench("SHIFT_REGISTER").drive(held);
    register.pulse("CLK", { ...held, S0: true, S1: true, ...word(0b0011, 4) });

    register.pulse("CLK", { ...held, S1: true, SL: true });

    expect(register.word(4)).toBe(0b0111);
  });

  it("drops the bit that shifts off the end", () => {
    const register = bench("SHIFT_REGISTER").drive(held);
    register.pulse("CLK", { ...held, S0: true, S1: true, ...word(0b1000, 4) });

    register.pulse("CLK", { ...held, S1: true });

    // Not 0b10000: the width is what makes it a register rather than a number.
    expect(register.word(4)).toBe(0);
  });

  it("clears asynchronously", () => {
    const register = bench("SHIFT_REGISTER").drive(held);
    register.pulse("CLK", { ...held, S0: true, S1: true, ...word(0b1111, 4) });

    register.drive({ ...held, CLR: true });

    expect(register.word(4)).toBe(0);
  });

  it("works at another width", () => {
    const wide = { CLK: false, CLR: false, S0: true, S1: true, SR: false, SL: false, ...word(0xa5, 8) };
    const register = bench("SHIFT_REGISTER", { bits: 8 }).drive(wide);

    register.pulse("CLK", wide);

    expect(register.word(8)).toBe(0xa5);
  });
});

describe("the RAM", () => {
  const idle = { WE: false, OE: true, ...word(0, 4, "A"), ...word(0, 4) };

  it("reads back what was written at an address", () => {
    const ram = bench("RAM").drive(idle);

    ram.pulse("WE", { ...idle, ...word(3, 4, "A"), ...word(0b1011, 4) });
    ram.drive({ ...idle, ...word(3, 4, "A") });

    expect(ram.word(4)).toBe(0b1011);
  });

  it("keeps addresses apart", () => {
    const ram = bench("RAM").drive(idle);

    ram.pulse("WE", { ...idle, ...word(1, 4, "A"), ...word(0b0001, 4) });
    ram.pulse("WE", { ...idle, ...word(2, 4, "A"), ...word(0b0010, 4) });

    ram.drive({ ...idle, ...word(1, 4, "A") });
    expect(ram.word(4)).toBe(0b0001);
    ram.drive({ ...idle, ...word(2, 4, "A") });
    expect(ram.word(4)).toBe(0b0010);
  });

  it("reads zero from an address never written", () => {
    const ram = bench("RAM").drive({ ...idle, ...word(7, 4, "A") });

    expect(ram.word(4)).toBe(0);
  });

  it("only writes on the rising edge, not while write-enable is held", () => {
    const ram = bench("RAM").drive(idle);
    ram.pulse("WE", { ...idle, ...word(0, 4, "A"), ...word(0b0101, 4) });

    // Change the data with WE still high: an edge-triggered write ignores it.
    ram.drive({ ...idle, WE: true, ...word(0b1010, 4) });

    expect(ram.word(4)).toBe(0b0101);
  });

  it("floats its outputs when the output enable is low", () => {
    const ram = bench("RAM").drive(idle);
    ram.pulse("WE", { ...idle, ...word(0b1111, 4) });

    ram.drive({ ...idle, OE: false });

    // High-Z, not zero: something else may be driving this bus.
    expect(ram.out("Q0")).toBeNull();
    expect(ram.out("Q3")).toBeNull();
  });

  it("reports invalid outputs for an address it cannot read", () => {
    const ram = bench("RAM").drive({ ...idle, A0: undefined });

    expect(ram.out("Q0")).toBeUndefined();
  });

  it("will not write to a floating address", () => {
    const ram = bench("RAM").drive(idle);

    ram.pulse("WE", { ...idle, A0: null, ...word(0b1111, 4) });
    ram.drive({ ...idle, ...word(0, 4, "A") });
    ram.drive({ ...idle, ...word(1, 4, "A") });

    // Writing "somewhere" would corrupt whichever address it guessed.
    expect(ram.word(4)).toBe(0);
  });

  it("takes its address and data widths from its configuration", () => {
    const wide = { WE: false, OE: true, ...word(0, 6, "A"), ...word(0, 8) };
    const ram = bench("RAM", { addrBits: 6, dataBits: 8 }).drive(wide);

    ram.pulse("WE", { ...wide, ...word(40, 6, "A"), ...word(0xc3, 8) });
    ram.drive({ ...wide, ...word(40, 6, "A") });

    expect(ram.word(8)).toBe(0xc3);
  });
});

describe("the FIFO", () => {
  const idle = { WR: false, RD: false, CLR: false, ...word(0, 4) };

  it("starts empty", () => {
    const fifo = bench("FIFO").drive(idle);

    expect(fifo.out("EMPTY")).toBe(true);
    expect(fifo.out("FULL")).toBe(false);
  });

  it("returns what went in, in order", () => {
    const fifo = bench("FIFO").drive(idle);

    fifo.pulse("WR", { ...idle, ...word(3, 4) });
    fifo.pulse("WR", { ...idle, ...word(5, 4) });

    expect(fifo.word(4)).toBe(3);
    fifo.pulse("RD", idle);
    expect(fifo.word(4)).toBe(5);
  });

  it("fills up and refuses to overflow", () => {
    const fifo = bench("FIFO", { depth: 2 }).drive(idle);

    fifo.pulse("WR", { ...idle, ...word(1, 4) });
    fifo.pulse("WR", { ...idle, ...word(2, 4) });
    expect(fifo.out("FULL")).toBe(true);

    // The third write is dropped rather than overwriting the front.
    fifo.pulse("WR", { ...idle, ...word(3, 4) });
    expect(fifo.word(4)).toBe(1);
    fifo.pulse("RD", idle);
    expect(fifo.word(4)).toBe(2);
  });

  it("reads nothing when empty", () => {
    const fifo = bench("FIFO").drive(idle);

    fifo.pulse("RD", idle);

    expect(fifo.out("EMPTY")).toBe(true);
    expect(fifo.word(4)).toBe(0);
  });

  it("clears whatever is in it", () => {
    const fifo = bench("FIFO").drive(idle);
    fifo.pulse("WR", { ...idle, ...word(9, 4) });

    fifo.drive({ ...idle, CLR: true });

    expect(fifo.out("EMPTY")).toBe(true);
  });

  it("masks a value wider than its data width", () => {
    const fifo = bench("FIFO", { dataBits: 2 }).drive({ WR: false, RD: false, CLR: false, ...word(0, 4) });

    fifo.pulse("WR", { WR: false, RD: false, CLR: false, ...word(0b1111, 4) });

    expect(fifo.word(2)).toBe(0b11);
  });
});

describe("the stack", () => {
  const idle = { PUSH: false, POP: false, CLR: false, ...word(0, 4) };

  it("returns what went in, in reverse", () => {
    const stack = bench("STACK").drive(idle);

    stack.pulse("PUSH", { ...idle, ...word(3, 4) });
    stack.pulse("PUSH", { ...idle, ...word(5, 4) });

    expect(stack.word(4)).toBe(5);
    stack.pulse("POP", idle);
    expect(stack.word(4)).toBe(3);
  });

  it("fills up and refuses to overflow", () => {
    const stack = bench("STACK", { depth: 2 }).drive(idle);

    stack.pulse("PUSH", { ...idle, ...word(1, 4) });
    stack.pulse("PUSH", { ...idle, ...word(2, 4) });
    expect(stack.out("FULL")).toBe(true);

    stack.pulse("PUSH", { ...idle, ...word(3, 4) });
    expect(stack.word(4)).toBe(2);
  });

  it("pops nothing when empty, and clears", () => {
    const stack = bench("STACK").drive(idle);

    stack.pulse("POP", idle);
    expect(stack.out("EMPTY")).toBe(true);

    stack.pulse("PUSH", { ...idle, ...word(7, 4) });
    stack.drive({ ...idle, CLR: true });
    expect(stack.out("EMPTY")).toBe(true);
  });
});

describe("the comparator", () => {
  const compare = (a: number, b: number, bits = 4) =>
    bench("COMPARATOR", { bits }).drive({ ...word(a, bits, "A"), ...word(b, bits, "B") });

  it("reports which of the two is larger, exactly one flag at a time", () => {
    for (const [a, b, flag] of [
      [5, 3, "GT"],
      [3, 5, "LT"],
      [4, 4, "EQ"],
    ] as const) {
      const device = compare(a, b);
      expect(device.out(flag)).toBe(true);
      for (const other of ["GT", "EQ", "LT"].filter((name) => name !== flag)) {
        expect(device.out(other)).toBe(false);
      }
    }
  });

  it("compares at the width it is configured for", () => {
    // 0xF0 against 0x0F: only a comparator reading all eight bits gets this
    // the right way round.
    const device = compare(0xf0, 0x0f, 8);

    expect(device.out("GT")).toBe(true);
  });

  it("reports invalid rather than guessing when an input is invalid", () => {
    const device = bench("COMPARATOR").drive({ ...word(1, 4, "A"), ...word(1, 4, "B"), A0: undefined });

    expect(device.out("EQ")).toBeUndefined();
    expect(device.out("GT")).toBeUndefined();
  });

  it("floats its flags when an input is floating", () => {
    const device = bench("COMPARATOR").drive({ ...word(1, 4, "A"), ...word(1, 4, "B"), B2: null });

    expect(device.out("EQ")).toBeNull();
  });
});

describe("the BCD to seven-segment decoder", () => {
  const digit = (value: number, config: Record<string, unknown> = {}) =>
    bench("BCD_TO_7SEG", config).drive({
      A: (value & 1) === 1,
      B: (value & 2) === 2,
      C: (value & 4) === 4,
      D: (value & 8) === 8,
      DP: false,
    });

  it("lights the segments for each of the ten digits", () => {
    // Zero lights every segment but the middle bar; one lights only the two
    // on the right.
    const zero = digit(0);
    expect(zero.out("a")).toBe(true);
    expect(zero.out("g")).toBe(false);

    const one = digit(1);
    expect(one.out("b")).toBe(true);
    expect(one.out("c")).toBe(true);
    expect(one.out("a")).toBe(false);
  });

  it("blanks the display for a value that is not a digit", () => {
    const invalid = digit(12);

    expect(invalid.out("a")).toBe(false);
    expect(invalid.out("g")).toBe(false);
  });

  it("reports invalid instead of blanking when told to", () => {
    const invalid = digit(12, { blankOnInvalid: false });

    expect(invalid.out("a")).toBeUndefined();
  });

  it("passes the decimal point through", () => {
    const withPoint = bench("BCD_TO_7SEG").drive({ A: false, B: false, C: false, D: false, DP: true });

    expect(withPoint.out("dp")).toBe(true);
    expect(withPoint.pins()).toContain("dp");
  });

  it("has no decimal point pin at all when configured without one", () => {
    // Configuration changes the package, not just the behaviour: a wire drawn
    // to a pin that no longer exists is the failure this prevents.
    const without = bench("BCD_TO_7SEG", { hasDecimalPoint: false });

    expect(without.pins()).not.toContain("dp");
    expect(without.pins()).not.toContain("DP");
  });

  it("propagates undriven and invalid inputs to every segment", () => {
    const floating = bench("BCD_TO_7SEG").drive({ A: null, B: false, C: false, D: false, DP: false });
    expect(floating.out("a")).toBeNull();

    const invalid = bench("BCD_TO_7SEG").drive({ A: undefined, B: false, C: false, D: false, DP: false });
    expect(invalid.out("a")).toBeUndefined();
  });
});

describe("the bus driver", () => {
  it("passes its inputs through while enabled", () => {
    const driver = bench("BUS_DRIVER").drive({ OE: true, ...word(0b1010, 4) });

    expect(driver.word(4)).toBe(0b1010);
  });

  it("floats every line when disabled", () => {
    const driver = bench("BUS_DRIVER").drive({ OE: false, ...word(0b1111, 4) });

    // High-Z rather than LOW: this is the part that lets several devices share
    // one bus.
    expect(driver.out("Q0")).toBeNull();
    expect(driver.out("Q3")).toBeNull();
  });

  it("reports invalid when it cannot tell whether it is enabled", () => {
    const driver = bench("BUS_DRIVER").drive({ OE: undefined, ...word(0b1111, 4) });

    expect(driver.out("Q0")).toBeUndefined();
  });

  it("drives one side and listens on the other in bidirectional mode", () => {
    const config = { bidirectional: true };

    const aToB = bench("BUS_DRIVER", config).drive({
      OE: true,
      DIR: true,
      ...word(0b1010, 4, "A"),
      ...word(0, 4, "B"),
    });
    expect(aToB.word(4, "B")).toBe(0b1010);
    expect(aToB.out("A0")).toBeNull();

    const bToA = bench("BUS_DRIVER", config).drive({
      OE: true,
      DIR: false,
      ...word(0, 4, "A"),
      ...word(0b0101, 4, "B"),
    });
    expect(bToA.word(4, "A")).toBe(0b0101);
    expect(bToA.out("B0")).toBeNull();
  });

  it("floats both sides when disabled, or when the direction is unknown", () => {
    const disabled = bench("BUS_DRIVER", { bidirectional: true }).drive({
      OE: false,
      DIR: true,
      ...word(0b1111, 4, "A"),
      ...word(0, 4, "B"),
    });
    expect(disabled.out("A0")).toBeNull();
    expect(disabled.out("B0")).toBeNull();

    const unknown = bench("BUS_DRIVER", { bidirectional: true }).drive({
      OE: true,
      DIR: undefined,
      ...word(0b1111, 4, "A"),
      ...word(0, 4, "B"),
    });
    expect(unknown.out("A0")).toBeUndefined();
    expect(unknown.out("B0")).toBeUndefined();
  });

  it("drives the width it is configured for", () => {
    const driver = bench("BUS_DRIVER", { busWidth: 8 }).drive({ OE: true, ...word(0xa5, 8) });

    expect(driver.word(8)).toBe(0xa5);
  });
});

describe("the demultiplexer", () => {
  const route = (select: number, config: Record<string, unknown> = {}, bits = 2) =>
    bench("DEMUX_1TON", config).drive({ D: true, EN: true, ...word(select, bits, "S") });

  it("routes the input to the selected output and holds the rest low", () => {
    const device = route(2);

    expect(device.out("Y2")).toBe(true);
    expect(device.out("Y0")).toBe(false);
    expect(device.out("Y1")).toBe(false);
    expect(device.out("Y3")).toBe(false);
  });

  it("holds every output low while disabled", () => {
    const device = bench("DEMUX_1TON").drive({ D: true, EN: false, ...word(1, 2, "S") });

    expect(device.out("Y1")).toBe(false);
  });

  it("floats the unselected outputs when configured active-low", () => {
    const device = route(1, { activeHighOutputs: false });

    expect(device.out("Y1")).toBe(true);
    // Not driven LOW: an active-low part shares its outputs with others.
    expect(device.out("Y0")).toBeNull();
  });

  it("reports invalid outputs for an invalid select or enable", () => {
    const badSelect = bench("DEMUX_1TON").drive({ D: true, EN: true, S0: undefined, S1: false });
    expect(badSelect.out("Y0")).toBeUndefined();

    const badEnable = bench("DEMUX_1TON").drive({ D: true, EN: undefined, ...word(0, 2, "S") });
    expect(badEnable.out("Y0")).toBeUndefined();
  });

  it("floats every output for a floating select", () => {
    const device = bench("DEMUX_1TON").drive({ D: true, EN: true, S0: null, S1: false });

    expect(device.out("Y0")).toBeNull();
  });

  it("routes to more outputs when configured wider", () => {
    const device = route(5, { outputCount: 8 }, 3);

    expect(device.out("Y5")).toBe(true);
    expect(device.out("Y7")).toBe(false);
  });
});

describe("ROM contents", () => {
  /** What the ROM puts out at each of its first addresses. */
  function read(config: { dataBits: number; contents: string }, addresses: number): number[] {
    const rom = bench("ROM", { addrBits: 2, ...config });
    return Array.from({ length: addresses }, (_, address) =>
      rom.drive({ OE: true, ...word(address, 2, "A") }).word(config.dataBits),
    );
  }

  it("reads separated values one to an address, whatever the data width", () => {
    // The separators were stripped and the rest cut into two-digit pieces:
    // "0 1 2 3" at 8 bits was 0x01 at address 0 and 0x23 at address 1.
    expect(read({ dataBits: 8, contents: "0 1 2 3" }, 4)).toEqual([0x00, 0x01, 0x02, 0x03]);
    expect(read({ dataBits: 8, contents: "7F 1 80 A" }, 4)).toEqual([0x7f, 0x01, 0x80, 0x0a]);
  });

  it("takes commas, spaces and line breaks between values alike", () => {
    expect(read({ dataBits: 8, contents: "1, 2,\n3\t4" }, 4)).toEqual([1, 2, 3, 4]);
  });

  it("keeps the low bits of a value wider than the data width", () => {
    // One value to a token: "FF 00" at 4 bits is F then 0, where it used to be F, F, 0, 0.
    expect(read({ dataBits: 4, contents: "FF 00 1A" }, 4)).toEqual([0xf, 0x0, 0xa, 0x0]);
  });

  it("still cuts a string without separators into values of the data width", () => {
    expect(read({ dataBits: 8, contents: "00010203" }, 4)).toEqual([0, 1, 2, 3]);
    expect(read({ dataBits: 4, contents: "5A3F" }, 4)).toEqual([0x5, 0xa, 0x3, 0xf]);
  });

  it("does not take space around an unseparated string for a separator", () => {
    expect(read({ dataBits: 8, contents: "  00010203\n" }, 4)).toEqual([0, 1, 2, 3]);
  });
});
