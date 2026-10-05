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
} from "@/tools/ide/lib/debugger-views";

const entry = (address: number, cycle: number, mnemonic: string, extra: Partial<ExecutionLogEntry> = {}): ExecutionLogEntry => ({
  address,
  cycle,
  bytes: [0x00],
  mnemonic,
  operands: "",
  changes: [],
  memWrites: [],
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
