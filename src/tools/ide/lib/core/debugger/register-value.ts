/**
 * Register lookup shared by the watch and breakpoint-condition evaluators.
 *
 * Every CPU core's getState() exposes 8-bit halves (b, c, h, l, a_, f_ …) and stores the
 * genuinely 16-bit registers (pc, sp, ix, iy) whole; none of them exposes the pairs. Width
 * is a property of the register, not of the value in it, so it is decided here too.
 */

export interface RegisterValue {
  value: number;
  width: 8 | 16;
}

/** Pairs composed from two 8-bit halves. Shadow pairs use the `_` suffix the Z80 state emits. */
const PAIRS: Record<string, [string, string]> = {
  af: ["a", "f"],
  bc: ["b", "c"],
  de: ["d", "e"],
  hl: ["h", "l"],
  "af'": ["a_", "f_"],
  "bc'": ["b_", "c_"],
  "de'": ["d_", "e_"],
  "hl'": ["h_", "l_"],
};

/** Registers stored whole that are 16 bits wide on every core that has them (sp aside). */
const WORD_REGISTERS = new Set(["pc", "sp", "ix", "iy"]);

/** The 6502 family keeps an 8-bit stack pointer (the low byte of the $01xx page). */
export function hasByteStackPointer(cpuType: string | undefined): boolean {
  return cpuType !== undefined && /^m65(02|10)/.test(cpuType);
}

/**
 * Names a register goes by in a 6800 listing that its state does not use:
 * X for the index register, CC for the condition codes. Taken only where the
 * state has no register of the name itself, so the 6502's X stays its own.
 */
const OTHER_NAMES: Record<string, string> = { x: "ix", cc: "ccr" };

/**
 * A flag by its letter, on a processor whose state names its flags one by
 * one: the 6502's N, V, D, I, Z and C, which are otherwise bits of P. Null
 * where the state names none, or none by that letter. A register of the same
 * name comes first, which is the caller's to see to: on a Z80, C is a register.
 */
export function getFlagValue(name: string, state: Record<string, unknown>): boolean | null {
  const flags = state.flags;
  if (typeof flags !== "object" || flags === null) return null;
  const value = (flags as Record<string, unknown>)[name.toUpperCase()];
  return typeof value === "boolean" ? value : null;
}

/**
 * Resolve a register name (case-insensitive; shadow registers as `A'`, `HL'`) against a
 * CPU state snapshot. `cpuType` is the component type (e.g. "z80-cpu"): it decides the
 * width of `sp`, and whether `S` is a name for it.
 */
export function getRegisterValue(
  name: string,
  state: Record<string, unknown>,
  cpuType?: string,
): RegisterValue | null {
  const lower = name.toLowerCase();

  const pair = PAIRS[lower];
  if (pair) {
    const hi = state[pair[0]];
    const lo = state[pair[1]];
    if (typeof hi === "number" && typeof lo === "number") {
      return { value: ((hi << 8) | lo) & 0xffff, width: 16 };
    }
  }

  // A 6502 listing calls the stack pointer S; the state calls it sp. Only there: no other processor has an S.
  const named = lower === "s" && hasByteStackPointer(cpuType) ? "sp" : lower.replace("'", "_");
  const key = typeof state[named] !== "number" && OTHER_NAMES[named] !== undefined ? OTHER_NAMES[named] : named;
  const direct = state[key];
  if (typeof direct !== "number") return null;
  const word = key === "sp" ? !hasByteStackPointer(cpuType) : WORD_REGISTERS.has(key);
  return { value: direct, width: word ? 16 : 8 };
}
