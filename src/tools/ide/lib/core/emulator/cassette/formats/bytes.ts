/**
 * Little-endian readers, and the one writer, shared by the cassette container formats.
 *
 * Five files each carried their own copy of readU32, and all five had the same defect:
 *
 *     data[o] | (data[o+1] << 8) | (data[o+2] << 16) | ((data[o+3] << 24) >>> 0)
 *
 * The `>>> 0` unsigns only the top term, and `|` then coerces the whole expression back
 * to a signed 32-bit int — so any value with bit 31 set came back negative. Chunk sizes
 * are read with this, and a negative size makes a scan loop stall or walk backwards.
 */

export function readU16(data: Uint8Array, offset: number): number {
  return (data[offset] | (data[offset + 1] << 8)) >>> 0;
}

export function readU32(data: Uint8Array, offset: number): number {
  // Unsign the whole expression, not just the high byte.
  return (
    (data[offset] |
      (data[offset + 1] << 8) |
      (data[offset + 2] << 16) |
      (data[offset + 3] << 24)) >>>
    0
  );
}

export function readU24(data: Uint8Array, offset: number): number {
  return (data[offset] | (data[offset + 1] << 8) | (data[offset + 2] << 16)) >>> 0;
}

export function writeU16(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = value & 0xff;
  buf[offset + 1] = (value >> 8) & 0xff;
}

/** Does `data` start with the given ASCII tag? */
export function matchTag(data: Uint8Array, offset: number, tag: string): boolean {
  for (let i = 0; i < tag.length; i++) {
    if (data[offset + i] !== tag.charCodeAt(i)) return false;
  }
  return true;
}
