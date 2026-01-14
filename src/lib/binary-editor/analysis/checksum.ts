/**
 * Checksum Calculations
 *
 * Implements various checksum algorithms for binary data verification:
 * - CRC32 (pure JS implementation)
 * - MD5 (via Web Crypto API or fallback)
 * - SHA-1, SHA-256 (via Web Crypto API)
 *
 * @module lib/binary-editor/analysis/checksum
 */

// =============================================================================
// CRC32 Implementation
// =============================================================================

/**
 * Pre-computed CRC32 lookup table for fast calculation
 */
const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let crc = i;
    for (let j = 0; j < 8; j++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    table[i] = crc >>> 0;
  }
  return table;
})();

/**
 * Calculate CRC32 checksum
 *
 * @param data - Binary data to checksum
 * @returns CRC32 value as unsigned 32-bit integer
 */
export function calculateCRC32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ data[i]) & 0xff];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Calculate CRC32 and return as hex string
 *
 * @param data - Binary data to checksum
 * @returns CRC32 as 8-character hex string (uppercase)
 */
export function crc32Hex(data: Uint8Array): string {
  return calculateCRC32(data).toString(16).toUpperCase().padStart(8, "0");
}

// =============================================================================
// Web Crypto API Helpers
// =============================================================================

/**
 * Check if Web Crypto API is available
 */
export function isCryptoAvailable(): boolean {
  return typeof crypto !== "undefined" && typeof crypto.subtle !== "undefined";
}

/**
 * Convert ArrayBuffer to hex string
 */
function arrayBufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

// =============================================================================
// SHA Algorithms (Web Crypto API)
// =============================================================================

/**
 * Calculate SHA-1 hash
 *
 * @param data - Binary data to hash
 * @returns SHA-1 as 40-character hex string (uppercase)
 */
export async function sha1Hex(data: Uint8Array): Promise<string> {
  if (!isCryptoAvailable()) {
    throw new Error("Web Crypto API not available");
  }
  // Create a new Uint8Array to ensure ArrayBuffer compatibility
  const input = new Uint8Array(data);
  const buffer = await crypto.subtle.digest("SHA-1", input);
  return arrayBufferToHex(buffer);
}

/**
 * Calculate SHA-256 hash
 *
 * @param data - Binary data to hash
 * @returns SHA-256 as 64-character hex string (uppercase)
 */
export async function sha256Hex(data: Uint8Array): Promise<string> {
  if (!isCryptoAvailable()) {
    throw new Error("Web Crypto API not available");
  }
  // Create a new Uint8Array to ensure ArrayBuffer compatibility
  const input = new Uint8Array(data);
  const buffer = await crypto.subtle.digest("SHA-256", input);
  return arrayBufferToHex(buffer);
}

/**
 * Calculate SHA-384 hash
 *
 * @param data - Binary data to hash
 * @returns SHA-384 as 96-character hex string (uppercase)
 */
export async function sha384Hex(data: Uint8Array): Promise<string> {
  if (!isCryptoAvailable()) {
    throw new Error("Web Crypto API not available");
  }
  // Create a new Uint8Array to ensure ArrayBuffer compatibility
  const input = new Uint8Array(data);
  const buffer = await crypto.subtle.digest("SHA-384", input);
  return arrayBufferToHex(buffer);
}

/**
 * Calculate SHA-512 hash
 *
 * @param data - Binary data to hash
 * @returns SHA-512 as 128-character hex string (uppercase)
 */
export async function sha512Hex(data: Uint8Array): Promise<string> {
  if (!isCryptoAvailable()) {
    throw new Error("Web Crypto API not available");
  }
  // Create a new Uint8Array to ensure ArrayBuffer compatibility
  const input = new Uint8Array(data);
  const buffer = await crypto.subtle.digest("SHA-512", input);
  return arrayBufferToHex(buffer);
}

// =============================================================================
// MD5 Implementation (Pure JS fallback)
// =============================================================================

/**
 * MD5 helper functions
 */
function md5_cmn(q: number, a: number, b: number, x: number, s: number, t: number): number {
  const num = (((a + q) & 0xffffffff) + ((x + t) & 0xffffffff)) & 0xffffffff;
  return (((num << s) | (num >>> (32 - s))) + b) & 0xffffffff;
}

function md5_ff(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
  return md5_cmn((b & c) | (~b & d), a, b, x, s, t);
}

function md5_gg(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
  return md5_cmn((b & d) | (c & ~d), a, b, x, s, t);
}

function md5_hh(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
  return md5_cmn(b ^ c ^ d, a, b, x, s, t);
}

function md5_ii(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
  return md5_cmn(c ^ (b | ~d), a, b, x, s, t);
}

/**
 * Calculate MD5 hash (pure JavaScript implementation)
 *
 * @param data - Binary data to hash
 * @returns MD5 as 32-character hex string (uppercase)
 */
export function md5Hex(data: Uint8Array): string {
  // Prepare message with padding
  const originalLength = data.length;
  const bitLength = originalLength * 8;

  // Calculate padded length (must be multiple of 64 bytes, minus 8 for length)
  let paddedLength = originalLength + 1;
  while (paddedLength % 64 !== 56) {
    paddedLength++;
  }
  paddedLength += 8;

  const padded = new Uint8Array(paddedLength);
  padded.set(data);
  padded[originalLength] = 0x80;

  // Append original length in bits as 64-bit little-endian
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, bitLength >>> 0, true);
  view.setUint32(paddedLength - 4, Math.floor(bitLength / 0x100000000), true);

  // Initialize hash values
  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  // Process 64-byte chunks
  const words = new Uint32Array(16);
  for (let i = 0; i < paddedLength; i += 64) {
    // Copy chunk into 16 32-bit words
    for (let j = 0; j < 16; j++) {
      words[j] = view.getUint32(i + j * 4, true);
    }

    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    // Round 1
    a = md5_ff(a, b, c, d, words[0], 7, 0xd76aa478);
    d = md5_ff(d, a, b, c, words[1], 12, 0xe8c7b756);
    c = md5_ff(c, d, a, b, words[2], 17, 0x242070db);
    b = md5_ff(b, c, d, a, words[3], 22, 0xc1bdceee);
    a = md5_ff(a, b, c, d, words[4], 7, 0xf57c0faf);
    d = md5_ff(d, a, b, c, words[5], 12, 0x4787c62a);
    c = md5_ff(c, d, a, b, words[6], 17, 0xa8304613);
    b = md5_ff(b, c, d, a, words[7], 22, 0xfd469501);
    a = md5_ff(a, b, c, d, words[8], 7, 0x698098d8);
    d = md5_ff(d, a, b, c, words[9], 12, 0x8b44f7af);
    c = md5_ff(c, d, a, b, words[10], 17, 0xffff5bb1);
    b = md5_ff(b, c, d, a, words[11], 22, 0x895cd7be);
    a = md5_ff(a, b, c, d, words[12], 7, 0x6b901122);
    d = md5_ff(d, a, b, c, words[13], 12, 0xfd987193);
    c = md5_ff(c, d, a, b, words[14], 17, 0xa679438e);
    b = md5_ff(b, c, d, a, words[15], 22, 0x49b40821);

    // Round 2
    a = md5_gg(a, b, c, d, words[1], 5, 0xf61e2562);
    d = md5_gg(d, a, b, c, words[6], 9, 0xc040b340);
    c = md5_gg(c, d, a, b, words[11], 14, 0x265e5a51);
    b = md5_gg(b, c, d, a, words[0], 20, 0xe9b6c7aa);
    a = md5_gg(a, b, c, d, words[5], 5, 0xd62f105d);
    d = md5_gg(d, a, b, c, words[10], 9, 0x02441453);
    c = md5_gg(c, d, a, b, words[15], 14, 0xd8a1e681);
    b = md5_gg(b, c, d, a, words[4], 20, 0xe7d3fbc8);
    a = md5_gg(a, b, c, d, words[9], 5, 0x21e1cde6);
    d = md5_gg(d, a, b, c, words[14], 9, 0xc33707d6);
    c = md5_gg(c, d, a, b, words[3], 14, 0xf4d50d87);
    b = md5_gg(b, c, d, a, words[8], 20, 0x455a14ed);
    a = md5_gg(a, b, c, d, words[13], 5, 0xa9e3e905);
    d = md5_gg(d, a, b, c, words[2], 9, 0xfcefa3f8);
    c = md5_gg(c, d, a, b, words[7], 14, 0x676f02d9);
    b = md5_gg(b, c, d, a, words[12], 20, 0x8d2a4c8a);

    // Round 3
    a = md5_hh(a, b, c, d, words[5], 4, 0xfffa3942);
    d = md5_hh(d, a, b, c, words[8], 11, 0x8771f681);
    c = md5_hh(c, d, a, b, words[11], 16, 0x6d9d6122);
    b = md5_hh(b, c, d, a, words[14], 23, 0xfde5380c);
    a = md5_hh(a, b, c, d, words[1], 4, 0xa4beea44);
    d = md5_hh(d, a, b, c, words[4], 11, 0x4bdecfa9);
    c = md5_hh(c, d, a, b, words[7], 16, 0xf6bb4b60);
    b = md5_hh(b, c, d, a, words[10], 23, 0xbebfbc70);
    a = md5_hh(a, b, c, d, words[13], 4, 0x289b7ec6);
    d = md5_hh(d, a, b, c, words[0], 11, 0xeaa127fa);
    c = md5_hh(c, d, a, b, words[3], 16, 0xd4ef3085);
    b = md5_hh(b, c, d, a, words[6], 23, 0x04881d05);
    a = md5_hh(a, b, c, d, words[9], 4, 0xd9d4d039);
    d = md5_hh(d, a, b, c, words[12], 11, 0xe6db99e5);
    c = md5_hh(c, d, a, b, words[15], 16, 0x1fa27cf8);
    b = md5_hh(b, c, d, a, words[2], 23, 0xc4ac5665);

    // Round 4
    a = md5_ii(a, b, c, d, words[0], 6, 0xf4292244);
    d = md5_ii(d, a, b, c, words[7], 10, 0x432aff97);
    c = md5_ii(c, d, a, b, words[14], 15, 0xab9423a7);
    b = md5_ii(b, c, d, a, words[5], 21, 0xfc93a039);
    a = md5_ii(a, b, c, d, words[12], 6, 0x655b59c3);
    d = md5_ii(d, a, b, c, words[3], 10, 0x8f0ccc92);
    c = md5_ii(c, d, a, b, words[10], 15, 0xffeff47d);
    b = md5_ii(b, c, d, a, words[1], 21, 0x85845dd1);
    a = md5_ii(a, b, c, d, words[8], 6, 0x6fa87e4f);
    d = md5_ii(d, a, b, c, words[15], 10, 0xfe2ce6e0);
    c = md5_ii(c, d, a, b, words[6], 15, 0xa3014314);
    b = md5_ii(b, c, d, a, words[13], 21, 0x4e0811a1);
    a = md5_ii(a, b, c, d, words[4], 6, 0xf7537e82);
    d = md5_ii(d, a, b, c, words[11], 10, 0xbd3af235);
    c = md5_ii(c, d, a, b, words[2], 15, 0x2ad7d2bb);
    b = md5_ii(b, c, d, a, words[9], 21, 0xeb86d391);

    a0 = (a0 + a) & 0xffffffff;
    b0 = (b0 + b) & 0xffffffff;
    c0 = (c0 + c) & 0xffffffff;
    d0 = (d0 + d) & 0xffffffff;
  }

  // Convert to hex string (little-endian)
  const toHex = (n: number): string => {
    const bytes = [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
    return bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  return (toHex(a0) + toHex(b0) + toHex(c0) + toHex(d0)).toUpperCase();
}

// =============================================================================
// Combined Checksum Types and Functions
// =============================================================================

/**
 * Supported checksum algorithms
 */
export type ChecksumAlgorithm = "crc32" | "md5" | "sha1" | "sha256" | "sha384" | "sha512";

/**
 * All checksums result
 */
export interface AllChecksums {
  crc32: string;
  md5: string;
  sha1: string;
  sha256: string;
}

/**
 * Calculate a specific checksum
 *
 * @param data - Binary data to checksum
 * @param algorithm - Checksum algorithm to use
 * @returns Checksum as hex string (uppercase)
 */
export async function calculateChecksum(
  data: Uint8Array,
  algorithm: ChecksumAlgorithm
): Promise<string> {
  switch (algorithm) {
    case "crc32":
      return crc32Hex(data);
    case "md5":
      return md5Hex(data);
    case "sha1":
      return sha1Hex(data);
    case "sha256":
      return sha256Hex(data);
    case "sha384":
      return sha384Hex(data);
    case "sha512":
      return sha512Hex(data);
    default:
      throw new Error(`Unknown algorithm: ${algorithm}`);
  }
}

/**
 * Calculate all common checksums at once
 *
 * @param data - Binary data to checksum
 * @returns Object with all checksums
 */
export async function calculateAllChecksums(data: Uint8Array): Promise<AllChecksums> {
  const [crc32, md5, sha1, sha256] = await Promise.all([
    Promise.resolve(crc32Hex(data)),
    Promise.resolve(md5Hex(data)),
    sha1Hex(data),
    sha256Hex(data),
  ]);

  return { crc32, md5, sha1, sha256 };
}

/**
 * Calculate checksum for a region of data
 *
 * @param data - Full binary data
 * @param start - Start offset (inclusive)
 * @param end - End offset (inclusive)
 * @param algorithm - Checksum algorithm
 * @returns Checksum as hex string
 */
export async function calculateRegionChecksum(
  data: Uint8Array,
  start: number,
  end: number,
  algorithm: ChecksumAlgorithm
): Promise<string> {
  const region = data.slice(start, end + 1);
  return calculateChecksum(region, algorithm);
}

/**
 * Verify a checksum matches expected value
 *
 * @param data - Binary data to verify
 * @param expected - Expected checksum value (hex string)
 * @param algorithm - Checksum algorithm
 * @returns True if checksum matches
 */
export async function verifyChecksum(
  data: Uint8Array,
  expected: string,
  algorithm: ChecksumAlgorithm
): Promise<boolean> {
  const calculated = await calculateChecksum(data, algorithm);
  return calculated.toUpperCase() === expected.toUpperCase();
}

/**
 * Get information about a checksum algorithm
 */
export function getAlgorithmInfo(algorithm: ChecksumAlgorithm): {
  name: string;
  bits: number;
  hexLength: number;
} {
  switch (algorithm) {
    case "crc32":
      return { name: "CRC-32", bits: 32, hexLength: 8 };
    case "md5":
      return { name: "MD5", bits: 128, hexLength: 32 };
    case "sha1":
      return { name: "SHA-1", bits: 160, hexLength: 40 };
    case "sha256":
      return { name: "SHA-256", bits: 256, hexLength: 64 };
    case "sha384":
      return { name: "SHA-384", bits: 384, hexLength: 96 };
    case "sha512":
      return { name: "SHA-512", bits: 512, hexLength: 128 };
    default:
      throw new Error(`Unknown algorithm: ${algorithm}`);
  }
}

/**
 * List of all available algorithms
 */
export const CHECKSUM_ALGORITHMS: ChecksumAlgorithm[] = [
  "crc32",
  "md5",
  "sha1",
  "sha256",
  "sha384",
  "sha512",
];

/**
 * Simple sum of all bytes (useful for quick verification)
 */
export function byteSum(data: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    sum = (sum + data[i]) & 0xffffffff;
  }
  return sum;
}

/**
 * XOR of all bytes
 */
export function byteXor(data: Uint8Array): number {
  let xor = 0;
  for (let i = 0; i < data.length; i++) {
    xor ^= data[i];
  }
  return xor;
}
