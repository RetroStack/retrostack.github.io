/**
 * Checksums
 *
 * One CRC-32 and one SHA-256, for a ROM's checksum, a snapshot's, a PNG
 * chunk's, an imported KiCad source's and a file handed to an agent. Each of
 * those had its own copy.
 *
 * Pure: no React, no window, no document. The schematics importer runs this
 * under Node and in a worker.
 *
 * @module core/lib/checksum
 */

/** Built on first use and kept. */
let table: Uint32Array | null = null;

/**
 * CRC-32 as PNG, ZIP and the ROM databases define it (polynomial 0xEDB88320,
 * reflected), as an unsigned 32-bit number.
 */
export function crc32(bytes: Uint8Array): number {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** SHA-256 of the bytes, as 64 lowercase hex digits. */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  // A copy, so that a view is hashed as the view and the digest gets a plain ArrayBuffer.
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
