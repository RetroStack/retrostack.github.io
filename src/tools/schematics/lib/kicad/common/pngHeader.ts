/**
 * A PNG's size and resolution, read from the start of its base64 text.
 *
 * A schematic carries a picture as base64 PNG. To place it, its width and
 * height in pixels and its resolution are needed, and those are in the
 * chunks before the picture itself. Only those are decoded: a picture is
 * megabytes, and its header a few dozen bytes.
 */

export interface PngHeader {
  /** Pixels. */
  width: number;
  height: number;
  /** Pixels per inch: the file's own, or KiCad's 300 where it gives none. */
  ppi: number;
}

/**
 * The most pixels one picture may declare and be drawn: 4096 by 4096, which
 * is 64 MB once decoded. A picture's bytes are a file's, and a PNG of a few
 * kilobytes can declare thirty thousand pixels a side.
 */
export const MAX_PICTURE_PIXELS = 4096 * 4096;
/** The most pixels a sheet's pictures may declare together. */
export const MAX_SHEET_PICTURE_PIXELS = 2 * MAX_PICTURE_PIXELS;

/**
 * Keeps count of a sheet's pictures against what one picture and one sheet
 * may hold. `take` is whether a picture of this header may be drawn, and
 * counts it when it may.
 */
export function pictureBudget(): { take(header: PngHeader | undefined): boolean } {
  let taken = 0;
  return {
    take(header) {
      if (!header) return false;
      const pixels = header.width * header.height;
      if (pixels > MAX_PICTURE_PIXELS || taken + pixels > MAX_SHEET_PICTURE_PIXELS) return false;
      taken += pixels;
      return true;
    },
  };
}

/** What KiCad takes a picture to be when its file gives no resolution. */
const DEFAULT_PPI = 300;
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
/** Signature, then the first chunk's length and type, its thirteen bytes and its checksum. */
const AFTER_IHDR = 8 + 4 + 4 + 13 + 4;
/** The chunks looked through for a resolution; a file's own come to a handful. */
const MAX_CHUNKS = 64;
const METRES_PER_INCH = 0.0254;

const be32 = (bytes: Uint8Array, at: number) => ((bytes[at]! << 24) | (bytes[at + 1]! << 16) | (bytes[at + 2]! << 8) | bytes[at + 3]!) >>> 0;
const ascii = (bytes: Uint8Array, at: number, length: number) => String.fromCharCode(...bytes.subarray(at, at + length));

/** The header of the PNG in `base64`; undefined when it is not one, is cut short, or has no size. */
export function pngHeader(base64: string): PngHeader | undefined {
  // A file wraps the data in lines.
  const text = /\s/.test(base64) ? base64.replace(/\s+/g, "") : base64;

  /** `length` bytes from `offset`, decoded from the four-character groups that hold them. */
  const bytes = (offset: number, length: number): Uint8Array | undefined => {
    const firstGroup = Math.floor(offset / 3);
    const lastGroup = Math.ceil((offset + length) / 3);
    let decoded: string;
    try {
      decoded = atob(text.slice(firstGroup * 4, lastGroup * 4));
    } catch {
      return undefined;
    }
    const skip = offset - firstGroup * 3;
    if (decoded.length < skip + length) return undefined;
    return Uint8Array.from(decoded.slice(skip, skip + length), (letter) => letter.charCodeAt(0));
  };

  const head = bytes(0, AFTER_IHDR);
  if (!head || SIGNATURE.some((byte, i) => head[i] !== byte) || ascii(head, 12, 4) !== "IHDR") return undefined;
  const width = be32(head, 16);
  const height = be32(head, 20);
  if (width === 0 || height === 0) return undefined;

  // The chunks before the picture: pHYs is among them where the file has a resolution.
  let ppi = DEFAULT_PPI;
  let at = AFTER_IHDR;
  for (let seen = 0; seen < MAX_CHUNKS; seen++) {
    const chunk = bytes(at, 8);
    if (!chunk) break;
    const type = ascii(chunk, 4, 4);
    if (type === "IDAT" || type === "IEND") break;
    if (type === "pHYs") {
      const physical = bytes(at + 8, 9);
      // Pixels per unit across, per unit down, and the unit: 1 is the metre. Without a unit
      // the two numbers are an aspect ratio. KiCad sizes a picture by the one across.
      const perInch = physical && physical[8] === 1 ? Math.round(be32(physical, 0) * METRES_PER_INCH) : 0;
      if (perInch > 1) ppi = perInch;
      break;
    }
    at += 12 + be32(chunk, 0);
  }
  return { width, height, ppi };
}
