/**
 * Watch expressions and breakpoint conditions against real CPU state shapes.
 *
 * Every core's getState() exposes 8-bit halves (h, l, b, c …) and never the pairs, so the
 * evaluators must compose BC/DE/HL/AF themselves — and format by register width, not by
 * the magnitude of the value that happens to be in it.
 */
import { evaluateWatch } from "@/tools/ide/lib/core/debugger/watch-eval";
import { evaluateCondition } from "@/tools/ide/lib/core/debugger/condition-eval";

const z80 = {
  a: 0x12, f: 0x44, b: 0x12, c: 0x34, d: 0x00, e: 0x00, h: 0x40, l: 0x00,
  a_: 0xaa, f_: 0x55, b_: 0x01, c_: 0x02, d_: 0x03, e_: 0x04, h_: 0x05, l_: 0x06,
  ix: 0x7000, iy: 0x8000, sp: 0xff00, pc: 0x0042, i: 0x00, r: 0x7f,
  iff1: false, iff2: false, im: 1, halted: false,
};
const memory = new Map<number, number>([[0x4000, 0xab], [0x4001, 0xcd], [0x1234, 0x99]]);
const read = (addr: number) => memory.get(addr) ?? 0;

describe("evaluateWatch: Z80 register pairs", () => {
  const cases: Array<[string, string]> = [
    ["HL", "4000"],
    ["hl", "4000"],
    ["BC", "1234"],
    ["DE", "0000"],
    ["AF", "1244"],
    ["AF'", "AA55"],
    ["HL'", "0506"],
    ["(HL)", "AB"],
    ["w(HL)", "CDAB"],
    ["(BC)", "99"],
    ["w(IX)", "0000"],
    ["PC", "0042"],
    ["pc", "0042"],
    ["SP", "FF00"],
    ["IX", "7000"],
    ["A", "12"],
    ["R", "7F"],
    ["$4000", "AB"],
    ["w$4000", "CDAB"],
    ["$4000-$4001", "AB CD"],
    ["halted", "0"],
    ["QQ", "??"],
  ];
  it.each(cases)("%s → %s", (expr, expected) => {
    expect(evaluateWatch(expr, z80, read, "z80-cpu")).toBe(expected);
  });
});

describe("evaluateWatch: register width is a property of the register, not the value", () => {
  it("formats a 16-bit register as four digits even when it holds a small value", () => {
    expect(evaluateWatch("PC", { ...z80, pc: 0x0042 }, read, "z80-cpu")).toBe("0042");
    expect(evaluateWatch("HL", { ...z80, h: 0, l: 5 }, read, "z80-cpu")).toBe("0005");
    expect(evaluateWatch("SP", { a: 1, sp: 0x00ff, pc: 0x0100 }, read, "i8080-cpu")).toBe("00FF");
  });

  it("treats the 6502 stack pointer as the 8-bit value it is", () => {
    const m6502 = { a: 0x01, x: 0x02, y: 0x03, sp: 0xfd, pc: 0x0042, p: 0x30 };
    expect(evaluateWatch("SP", m6502, read, "m6502-cpu")).toBe("FD");
    expect(evaluateWatch("PC", m6502, read, "m6502-cpu")).toBe("0042");
    expect(evaluateWatch("X", m6502, read, "m6502-cpu")).toBe("02");
    expect(evaluateWatch("SP", m6502, read, "m6510-cpu")).toBe("FD");
  });

  it("handles the 6800's 16-bit IX and SP", () => {
    const m6800 = { a: 0x01, b: 0x02, ix: 0x0042, sp: 0x00ff, pc: 0x0100, ccr: 0xc0 };
    expect(evaluateWatch("IX", m6800, read, "m6800-cpu")).toBe("0042");
    expect(evaluateWatch("SP", m6800, read, "m6800-cpu")).toBe("00FF");
    expect(evaluateWatch("CCR", m6800, read, "m6800-cpu")).toBe("C0");
  });
});

describe("evaluateWatch: each processor's own byte order, stack and register names", () => {
  // $1000: 12 34. $01FD: AB CD, on the 6502's stack page. $00FD: 99, in zero page.
  const bytes = new Map<number, number>([[0x1000, 0x12], [0x1001, 0x34], [0x01fd, 0xab], [0x01fe, 0xcd], [0x00fd, 0x99]]);
  const peek = (addr: number) => bytes.get(addr) ?? 0;
  const m6800 = { a: 0, b: 0, ix: 0x1000, sp: 0xa07f, pc: 0, ccr: 0xd0 };
  const m6502 = { a: 0, x: 0x05, y: 0, sp: 0xfd, pc: 0, p: 0x24 };

  it("reads a word on the 6800 high byte first, as the 6800 stores one", () => {
    // Both came out 3412: the bytes of a little-endian word, on a big-endian processor.
    expect(evaluateWatch("w$1000", m6800, peek, "m6800-cpu")).toBe("1234");
    expect(evaluateWatch("w(IX)", m6800, peek, "m6800-cpu")).toBe("1234");
  });

  it("still reads a word low byte first everywhere else", () => {
    expect(evaluateWatch("w$1000", z80, peek, "z80-cpu")).toBe("3412");
    expect(evaluateWatch("w$1000", m6502, peek, "m6502-cpu")).toBe("3412");
    expect(evaluateWatch("w$1000", z80, peek)).toBe("3412");
  });

  it("knows the 6800's index register as X and its flags as CC, as its listings write them", () => {
    // The state calls them ix and ccr: X and CC were "??".
    expect(evaluateWatch("X", m6800, peek, "m6800-cpu")).toBe("1000");
    expect(evaluateWatch("w(X)", m6800, peek, "m6800-cpu")).toBe("1234");
    expect(evaluateWatch("CC", m6800, peek, "m6800-cpu")).toBe("D0");
    expect(evaluateCondition("X == $1000", m6800)).toEqual({ result: true });
  });

  it("leaves the 6502's X the eight-bit register it is there", () => {
    expect(evaluateWatch("X", m6502, peek, "m6502-cpu")).toBe("05");
  });

  it("looks through the 6502's stack pointer into the stack page, not into zero page", () => {
    // SP is the low byte of an address in $0100-$01FF. (SP) read $00FD.
    expect(evaluateWatch("(SP)", m6502, peek, "m6502-cpu")).toBe("AB");
    expect(evaluateWatch("w(SP)", m6502, peek, "m6502-cpu")).toBe("CDAB");
  });
});

describe("evaluateCondition agrees with evaluateWatch on pairs", () => {
  it("compares composed pairs and direct 16-bit registers", () => {
    expect(evaluateCondition("HL = 0x4000", z80)).toEqual({ result: true });
    expect(evaluateCondition("hl >= 0x4000", z80)).toEqual({ result: true });
    expect(evaluateCondition("BC != 0x1234", z80)).toEqual({ result: false });
    expect(evaluateCondition("IX = 0x7000", z80)).toEqual({ result: true });
    expect(evaluateCondition("A < 0x20", z80)).toEqual({ result: true });
  });

  it("reports an unknown register", () => {
    expect(evaluateCondition("QQ = 1", z80).error).toMatch(/Unknown register/);
  });

  it("takes == for equals, which is what the panel's placeholder, the agent's description and the README write", () => {
    // It read the first = as the operator and "=0x10" as the value, which is no number:
    // the breakpoint never fired and nothing said why.
    expect(evaluateCondition(`A == ${z80.a}`, z80)).toEqual({ result: true });
    expect(evaluateCondition(`A==${z80.a}`, z80)).toEqual({ result: true });
    expect(evaluateCondition(`A == ${z80.a + 1}`, z80)).toEqual({ result: false });
    expect(evaluateCondition("HL == 0x4000", z80)).toEqual({ result: true });
  });

  it("still tells one = from the comparisons that start or end with one", () => {
    expect(evaluateCondition("HL <= 0x4000", z80)).toEqual({ result: true });
    expect(evaluateCondition("HL >= 0x4001", z80)).toEqual({ result: false });
    expect(evaluateCondition("HL != 0x4000", z80)).toEqual({ result: false });
    expect(evaluateCondition("HL === 0x4000", z80).error).toMatch(/Invalid value/);
  });
});

/*
 * A 6502 listing calls the stack pointer S, and the Watch panel lists it as a
 * 6502 register; the CPU's state has it as sp. A watch of S showed ??, and a
 * breakpoint that asked about S never fired, with nothing to say why. Its
 * flags are in P, and could not be asked about at all.
 */
describe("the 6502's S and its flags", () => {
  // $01FD on the stack page: AB.
  const peek = (addr: number) => (addr === 0x01fd ? 0xab : 0);
  const m6502 = { a: 0, x: 0x05, y: 0, sp: 0xfd, pc: 0, p: 0xa5, halted: false, flags: { N: true, V: false, D: false, I: true, Z: false, C: true } };

  it.each(["m6502-cpu", "m6510-cpu"])("shows S as the stack pointer on %s", (cpu) => {
    expect(evaluateWatch("S", m6502, peek, cpu)).toBe("FD");
    expect(evaluateWatch("s", m6502, peek, cpu)).toBe("FD");
  });

  it("looks through S into the stack page, as through SP", () => {
    expect(evaluateWatch("(S)", m6502, peek, "m6502-cpu")).toBe("AB");
  });

  it("takes S in a breakpoint's condition", () => {
    expect(evaluateCondition("S < $80", m6502, "m6502-cpu")).toEqual({ result: false });
    expect(evaluateCondition("S >= $80", m6502, "m6502-cpu")).toEqual({ result: true });
    expect(evaluateCondition("S == $FD", m6502, "m6510-cpu")).toEqual({ result: true });
  });

  it("has no S on a processor that has none", () => {
    expect(evaluateWatch("S", z80, read, "z80-cpu")).toBe("??");
    expect(evaluateCondition("S < $80", z80, "z80-cpu").error).toMatch(/Unknown register: S/);
    // And none where the processor is not said: a condition was evaluated without it.
    expect(evaluateCondition("S < $80", m6502).error).toMatch(/Unknown register: S/);
  });

  it("shows a flag by its letter, as a 1 or a 0", () => {
    expect(["N", "V", "D", "I", "Z", "C"].map((flag) => evaluateWatch(flag, m6502, peek, "m6502-cpu"))).toEqual(["1", "0", "0", "1", "0", "1"]);
    expect(evaluateWatch("c", m6502, peek, "m6502-cpu")).toBe("1");
  });

  it("takes a flag in a breakpoint's condition", () => {
    expect(evaluateCondition("C = 1", m6502, "m6502-cpu")).toEqual({ result: true });
    expect(evaluateCondition("Z == 1", m6502, "m6502-cpu")).toEqual({ result: false });
    expect(evaluateCondition("N != 0", m6502, "m6502-cpu")).toEqual({ result: true });
  });

  it("leaves a register its name where a flag has the same letter", () => {
    // On a Z80, C is a register, and its state names no flags.
    expect(evaluateWatch("C", z80, read, "z80-cpu")).toBe("34");
    expect(evaluateCondition("C = 0x34", z80, "z80-cpu")).toEqual({ result: true });
    expect(evaluateCondition("Z = 1", z80, "z80-cpu").error).toMatch(/Unknown register: Z/);
  });

  it("still says a name is unknown where it is neither", () => {
    expect(evaluateWatch("Q", m6502, peek, "m6502-cpu")).toBe("??");
    expect(evaluateCondition("Q = 1", m6502, "m6502-cpu").error).toMatch(/Unknown register: Q/);
  });
});
