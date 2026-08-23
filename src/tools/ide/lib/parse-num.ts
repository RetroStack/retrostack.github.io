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
