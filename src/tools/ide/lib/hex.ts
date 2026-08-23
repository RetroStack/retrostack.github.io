/** Format a byte value as a 2-digit uppercase hex string. */
export function hexByte(v: number): string {
  return (v & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

/** Format a word value as a 4-digit uppercase hex string. */
export function hexWord(v: number): string {
  return (v & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

/** hexByte variant that coerces unknown (e.g. register state values) to number. */
export function hexByteU(v: unknown): string {
  return hexByte(Number(v ?? 0));
}

/** hexWord variant that coerces unknown (e.g. register state values) to number. */
export function hexWordU(v: unknown): string {
  return hexWord(Number(v ?? 0));
}
