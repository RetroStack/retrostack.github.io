/**
 * What the IDE's debugger panels work out from the machine's state: the
 * profile, call stack, filtered execution log and its CSV, bus writes,
 * interrupt events, and the memory value inspector.
 *
 * The panels and the agent tools both read the machine through these.
 *
 * @module tools/ide/lib/debugger-views
 */

import type { ExecutionLogEntry } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { hexByte, hexWord } from "@/tools/ide/lib/hex";

export interface ProfileEntry {
  address: number;
  cycles: number;
  count: number;
  mnemonic: string;
  operands: string;
}

/**
 * Cycles spent at each address in the execution log, the busiest first. An
 * instruction's cycles are the delta to the entry before; the first entry
 * counts as 4.
 */
export function profileLog(log: readonly ExecutionLogEntry[], topN: number): { entries: ProfileEntry[]; totalCycles: number } {
  const map = new Map<number, ProfileEntry>();
  let totalCycles = 0;
  for (let i = 0; i < log.length; i++) {
    const entry = log[i]!;
    const prevCycle = i > 0 ? log[i - 1]!.cycle : entry.cycle;
    const delta = entry.cycle - prevCycle;
    const cycles = delta > 0 ? delta : 4;
    const existing = map.get(entry.address);
    if (existing) {
      existing.cycles += cycles;
      existing.count++;
    } else {
      map.set(entry.address, { address: entry.address, cycles, count: 1, mnemonic: entry.mnemonic, operands: entry.operands });
    }
    totalCycles += cycles;
  }
  return { entries: [...map.values()].sort((a, b) => b.cycles - a.cycles).slice(0, topN), totalCycles };
}

/** The label at an address, or the nearest one below it as `label+offset`, or the address in hex. Of two labels at one address, the later wins. */
export function nearestSymbol(address: number, symbols: ReadonlyMap<string, number> | undefined): string {
  const addressToLabel = new Map<number, string>();
  for (const [label, labelAddress] of symbols ?? []) addressToLabel.set(labelAddress, label);
  const exact = addressToLabel.get(address);
  if (exact) return exact;
  let bestLabel = "";
  let bestDist = Infinity;
  for (const [labelAddress, label] of addressToLabel) {
    const dist = address - labelAddress;
    if (dist >= 0 && dist < bestDist) {
      bestDist = dist;
      bestLabel = `${label}+${dist}`;
    }
  }
  return bestLabel || hexWord(address);
}

/**
 * The call stack as the Call Stack panel reconstructs it: the PC, then each
 * word on the stack read as a return address, stopping at the first gap.
 */
export function callStackFrames(
  pc: number | null,
  stack: readonly { address: number; value: number }[],
  endianness: "little" | "big",
  symbols: ReadonlyMap<string, number> | undefined,
): { address: number; label: string }[] {
  const frames: { address: number; label: string }[] = [];
  if (pc !== null) frames.push({ address: pc, label: nearestSymbol(pc, symbols) });
  for (let i = 0; i + 1 < stack.length; i += 2) {
    const lo = stack[i];
    const hi = stack[i + 1];
    if (!lo || !hi) break;
    const returnAddress = wordFrom(lo.value, hi.value, endianness);
    if (returnAddress === 0) continue;
    frames.push({ address: returnAddress, label: nearestSymbol(returnAddress, symbols) });
  }
  return frames;
}

/** Log entries whose address, mnemonic, operands or changed registers contain the filter. */
export function filterLog(log: readonly ExecutionLogEntry[], filter: string): readonly ExecutionLogEntry[] {
  if (!filter) return log;
  const q = filter.toLowerCase();
  return log.filter(
    (e) =>
      hexWord(e.address).toLowerCase().includes(q) ||
      e.mnemonic.toLowerCase().includes(q) ||
      e.operands.toLowerCase().includes(q) ||
      e.changes.some((c) => c.reg.toLowerCase().includes(q)),
  );
}

/** The execution log as the Export CSV button writes it. */
export function logCsv(entries: readonly ExecutionLogEntry[]): string {
  const header = "Entry,Address,Bytes,Mnemonic,Operands,Cycle,Changes\n";
  const rows = entries.map((e, i) => {
    const bytes = e.bytes.map((b) => hexByte(b)).join(" ");
    const changes = e.changes.map((c) => `${c.reg}:${hexWord(c.from)}->${hexWord(c.to)}`).join("; ");
    return `${i + 1},${hexWord(e.address)},${bytes},${e.mnemonic},"${e.operands}",${e.cycle},"${changes}"`;
  });
  return header + rows.join("\n");
}

/** A byte the program read from memory, or one it wrote there, with what the address held before. */
export type BusTransaction =
  | { cycle: number; type: "R"; address: number; value: number; pc: number }
  | { cycle: number; type: "W"; address: number; from: number; value: number; pc: number };

/**
 * The memory reads and writes in the execution log, as the Bus Tracer lists
 * them: the last `limit`. The log keeps an instruction's reads and its
 * writes apart, so its reads are listed first.
 */
export function busTransactions(log: readonly ExecutionLogEntry[], limit = 200): BusTransaction[] {
  const transactions: BusTransaction[] = [];
  for (const entry of log) {
    for (const read of entry.memReads ?? []) {
      transactions.push({ cycle: entry.cycle, type: "R", address: read.address, value: read.value, pc: entry.address });
    }
    for (const write of entry.memWrites ?? []) {
      transactions.push({ cycle: entry.cycle, type: "W", address: write.address, from: write.from, value: write.value, pc: entry.address });
    }
  }
  return transactions.slice(-limit);
}

/** Mnemonics the Interrupt Timeline counts as interrupt events, across the six CPUs. */
export const INTERRUPT_MNEMONICS = new Set(["RST", "RETI", "RETN", "RTI", "INT", "NMI", "EI", "DI", "IM", "SIM", "RIM", "CLI", "SEI", "WAI", "SWI"]);

/** The interrupt-related instructions in the execution log: the last `limit`. */
export function interruptEvents(log: readonly ExecutionLogEntry[], limit = 100): ExecutionLogEntry[] {
  return log.filter((e) => INTERRUPT_MNEMONICS.has(e.mnemonic.toUpperCase())).slice(-limit);
}

const ZERO = BigInt(0);
const ONE = BigInt(1);
const EIGHT = BigInt(8);
const FF = BigInt(0xff);

/** A 16-bit word of two bytes as they stand in memory, the one at the lower address first. */
export function wordFrom(first: number, second: number, endianness: "little" | "big"): number {
  return endianness === "little" ? first | (second << 8) : (first << 8) | second;
}

/** Read N bytes as an unsigned integer; a bigint above 4 bytes. */
export function readUint(data: Uint8Array, offset: number, byteCount: number, littleEndian: boolean): number | bigint {
  if (offset < 0 || offset + byteCount > data.length) return 0;
  if (byteCount <= 4) {
    let val = 0;
    if (littleEndian) {
      for (let i = byteCount - 1; i >= 0; i--) val = (val << 8) | data[offset + i]!;
    } else {
      for (let i = 0; i < byteCount; i++) val = (val << 8) | data[offset + i]!;
    }
    return val >>> 0;
  }
  let val = ZERO;
  if (littleEndian) {
    for (let i = byteCount - 1; i >= 0; i--) val = (val << EIGHT) | BigInt(data[offset + i]!);
  } else {
    for (let i = 0; i < byteCount; i++) val = (val << EIGHT) | BigInt(data[offset + i]!);
  }
  return val;
}

/** An unsigned value of `byteCount` bytes, read as two's complement. */
export function toSigned(val: number | bigint, byteCount: number): number | bigint {
  if (byteCount <= 4) {
    // Powers, not shifts: `1 << 31` is negative and `1 << 32` is 1, which read every 32-bit value wrong.
    const n = Number(val);
    const bits = byteCount * 8;
    if (n >= 2 ** (bits - 1)) return n - 2 ** bits;
    return n;
  }
  const v = BigInt(val);
  const signBit = BigInt(1) << BigInt(byteCount * 8 - 1);
  if (v >= signBit) return v - (BigInt(1) << BigInt(byteCount * 8));
  return v;
}

/** The widths the Edit Memory dialog edits a value at. */
export type BitWidth = 8 | 16 | 32 | 64;

/** All ones, `bits` wide. */
export function valueMask(bits: BitWidth): bigint {
  return (ONE << BigInt(bits)) - ONE;
}

/** A signed value as the unsigned one that stands for it at `bits` wide: two's complement. */
export function fromSigned(value: bigint, bits: BitWidth): bigint {
  if (value < ZERO) {
    return (ONE << BigInt(bits)) + value;
  }
  return value & valueMask(bits);
}

/** The unsigned value of `bits` wide at the start of `bytes`, in the byte order given. Bytes that are not there read as zero. */
export function readValueFromBytes(bytes: Uint8Array, bits: BitWidth, byteOrder: "little" | "big"): bigint {
  const count = bits / 8;
  let value = ZERO;
  if (byteOrder === "little") {
    for (let i = count - 1; i >= 0; i--) {
      value = (value << EIGHT) | BigInt(bytes[i] ?? 0);
    }
  } else {
    for (let i = 0; i < count; i++) {
      value = (value << EIGHT) | BigInt(bytes[i] ?? 0);
    }
  }
  return value & valueMask(bits);
}

/** A value as the bytes that hold it, in the byte order given: as many as it is wide. */
export function valueToBytes(value: bigint, bits: BitWidth, byteOrder: "little" | "big"): number[] {
  const count = bits / 8;
  const bytes: number[] = [];
  let v = value & valueMask(bits);
  for (let i = 0; i < count; i++) {
    bytes.push(Number(v & FF));
    v >>= EIGHT;
  }
  if (byteOrder === "big") bytes.reverse();
  return bytes;
}

export interface InspectorRow {
  label: string;
  unsigned: string;
  signed: string;
  ascii?: string;
}

/** The Memory panel's value inspector at an offset: 8, 16 and 32 bits, the CPU's byte order first. */
export function inspectorRows(data: Uint8Array, offset: number, endianness: "little" | "big"): InspectorRow[] {
  const widths = [
    { label: "8-bit", bytes: 1 },
    { label: "16-bit", bytes: 2 },
    { label: "32-bit", bytes: 4 },
  ];
  const rows: InspectorRow[] = [];
  for (const { label, bytes } of widths) {
    if (offset + bytes > data.length) continue;
    if (bytes === 1) {
      const u = readUint(data, offset, 1, true);
      const n = Number(u);
      rows.push({ label, unsigned: `${u} (0x${hexByte(n)})`, signed: String(toSigned(u, 1)), ascii: n >= 0x20 && n < 0x7f ? `'${String.fromCharCode(n)}'` : "" });
    } else {
      const le = readUint(data, offset, bytes, true);
      const be = readUint(data, offset, bytes, false);
      const primary = endianness === "little" ? le : be;
      const secondary = endianness === "little" ? be : le;
      let ascii = "";
      for (let i = 0; i < bytes && offset + i < data.length; i++) {
        const b = data[offset + i]!;
        ascii += b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : ".";
      }
      rows.push({ label: `${label} ${endianness === "little" ? "LE" : "BE"}`, unsigned: String(primary), signed: String(toSigned(primary, bytes)), ascii });
      rows.push({ label: `${label} ${endianness === "little" ? "BE" : "LE"}`, unsigned: String(secondary), signed: String(toSigned(secondary, bytes)) });
    }
  }
  return rows;
}
