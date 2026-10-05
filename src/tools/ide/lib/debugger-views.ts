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
    const returnAddress = endianness === "little" ? lo.value | (hi.value << 8) : (lo.value << 8) | hi.value;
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

export interface BusTransaction {
  cycle: number;
  type: "W";
  address: number;
  from: number;
  value: number;
  pc: number;
}

/** The memory writes in the execution log, as the Bus Tracer lists them: the last `limit`. */
export function busTransactions(log: readonly ExecutionLogEntry[], limit = 200): BusTransaction[] {
  const transactions: BusTransaction[] = [];
  for (const entry of log) {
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
  let val = BigInt(0);
  const EIGHT = BigInt(8);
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
