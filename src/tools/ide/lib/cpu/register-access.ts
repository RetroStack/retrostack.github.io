/**
 * Named register access shared by every CPU.
 *
 * The debugger and the savestate loader both need to write a register by name, and the
 * worker used to do it by reflection over the emulator object: `if (key in cpu) cpu[key] =
 * value`, with a fallback chain that probed for `setReg16`/`setReg8`. Every CPU keeps its
 * register file in a sub-object (Z80.registers, I8080.regs, M6502.regs, M6800.regs), so
 * `key in cpu` was false for every register name and the whole thing was a no-op for
 * anything but `pc`. Savestates restored the program counter and nothing else.
 *
 * Worse, the fallback fired: `private setReg16` on the Z80 is private only at compile time,
 * so the probe found it and called it with a register NAME against a numeric switch. It
 * matched nothing and returned silently.
 *
 * The fix is a per-CPU table of the register names that exist and how wide each one is.
 * Accessor properties (the Z80's `bc`, the 8080's `psw`) work through it unchanged, since
 * assignment goes through their setters.
 */

import type { RegisterDisplayEntry } from "@/tools/ide/lib/types/cpu-definition";

/** Register widths in bits. 1 means a boolean flag or flip-flop, not a one-bit number. */
export type RegisterWidths = Readonly<Record<string, 1 | 8 | 16>>;

const MASK: Record<8 | 16, number> = { 8: 0xff, 16: 0xffff };

/**
 * The CPU State panel's rows for a flags register: a row a flag, each saying
 * which register it is a bit of, so an edit of the row can write it.
 */
export function flagRows(key: string, value: number, flags: readonly (readonly [name: string, bit: number])[]): RegisterDisplayEntry[] {
  return flags.map(([name, bit]) => ({ name, value: (value >> bit) & 1 ? "1" : "0", width: "byte", key, bit }));
}

/**
 * Write one register by name, masked to its declared width.
 * Returns false if the CPU has no register by that name.
 */
export function setNamedRegister(
  registers: object,
  widths: RegisterWidths,
  name: string,
  value: number,
): boolean {
  const key = name.toLowerCase();
  // Its own names only: every object has a `constructor` and a `__proto__`,
  // and neither is a register.
  if (!Object.hasOwn(widths, key)) return false;
  const width = widths[key];
  (registers as Record<string, unknown>)[key] = width === 1 ? value !== 0 : value & MASK[width];
  return true;
}

/**
 * Restore every register the state object carries a value for.
 *
 * Names absent from `widths` are ignored — a state may legitimately carry fields that are
 * not registers (`halted`, `variant`, a flags summary), and the CPU restores those itself.
 */
export function restoreRegisters(
  registers: object,
  widths: RegisterWidths,
  state: Record<string, unknown>,
): void {
  for (const key of Object.keys(widths)) {
    const value = state[key];
    if (typeof value === "number") {
      setNamedRegister(registers, widths, key, value);
    } else if (typeof value === "boolean" && widths[key] === 1) {
      (registers as Record<string, unknown>)[key] = value;
    }
  }
}

/** Read a boolean out of a state object, leaving the current value alone if absent. */
export function stateFlag(state: Record<string, unknown>, key: string, current: boolean): boolean {
  const value = state[key];
  return typeof value === "boolean" ? value : current;
}

/** Read a number out of a state object, leaving the current value alone if absent. */
export function stateNumber(state: Record<string, unknown>, key: string, current: number): number {
  const value = state[key];
  return typeof value === "number" ? value : current;
}
