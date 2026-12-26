/**
 * What the debugger panels work out from the machine's state, as the panels
 * and the agent tools both read it.
 */
import type { ExecutionLogEntry } from "@/tools/ide/lib/core/emulator/worker/protocol";
import {
  busTransactions,
  callStackFrames,
  filterLog,
  inspectorRows,
  interruptEvents,
  logCsv,
  nearestSymbol,
  profileLog,
  toSigned,
  fromSigned,
  readValueFromBytes,
  valueMask,
  valueToBytes,
  wordFrom,
  type BitWidth,
} from "@/tools/ide/lib/debugger-views";

const entry = (address: number, cycle: number, mnemonic: string, extra: Partial<ExecutionLogEntry> = {}): ExecutionLogEntry => ({
  address,
  cycle,
  bytes: [0x00],
  mnemonic,
  operands: "",
  changes: [],
  memWrites: [],
  memReads: [],
  ...extra,
});

describe("profileLog", () => {
  it("adds each instruction's cycles, the delta to the one before, to its address, busiest first", () => {
    const log = [entry(0x100, 10, "LD"), entry(0x102, 17, "DJNZ"), entry(0x100, 27, "LD"), entry(0x102, 40, "DJNZ")];
    const { entries, totalCycles } = profileLog(log, 10);
    expect(entries.map(({ address, cycles, count }) => ({ address, cycles, count }))).toEqual([
      { address: 0x102, cycles: 20, count: 2 },
      { address: 0x100, cycles: 14, count: 2 },
    ]);
    expect(totalCycles).toBe(34);
  });

  it("keeps the top N", () => {
    expect(profileLog([entry(1, 0, "A"), entry(2, 5, "B")], 1).entries).toHaveLength(1);
  });
});

describe("call stack", () => {
  const symbols = new Map([
    ["START", 0x100],
    ["PRINT", 0x200],
    ["ALIAS", 0x200],
  ]);

  it("names an address by its label, the later of two, or the nearest one below with an offset", () => {
    expect(nearestSymbol(0x200, symbols)).toBe("ALIAS");
    expect(nearestSymbol(0x105, symbols)).toBe("START+5");
    expect(nearestSymbol(0x050, symbols)).toBe("0050");
  });

  it("reads return addresses off the stack in the CPU's byte order, skipping zero words", () => {
    const stack = [
      { address: 0x7ffe, value: 0x05 },
      { address: 0x7fff, value: 0x01 },
      { address: 0x8000, value: 0x00 },
      { address: 0x8001, value: 0x00 },
      { address: 0x8002, value: 0x02 },
      { address: 0x8003, value: 0x10 },
    ];
    expect(callStackFrames(0x200, stack, "little", symbols)).toEqual([
      { address: 0x200, label: "ALIAS" },
      { address: 0x105, label: "START+5" },
      { address: 0x1002, label: "ALIAS+3586" },
    ]);
    expect(callStackFrames(null, stack.slice(0, 2), "big", undefined)).toEqual([{ address: 0x0501, label: "0501" }]);
  });
});

describe("execution log views", () => {
  const log = [
    entry(0x4000, 4, "LD", { operands: "A,05H", changes: [{ reg: "a", from: 0, to: 5 }] }),
    entry(0x4002, 15, "EI"),
    entry(0x4003, 30, "LD", { operands: "(4100H),A", memWrites: [{ address: 0x4100, from: 0, value: 5 }] }),
  ];

  it("filters by address, mnemonic, operands or changed register", () => {
    expect(filterLog(log, "4002").map((e) => e.address)).toEqual([0x4002]);
    expect(filterLog(log, "4100").map((e) => e.address)).toEqual([0x4003]);
    expect(filterLog(log, "A")).toHaveLength(2);
    expect(filterLog(log, "")).toBe(log);
  });

  it("writes the CSV the Export CSV button saves", () => {
    expect(logCsv(log.slice(0, 1))).toBe('Entry,Address,Bytes,Mnemonic,Operands,Cycle,Changes\n1,4000,00,LD,"A,05H",4,"a:0000->0005"');
  });

  it("lists memory writes and interrupt instructions", () => {
    expect(busTransactions(log)).toEqual([{ cycle: 30, type: "W", address: 0x4100, from: 0, value: 5, pc: 0x4003 }]);
    expect(interruptEvents(log).map((e) => e.mnemonic)).toEqual(["EI"]);
  });

  // The Bus Tracer listed writes alone: nothing recorded a read.
  it("lists what each instruction read as well, before what it wrote", () => {
    const moved = [
      entry(0x4000, 4, "LD", { operands: "A,(4100H)", memReads: [{ address: 0x4100, value: 7 }] }),
      // INC (HL): the byte is read, then written back.
      entry(0x4003, 17, "INC", { operands: "(HL)", memReads: [{ address: 0x4200, value: 1 }], memWrites: [{ address: 0x4200, from: 1, value: 2 }] }),
    ];

    expect(busTransactions(moved)).toEqual([
      { cycle: 4, type: "R", address: 0x4100, value: 7, pc: 0x4000 },
      { cycle: 17, type: "R", address: 0x4200, value: 1, pc: 0x4003 },
      { cycle: 17, type: "W", address: 0x4200, from: 1, value: 2, pc: 0x4003 },
    ]);
    expect(busTransactions(moved, 1)).toEqual([{ cycle: 17, type: "W", address: 0x4200, from: 1, value: 2, pc: 0x4003 }]);
  });

  // The Interrupt Timeline counts INT and NMI, which no instruction is called: the machine never logged one.
  it("counts an interrupt the machine took among the interrupt events", () => {
    const taken = [entry(0x4002, 15, "EI"), entry(0x4003, 40, "INT", { operands: "0038" }), entry(0x0038, 53, "PUSH", { operands: "AF" }), entry(0x4003, 90, "NMI", { operands: "0066" })];

    expect(interruptEvents(taken).map((e) => `${e.mnemonic} ${e.operands}`.trim())).toEqual(["EI", "INT 0038", "NMI 0066"]);
  });
});

describe("value inspector", () => {
  it("reads 8, 16 and 32 bits, the CPU's byte order first", () => {
    const rows = inspectorRows(new Uint8Array([0xff, 0x01, 0x00, 0x80]), 0, "little");
    expect(rows).toEqual([
      { label: "8-bit", unsigned: "255 (0xFF)", signed: "-1", ascii: "" },
      { label: "16-bit LE", unsigned: "511", signed: "511", ascii: ".." },
      { label: "16-bit BE", unsigned: "65281", signed: "-255" },
      { label: "32-bit LE", unsigned: "2147484159", signed: "-2147483137", ascii: "...." },
      { label: "32-bit BE", unsigned: "4278255744", signed: "-16711552" },
    ]);
  });

  it("leaves out widths past the data", () => {
    expect(inspectorRows(new Uint8Array([0x41]), 0, "big")).toEqual([{ label: "8-bit", unsigned: "65 (0x41)", signed: "65", ascii: "'A'" }]);
  });

  it("reads a 32-bit value with its top bit set as negative", () => {
    expect(toSigned(0x80000000, 4)).toBe(-2147483648);
    expect(toSigned(0x7fffffff, 4)).toBe(2147483647);
  });

  it("reads wider values as bigints", () => {
    expect(toSigned(BigInt("0xffffffffffffffff"), 8)).toBe(BigInt(-1));
  });
});

/*
 * A value as the Edit Memory dialog holds it: an unsigned bigint of 8 to 64
 * bits, read from and written to memory in the CPU's byte order. These lived
 * in the dialog's component file.
 */
describe("a value of a given width", () => {
  const WIDTHS: BitWidth[] = [8, 16, 32, 64];
  const big = (text: string) => BigInt(text);

  it("masks to its width", () => {
    expect(valueMask(8)).toBe(big("0xFF"));
    expect(valueMask(16)).toBe(big("0xFFFF"));
    expect(valueMask(32)).toBe(big("0xFFFFFFFF"));
    expect(valueMask(64)).toBe(big("0xFFFFFFFFFFFFFFFF"));
  });

  it("is read from memory low byte first on a little-endian CPU, high byte first on a big-endian one", () => {
    const bytes = new Uint8Array([0x12, 0x34, 0x56, 0x78, 0x9a, 0xbc, 0xde, 0xf0]);

    expect(readValueFromBytes(bytes, 8, "little")).toBe(big("0x12"));
    expect(readValueFromBytes(bytes, 16, "little")).toBe(big("0x3412"));
    expect(readValueFromBytes(bytes, 16, "big")).toBe(big("0x1234"));
    expect(readValueFromBytes(bytes, 32, "little")).toBe(big("0x78563412"));
    expect(readValueFromBytes(bytes, 32, "big")).toBe(big("0x12345678"));
    expect(readValueFromBytes(bytes, 64, "little")).toBe(big("0xF0DEBC9A78563412"));
    expect(readValueFromBytes(bytes, 64, "big")).toBe(big("0x123456789ABCDEF0"));
  });

  it("reads the bytes that are not there as zero", () => {
    // The last byte of memory, widened to a word.
    expect(readValueFromBytes(new Uint8Array([0xab]), 16, "little")).toBe(big("0x00AB"));
    expect(readValueFromBytes(new Uint8Array([0xab]), 16, "big")).toBe(big("0xAB00"));
  });

  it("is written back in the same order, as many bytes as it is wide", () => {
    expect(valueToBytes(big("0x1234"), 16, "little")).toEqual([0x34, 0x12]);
    expect(valueToBytes(big("0x1234"), 16, "big")).toEqual([0x12, 0x34]);
    expect(valueToBytes(big("0x12"), 32, "little")).toEqual([0x12, 0, 0, 0]);
    expect(valueToBytes(big("0x12"), 32, "big")).toEqual([0, 0, 0, 0x12]);
  });

  it("drops what does not fit its width when written", () => {
    expect(valueToBytes(big("0x1FF"), 8, "little")).toEqual([0xff]);
    expect(valueToBytes(big("0x12345"), 16, "big")).toEqual([0x23, 0x45]);
  });

  it.each(WIDTHS.flatMap((bits) => [[bits, "little"] as const, [bits, "big"] as const]))("comes back as written at %i bits, %s-endian", (bits, order) => {
    const value = big("0xF1E2D3C4B5A69788") & valueMask(bits);

    expect(readValueFromBytes(Uint8Array.from(valueToBytes(value, bits, order)), bits, order)).toBe(value);
  });

  it("takes a negative number as its two's complement", () => {
    expect(fromSigned(big("-1"), 8)).toBe(big("0xFF"));
    expect(fromSigned(big("-128"), 8)).toBe(big("0x80"));
    expect(fromSigned(big("-2"), 16)).toBe(big("0xFFFE"));
    expect(fromSigned(big("-1"), 64)).toBe(big("0xFFFFFFFFFFFFFFFF"));
  });

  it("takes a number that is not negative as it is, cut to its width", () => {
    expect(fromSigned(big("127"), 8)).toBe(big("127"));
    expect(fromSigned(big("300"), 8)).toBe(big("44"));
  });

  it("reads as signed by the one rule the inspector uses, at every width", () => {
    expect(toSigned(big("0xFF"), 1)).toBe(-1);
    expect(toSigned(big("0x7F"), 1)).toBe(127);
    expect(toSigned(big("0x8000"), 2)).toBe(-32768);
    expect(toSigned(big("0x80000000"), 4)).toBe(-2147483648);
    expect(toSigned(big("0xFFFFFFFFFFFFFFFF"), 8)).toBe(big("-1"));
    // Signed and unsigned agree on the way out and back.
    for (const bits of WIDTHS) {
      const negative = fromSigned(big("-5"), bits);
      expect(String(toSigned(negative, bits / 8))).toBe("-5");
    }
  });
});

describe("wordFrom", () => {
  it("makes a 16-bit word of two bytes in the CPU's order", () => {
    // As they stand in memory: the byte at the lower address first.
    expect(wordFrom(0x34, 0x12, "little")).toBe(0x1234);
    expect(wordFrom(0x34, 0x12, "big")).toBe(0x3412);
    expect(wordFrom(0xff, 0xff, "little")).toBe(0xffff);
  });
});
