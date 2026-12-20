/**
 * Parse a value that may be a number or a hex/decimal string.
 * Supports: 0xFF, FFh, $FF, plain (optionally negative) decimal.
 *
 * Strict: the whole string must be one number, or the result is NaN. This used to fall
 * through to parseInt, which reads the longest valid prefix, so "1F" was 1 — and a machine
 * config or an assembler literal with a typo silently became a different number.
 */
export function parseNum(v: string | number): number {
  if (typeof v === "number") return v;
  const s = v.trim();
  let m: RegExpExecArray | null;
  if ((m = /^0x([0-9a-f]+)$/i.exec(s))) return parseInt(m[1], 16);
  if ((m = /^([0-9a-f]+)h$/i.exec(s))) return parseInt(m[1], 16);
  if ((m = /^\$([0-9a-f]+)$/i.exec(s))) return parseInt(m[1], 16);
  if (/^-?[0-9]+$/.test(s)) return parseInt(s, 10);
  return NaN;
}

/** Like parseNum but returns null instead of NaN on failure. */
export function parseNumOrNull(v: string): number | null {
  const n = parseNum(v);
  return isNaN(n) ? null : n;
}

/**
 * What was typed into one of the debugger's hex fields - an address, a
 * register, a byte: hex, with or without the 0x, $ or trailing h the
 * assembler takes, and the whole of what was typed. Null for anything else,
 * and for a value above `max`.
 *
 * Each field read its text in its own way, all of them with parseInt, which
 * reads as far as it can: "12zz" was 12H, and a byte typed as "1FF" was cut
 * to FFH.
 */
export function parseHexInput(text: string, max: number): number | null {
  const typed = text.trim();
  const digits = /^(?:0x|\$)?([0-9a-f]+)$/i.exec(typed) ?? /^([0-9a-f]+)h$/i.exec(typed);
  if (!digits) return null;
  const value = parseInt(digits[1], 16);
  return value <= max ? value : null;
}

/** What a hex address field says when it cannot read what was typed, as wide as the field. */
export function hexInputHint(max: number): string {
  const top = max.toString(16).toUpperCase();
  return `Enter a hex address ${"0".repeat(top.length)}–${top}`;
}
