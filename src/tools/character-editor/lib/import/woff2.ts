/**
 * WOFF2 to the plain font it wraps
 *
 * A WOFF2 file is a TrueType or OpenType font packed for the web: one Brotli
 * stream holding every table, with the glyph outlines (`glyf`, `loca`) and
 * sometimes the metrics (`hmtx`) rewritten into a denser form first. The font
 * parser reads only the plain form, so this module unpacks the file into it:
 * the table directory, the stream, and the two rewritten tables put back.
 *
 * Written to the W3C WOFF File Format 2.0 recommendation. The result is what
 * the parser needs and no more: table checksums are left at zero, glyph
 * coordinates are stored in their long form, and `loca` is always long.
 *
 * Pure: the Brotli decoder is handed in, so this runs in the import worker,
 * on the main thread and under Jest alike.
 *
 * @module tools/character-editor/lib/import/woff2
 */

/**
 * Inflates one Brotli stream that is to come to `size` bytes. It must hold itself to
 * that: a stream can unpack to any amount, and the size is all that bounds it.
 */
export type BrotliDecoder = (compressed: Uint8Array, size: number) => Uint8Array;

const SIGNATURE = 0x774f4632; // "wOF2"
const COLLECTION = 0x74746366; // "ttcf"

/** The tags a directory entry names by number (section 5.2 of the recommendation), four characters each. */
const KNOWN_TAGS =
  "cmapheadhheahmtxmaxpnameOS/2postcvt fpgmglyflocaprepCFF VORGEBDTEBLCgasphdmxkernLTSHPCLTVDMXvheavmtxBASEGDEFGPOSGSUBEBSCJSTFMATHCBDTCBLCCOLRCPALSVG sbixacntavarbdatblocbslncvarfdscfeatfmtxfvargvarhstyjustlcarmortmorxopbdproptrakZapfSilfGlatGlocFeatSill";

/** The largest font this unpacks to: a file can claim any size, and the claim is what gets allocated. */
export const MAX_UNPACKED_FONT_BYTES = 64 * 1024 * 1024;

/** Whether the bytes begin as a WOFF2 file does. */
export function isWoff2(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x77 && bytes[1] === 0x4f && bytes[2] === 0x46 && bytes[3] === 0x32;
}

/** A WOFF2 file that cannot be unpacked, in words for the person who chose it. */
export class Woff2Error extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Woff2Error";
  }
}

/** What is said of a file that is cut short or does not hold what it lists. */
export const WOFF2_DAMAGED = "This WOFF2 font is damaged and could not be read.";

const damaged = (): never => {
  throw new Woff2Error(WOFF2_DAMAGED);
};

/** Reads big-endian values from one stream, refusing to read past its end. */
class Reader {
  private at = 0;
  private readonly view: DataView;

  constructor(private readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get offset(): number {
    return this.at;
  }

  private advance(count: number): number {
    const start = this.at;
    if (count < 0 || start + count > this.bytes.length) damaged();
    this.at = start + count;
    return start;
  }

  u8(): number {
    return this.view.getUint8(this.advance(1));
  }

  u16(): number {
    return this.view.getUint16(this.advance(2));
  }

  i16(): number {
    return this.view.getInt16(this.advance(2));
  }

  u32(): number {
    return this.view.getUint32(this.advance(4));
  }

  take(count: number): Uint8Array {
    const start = this.advance(count);
    return this.bytes.subarray(start, start + count);
  }

  /** Everything read since `start`. */
  since(start: number): Uint8Array {
    return this.bytes.subarray(start, this.at);
  }

  /** A length as the directory stores it: seven bits a byte, at most five bytes. */
  base128(): number {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      const byte = this.u8();
      if (i === 0 && byte === 0x80) damaged();
      if (value > 0x1ffffff) damaged();
      value = value * 128 + (byte & 0x7f);
      if ((byte & 0x80) === 0) return value;
    }
    return damaged();
  }

  /** A count as the glyph streams store it: one byte for most, up to three. */
  short255(): number {
    const code = this.u8();
    if (code === 253) return this.u16();
    if (code === 255) return this.u8() + 253;
    if (code === 254) return this.u8() + 506;
    return code;
  }
}

interface TableEntry {
  tag: string;
  /** Whether the stream holds the table rewritten. */
  transformed: boolean;
  /** Its length in the stream. */
  length: number;
}

function readDirectory(reader: Reader, count: number): TableEntry[] {
  const entries: TableEntry[] = [];
  for (let i = 0; i < count; i++) {
    const flags = reader.u8();
    const known = flags & 0x3f;
    const tag = known === 0x3f ? String.fromCharCode(...reader.take(4)) : KNOWN_TAGS.slice(known * 4, known * 4 + 4);
    const version = flags >> 6;
    // The outline tables are rewritten at version 0 and plain at 3; every other table is plain at 0.
    const transformed = tag === "glyf" || tag === "loca" ? version === 0 : version !== 0;
    const original = reader.base128();
    entries.push({ tag, transformed, length: transformed ? reader.base128() : original });
  }
  return entries;
}

/** Grows as it is written to, since a glyph table's size is known only once it is rebuilt. */
class Writer {
  private bytes: Uint8Array<ArrayBuffer> = new Uint8Array(1024);
  length = 0;

  private room(count: number): void {
    if (this.length + count <= this.bytes.length) return;
    if (this.length + count > MAX_UNPACKED_FONT_BYTES) damaged();
    const grown = new Uint8Array(Math.max(this.bytes.length * 2, this.length + count));
    grown.set(this.bytes.subarray(0, this.length));
    this.bytes = grown;
  }

  u16(value: number): void {
    this.room(2);
    this.bytes[this.length++] = (value >> 8) & 0xff;
    this.bytes[this.length++] = value & 0xff;
  }

  u32(value: number): void {
    this.u16(value >>> 16);
    this.u16(value & 0xffff);
  }

  u8(value: number): void {
    this.room(1);
    this.bytes[this.length++] = value & 0xff;
  }

  put(data: Uint8Array): void {
    this.room(data.length);
    this.bytes.set(data, this.length);
    this.length += data.length;
  }

  /** Zeroes up to the next multiple of four. */
  pad(): void {
    while (this.length % 4 !== 0) this.u8(0);
  }

  /** The bytes written, in a buffer of exactly their length. */
  done(): Uint8Array<ArrayBuffer> {
    return this.bytes.slice(0, this.length);
  }
}

const withSign = (flag: number, magnitude: number) => (flag & 1 ? magnitude : -magnitude);

/** One point's move from the one before it (section 5.2: the triplet encoding). */
function readTriplet(flag: number, glyphs: Reader): [number, number] {
  if (flag < 10) return [0, withSign(flag, ((flag & 14) << 7) + glyphs.u8())];
  if (flag < 20) return [withSign(flag, (((flag - 10) & 14) << 7) + glyphs.u8()), 0];
  if (flag < 84) {
    const b0 = flag - 20;
    const b1 = glyphs.u8();
    return [withSign(flag, 1 + (b0 & 0x30) + (b1 >> 4)), withSign(flag >> 1, 1 + ((b0 & 0x0c) << 2) + (b1 & 0x0f))];
  }
  if (flag < 120) {
    const b0 = flag - 84;
    const dx = withSign(flag, 1 + (Math.floor(b0 / 12) << 8) + glyphs.u8());
    return [dx, withSign(flag >> 1, 1 + (((b0 % 12) >> 2) << 8) + glyphs.u8())];
  }
  if (flag < 124) {
    const b0 = glyphs.u8();
    const b1 = glyphs.u8();
    return [withSign(flag, (b0 << 4) + (b1 >> 4)), withSign(flag >> 1, ((b1 & 0x0f) << 8) + glyphs.u8())];
  }
  const dx = withSign(flag, glyphs.u16());
  return [dx, withSign(flag >> 1, glyphs.u16())];
}

// Composite glyph flags, as the plain glyph table has them.
const ARGS_ARE_WORDS = 0x0001;
const HAS_SCALE = 0x0008;
const MORE_COMPONENTS = 0x0020;
const HAS_XY_SCALE = 0x0040;
const HAS_TWO_BY_TWO = 0x0080;
const HAS_INSTRUCTIONS = 0x0100;

interface Outlines {
  glyf: Uint8Array;
  /** Long offsets, one more than there are glyphs. */
  loca: Uint8Array;
  /** Each glyph's left edge, which a rewritten `hmtx` leaves out. */
  xMins: Int16Array;
}

/** The plain `glyf` and `loca` of a rewritten glyph table (section 5.1). */
function rebuildOutlines(data: Uint8Array): Outlines {
  const header = new Reader(data);
  header.u16(); // reserved
  const options = header.u16();
  const glyphCount = header.u16();
  header.u16(); // the loca format of the original, which is not kept: loca is rebuilt long
  const sizes = Array.from({ length: 7 }, () => header.u32());
  const streams: Reader[] = [];
  let at = header.offset;
  for (const size of sizes) {
    if (at + size > data.length) damaged();
    streams.push(new Reader(data.subarray(at, at + size)));
    at += size;
  }
  const [contours, points, flags, glyphs, composites, boxes, instructions] = streams as [Reader, Reader, Reader, Reader, Reader, Reader, Reader];
  const boxBitmap = boxes.take(((glyphCount + 31) >> 5) << 2);
  const overlapBitmap = options & 1 ? data.subarray(at, at + ((glyphCount + 7) >> 3)) : undefined;
  if (overlapBitmap && overlapBitmap.length < (glyphCount + 7) >> 3) damaged();
  const bit = (bitmap: Uint8Array, index: number) => ((bitmap[index >> 3] ?? 0) & (0x80 >> (index & 7))) !== 0;

  const glyf = new Writer();
  const loca = new Writer();
  const xMins = new Int16Array(glyphCount);

  for (let glyph = 0; glyph < glyphCount; glyph++) {
    loca.u32(glyf.length);
    const contourCount = contours.i16();
    const explicitBox = bit(boxBitmap, glyph);
    if (contourCount === 0) {
      // An empty glyph has no outline and so no box.
      if (explicitBox) damaged();
      continue;
    }

    if (contourCount < 0) {
      // A glyph built of others: its record is stored as it was, with its box always given.
      if (contourCount !== -1 || !explicitBox) damaged();
      const start = composites.offset;
      let hasInstructions = false;
      for (;;) {
        const flag = composites.u16();
        composites.u16(); // the glyph it places
        composites.take((flag & ARGS_ARE_WORDS ? 4 : 2) + (flag & HAS_SCALE ? 2 : flag & HAS_XY_SCALE ? 4 : flag & HAS_TWO_BY_TWO ? 8 : 0));
        if (flag & HAS_INSTRUCTIONS) hasInstructions = true;
        if (!(flag & MORE_COMPONENTS)) break;
      }
      const box = boxes.take(8);
      xMins[glyph] = (box[0]! << 8) | box[1]!;
      glyf.u16(0xffff);
      glyf.put(box);
      glyf.put(composites.since(start));
      if (hasInstructions) {
        const size = glyphs.short255();
        glyf.u16(size);
        glyf.put(instructions.take(size));
      }
      glyf.pad();
      continue;
    }

    const ends: number[] = [];
    let pointCount = 0;
    for (let contour = 0; contour < contourCount; contour++) {
      pointCount += points.short255();
      ends.push(pointCount - 1);
    }
    if (pointCount > 0xffff) damaged();
    const xs = new Int16Array(pointCount);
    const ys = new Int16Array(pointCount);
    const onCurve = new Uint8Array(pointCount);
    let x = 0;
    let y = 0;
    let [minX, minY, maxX, maxY] = [0, 0, 0, 0];
    for (let point = 0; point < pointCount; point++) {
      const flag = flags.u8();
      const [dx, dy] = readTriplet(flag & 0x7f, glyphs);
      x += dx;
      y += dy;
      xs[point] = x;
      ys[point] = y;
      onCurve[point] = flag & 0x80 ? 0 : 1;
      if (point === 0) [minX, minY, maxX, maxY] = [x, y, x, y];
      else {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
    const instructionSize = glyphs.short255();

    glyf.u16(contourCount);
    if (explicitBox) {
      const box = boxes.take(8);
      xMins[glyph] = (box[0]! << 8) | box[1]!;
      glyf.put(box);
    } else {
      xMins[glyph] = minX;
      for (const value of [minX, minY, maxX, maxY]) glyf.u16(value & 0xffff);
    }
    for (const end of ends) glyf.u16(end);
    glyf.u16(instructionSize);
    glyf.put(instructions.take(instructionSize));
    // Flags, then every x, then every y: each coordinate in its long form, as a move from the point before.
    const overlaps = overlapBitmap !== undefined && bit(overlapBitmap, glyph);
    for (let point = 0; point < pointCount; point++) glyf.u8(onCurve[point]! | (overlaps && point === 0 ? 0x40 : 0));
    for (let point = 0; point < pointCount; point++) glyf.u16((xs[point]! - (point > 0 ? xs[point - 1]! : 0)) & 0xffff);
    for (let point = 0; point < pointCount; point++) glyf.u16((ys[point]! - (point > 0 ? ys[point - 1]! : 0)) & 0xffff);
    glyf.pad();
  }
  loca.u32(glyf.length);
  return { glyf: glyf.done(), loca: loca.done(), xMins };
}

/** The plain `hmtx` of a rewritten one, whose left side bearings are the glyphs' left edges (section 5.4). */
function rebuildMetrics(data: Uint8Array, glyphCount: number, metricCount: number, xMins: Int16Array): Uint8Array {
  if (metricCount < 1 || metricCount > glyphCount) damaged();
  const reader = new Reader(data);
  const flags = reader.u8();
  // Rewritten means at least one of the two lists was left out; the reserved bits stay clear.
  if ((flags & 3) === 0 || (flags & 0xfc) !== 0) damaged();
  const advances = Array.from({ length: metricCount }, () => reader.u16());
  const bearing = (given: boolean, glyph: number) => (given ? reader.i16() : xMins[glyph]!);
  const proportional = Array.from({ length: metricCount }, (_, glyph) => bearing((flags & 1) === 0, glyph));
  const monospaced = Array.from({ length: glyphCount - metricCount }, (_, i) => bearing((flags & 2) === 0, metricCount + i));
  const out = new Writer();
  for (let glyph = 0; glyph < metricCount; glyph++) {
    out.u16(advances[glyph]!);
    out.u16(proportional[glyph]! & 0xffff);
  }
  for (const value of monospaced) out.u16(value & 0xffff);
  return out.done();
}

/**
 * The TrueType or OpenType font a WOFF2 file wraps.
 *
 * @throws Woff2Error for a font collection, and for a file that is cut short or does not hold what it says
 */
export function woff2ToSfnt(file: Uint8Array, decodeBrotli: BrotliDecoder): Uint8Array<ArrayBuffer> {
  const reader = new Reader(file);
  if (reader.u32() !== SIGNATURE) damaged();
  const flavor = reader.u32();
  if (flavor === COLLECTION) throw new Woff2Error("This WOFF2 file is a font collection, which is not supported. Choose a file that holds one font.");
  reader.u32(); // the file's length
  const tableCount = reader.u16();
  reader.u16(); // reserved
  const unpackedSize = reader.u32();
  const compressedSize = reader.u32();
  reader.take(24); // version, and where the metadata and private blocks lie
  if (tableCount === 0) damaged();
  if (unpackedSize > MAX_UNPACKED_FONT_BYTES) throw new Woff2Error("This WOFF2 font is too large to read.");
  const entries = readDirectory(reader, tableCount);
  const streamSize = entries.reduce((sum, entry) => sum + entry.length, 0);
  if (streamSize > MAX_UNPACKED_FONT_BYTES) throw new Woff2Error("This WOFF2 font is too large to read.");

  let stream: Uint8Array;
  try {
    stream = decodeBrotli(reader.take(compressedSize), streamSize);
  } catch (error) {
    if (error instanceof Woff2Error) throw error;
    return damaged();
  }
  if (stream.length !== streamSize) damaged();

  const tables = new Map<string, Uint8Array>();
  const rewritten = new Map<string, Uint8Array>();
  let at = 0;
  for (const entry of entries) {
    if (tables.has(entry.tag) || rewritten.has(entry.tag)) damaged();
    (entry.transformed ? rewritten : tables).set(entry.tag, stream.subarray(at, at + entry.length));
    at += entry.length;
  }

  // The two outline tables are rewritten together or not at all, and loca's own entry is then empty.
  const glyf = rewritten.get("glyf");
  if (rewritten.has("loca") !== (glyf !== undefined)) damaged();
  let xMins: Int16Array | undefined;
  if (glyf) {
    const outlines = rebuildOutlines(glyf);
    tables.set("glyf", outlines.glyf);
    tables.set("loca", outlines.loca);
    xMins = outlines.xMins;
    // loca is rebuilt long, so head must say so: indexToLocFormat is its last but one field.
    const head = tables.get("head");
    if (!head || head.length < 54) return damaged();
    const patched = head.slice();
    patched[50] = 0;
    patched[51] = 1;
    tables.set("head", patched);
  }
  const hmtx = rewritten.get("hmtx");
  if (hmtx) {
    const maxp = tables.get("maxp");
    const hhea = tables.get("hhea");
    if (!xMins || !maxp || maxp.length < 6 || !hhea || hhea.length < 36) return damaged();
    tables.set("hmtx", rebuildMetrics(hmtx, (maxp[4]! << 8) | maxp[5]!, (hhea[34]! << 8) | hhea[35]!, xMins));
  }
  // Any other rewritten table is one this recommendation does not define.
  for (const tag of rewritten.keys()) if (tag !== "glyf" && tag !== "loca" && tag !== "hmtx") damaged();

  const tags = [...tables.keys()].sort();
  const out = new Writer();
  const log2 = Math.floor(Math.log2(tags.length));
  out.u32(flavor);
  out.u16(tags.length);
  out.u16(16 << log2);
  out.u16(log2);
  out.u16(tags.length * 16 - (16 << log2));
  let offset = 12 + tags.length * 16;
  for (const tag of tags) {
    const table = tables.get(tag)!;
    for (let i = 0; i < 4; i++) out.u8(tag.charCodeAt(i));
    out.u32(0); // the checksum, which the parser does not read
    out.u32(offset);
    out.u32(table.length);
    offset += (table.length + 3) & ~3;
  }
  for (const tag of tags) {
    out.put(tables.get(tag)!);
    out.pad();
  }
  return out.done();
}
