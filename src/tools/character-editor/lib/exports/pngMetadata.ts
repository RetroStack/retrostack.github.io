/**
 * The grid geometry, carried inside the PNG that was drawn with it.
 *
 * ## Why
 *
 * The editor could not re-import its own PNG export, and not because of one
 * mismatched setting — every one of the exporter's defaults contradicted the
 * importer's:
 *
 * | | export writes | import assumes |
 * |---|---|---|
 * | ink | white on black | dark pixels are on |
 * | scale | 4x | 1x |
 * | grid | 1px lines between cells | no gap, no offset |
 *
 * There is no auto-detection: all six controls are manual pickers. Exporting
 * the built-in *TRS-80 CG 10 German* (128 chars, 8x8, 1024 bytes) gave a
 * 529x265 PNG; re-importing it with the defaults reported "Source Image 66 x
 * 33" and "Preview (256 characters)" — against a truth of 16x8 and 128 — saved
 * 2,048 bytes, and of the first 1024 only 15 matched, 97 were exactly inverted
 * and 912 were neither. No error, empty console, navigated to the library as a
 * success.
 *
 * With seven manual corrections the same PNG round-trips 1024/1024 bytes
 * identical. The algorithm was never the problem; the handshake was.
 *
 * ## What
 *
 * The exporter writes what it used into a `tEXt` chunk, and the importer reads
 * it back. A PNG that carries it needs no settings at all; one that does not —
 * a screenshot, someone else's font sheet — still gets the manual pickers, so
 * nothing that worked before stops working.
 *
 * `tEXt` is part of the PNG spec, ignored by every decoder that does not want
 * it, and survives being copied around. `canvas.toBlob` will not write one, so
 * it is spliced in afterwards.
 */

/** Keyword for the chunk. Latin-1, 1-79 characters, as the PNG spec requires. */
const KEYWORD = "RetroStackCharGrid";

/** What the importer needs to reproduce the export's grid exactly. */
export interface PngGridMetadata {
  charWidth: number;
  charHeight: number;
  columns: number;
  /** Pixel magnification: an 8x8 glyph drawn at 4 is 32x32 on the sheet. */
  scale: number;
  /** Grid line thickness in pixels, 0 when no grid was drawn. */
  gridThickness: number;
  /** True when the export drew light ink on a dark background. */
  lightOnDark: boolean;
  /** How many glyphs the sheet holds, so the importer does not over-read. */
  characterCount: number;
  /**
   * True when the sheet has no paper: only the ink is drawn, and the rest is
   * transparent. The importer then reads the ink from the alpha, since laid
   * over any one colour some ink would vanish into it.
   */
  transparent?: boolean;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** CRC-32 as PNG defines it. Table built once, on first use. */
let crcTable: Uint32Array | null = null;

function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function readUint32(bytes: Uint8Array, at: number): number {
  return (
    ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0
  );
}

function writeUint32(into: Uint8Array, at: number, value: number): void {
  into[at] = (value >>> 24) & 0xff;
  into[at + 1] = (value >>> 16) & 0xff;
  into[at + 2] = (value >>> 8) & 0xff;
  into[at + 3] = value & 0xff;
}

function isPng(bytes: Uint8Array): boolean {
  return PNG_SIGNATURE.every((byte, index) => bytes[index] === byte);
}

/**
 * Splice a `tEXt` chunk carrying the geometry into PNG bytes.
 *
 * Inserted immediately after `IHDR`, which is where the spec allows ancillary
 * chunks and where a reader will find it without scanning the image data.
 * Returns the input unchanged if it does not look like a PNG, so a failure here
 * costs the round trip rather than the export.
 */
export function embedGridMetadata(png: Uint8Array, metadata: PngGridMetadata): Uint8Array {
  if (!isPng(png)) return png;

  const text = `${KEYWORD}\0${JSON.stringify(metadata)}`;
  const payload = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) payload[i] = text.charCodeAt(i) & 0xff;

  // length(4) + type(4) + payload + crc(4)
  const chunk = new Uint8Array(12 + payload.length);
  writeUint32(chunk, 0, payload.length);
  chunk.set([0x74, 0x45, 0x58, 0x74], 4); // "tEXt"
  chunk.set(payload, 8);
  writeUint32(chunk, 8 + payload.length, crc32(chunk.subarray(4, 8 + payload.length)));

  // IHDR is always the first chunk: 8 signature + 4 length + 4 type + 13 data + 4 crc.
  const afterIhdr = 8 + 4 + 4 + 13 + 4;

  const out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, afterIhdr), 0);
  out.set(chunk, afterIhdr);
  out.set(png.subarray(afterIhdr), afterIhdr + chunk.length);
  return out;
}

/**
 * Read the geometry back, or null when the PNG does not carry it.
 *
 * Null is the normal case for any image the tool did not produce, so it is a
 * signal to fall back to the manual pickers rather than an error.
 */
export function readGridMetadata(png: Uint8Array): PngGridMetadata | null {
  if (!isPng(png)) return null;

  let at = 8;
  while (at + 8 <= png.length) {
    const length = readUint32(png, at);
    const type = String.fromCharCode(png[at + 4], png[at + 5], png[at + 6], png[at + 7]);
    if (type === "IEND") return null;

    if (type === "tEXt") {
      const data = png.subarray(at + 8, at + 8 + length);
      const separator = data.indexOf(0);
      if (separator > 0) {
        let keyword = "";
        for (let i = 0; i < separator; i++) keyword += String.fromCharCode(data[i]);
        if (keyword === KEYWORD) {
          let json = "";
          for (let i = separator + 1; i < data.length; i++) json += String.fromCharCode(data[i]);
          try {
            const parsed: unknown = JSON.parse(json);
            return isGridMetadata(parsed) ? parsed : null;
          } catch {
            // A chunk we wrote but cannot read is the same as not having one.
            return null;
          }
        }
      }
    }

    at += 12 + length;
  }
  return null;
}

/**
 * Whether a chunk holds a grid this tool could have exported.
 *
 * The chunk is text inside a file, and anybody can write one. The importer
 * sets its pickers from it and slices the sheet accordingly, so a chunk
 * claiming a billion columns asked it for a billion cells. Whole numbers
 * only, each within what an export can produce.
 */
function isGridMetadata(value: unknown): value is PngGridMetadata {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  const whole = (n: unknown, least: number, most: number) => typeof n === "number" && Number.isInteger(n) && n >= least && n <= most;
  return (
    whole(v.charWidth, 1, 256) &&
    whole(v.charHeight, 1, 256) &&
    whole(v.columns, 1, 1024) &&
    whole(v.scale, 1, 64) &&
    whole(v.gridThickness, 0, 64) &&
    typeof v.lightOnDark === "boolean" &&
    whole(v.characterCount, 1, 65_536) &&
    (v.transparent === undefined || typeof v.transparent === "boolean")
  );
}
