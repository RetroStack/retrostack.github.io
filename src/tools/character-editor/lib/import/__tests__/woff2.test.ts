/** @jest-environment node */
import { readFileSync } from "node:fs";
import path from "node:path";
import { brotliDecompressSync } from "node:zlib";
import opentype from "opentype.js";
import { isWoff2, MAX_UNPACKED_FONT_BYTES, Woff2Error, woff2ToSfnt, type BrotliDecoder } from "@/tools/character-editor/lib/import/woff2";

// Two cases compare every glyph of a font, some thousands of outlines: seconds on a busy machine.
jest.setTimeout(60_000);

const fixture = (name: string) => new Uint8Array(readFileSync(path.join(process.cwd(), "test-fixtures", "character-editor", name)));
const parse = (bytes: Uint8Array) => opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
/** Node's own Brotli, held to the size the file promises as the page's decoder is. */
const brotli: BrotliDecoder = (compressed, size) => {
  const out = new Uint8Array(brotliDecompressSync(compressed));
  if (out.length > size) throw new Error("more than promised");
  return out;
};
/** Every glyph's outline and metrics, to compare two readings of one font. */
const glyphs = (font: opentype.Font) =>
  Array.from({ length: font.numGlyphs }, (_, index) => {
    const glyph = font.glyphs.get(index);
    return { path: glyph.getPath(0, 0, 1000).commands, advance: glyph.advanceWidth, bearing: glyph.leftSideBearing };
  });

describe("telling a WOFF2 file from another font", () => {
  it("goes by the first four bytes, whatever the file is called", () => {
    expect(isWoff2(fixture("OpenDyslexic-Regular.woff2"))).toBe(true);
    expect(isWoff2(fixture("OpenDyslexic-Regular.woff"))).toBe(false);
    expect(isWoff2(fixture("OpenDyslexic-Regular.otf"))).toBe(false);
    expect(isWoff2(new Uint8Array([0x77, 0x4f]))).toBe(false);
  });
});

/*
 * The measure of an unpacked font is the font it was packed from: the same
 * glyphs, outline for outline. Both samples were packed with Google's own
 * encoder from the files beside them.
 */
describe("unpacking a WOFF2 font", () => {
  it("gives back an OpenType font whose tables were only compressed", () => {
    const unpacked = woff2ToSfnt(fixture("OpenDyslexic-Regular.woff2"), brotli);

    expect(String.fromCharCode(...unpacked.subarray(0, 4))).toBe("OTTO");
    const [mine, original] = [parse(unpacked), parse(fixture("OpenDyslexic-Regular.otf"))];
    expect(mine.numGlyphs).toBe(1927);
    expect(glyphs(mine)).toEqual(glyphs(original));
    expect(mine.names.fontFamily).toEqual(original.names.fontFamily);
  });

  it("puts a TrueType font's rewritten outlines back, every one of 930", () => {
    const unpacked = woff2ToSfnt(fixture("OpenDyslexic3-Regular.woff2"), brotli);

    expect([...unpacked.subarray(0, 4)]).toEqual([0, 1, 0, 0]);
    const [mine, original] = [parse(unpacked), parse(fixture("OpenDyslexic3-Regular.ttf"))];
    expect(mine.numGlyphs).toBe(930);
    expect(glyphs(mine)).toEqual(glyphs(original));
    expect(mine.unitsPerEm).toBe(original.unitsPerEm);
    expect(mine.ascender).toBe(original.ascender);
  });
});

/*
 * What the two samples do not hold is built here by hand, to the letter of the
 * recommendation: a glyph made of another, and metrics stored without their
 * left side bearings. The "compression" is none, so the bytes can be read.
 */
describe("the parts of the format the samples lack", () => {
  const u16 = (value: number) => [(value >> 8) & 0xff, value & 0xff];
  const u32 = (value: number) => [...u16(value >>> 16), ...u16(value & 0xffff)];
  const KNOWN = { head: 1, hhea: 2, hmtx: 3, maxp: 4, glyf: 10, loca: 11 };

  /** A WOFF2 file of these tables, stored as they are: `version` is a table's transform version. */
  const pack = (tables: { tag: keyof typeof KNOWN; data: number[]; version: number; original?: number }[]) => {
    const directory = tables.flatMap(({ tag, data, version, original }) => {
      const rewritten = tag === "glyf" || tag === "loca" ? version === 0 : version !== 0;
      return [(version << 6) | KNOWN[tag], ...(rewritten ? [original ?? data.length, data.length] : [data.length])];
    });
    const stream = tables.flatMap((table) => table.data);
    return new Uint8Array([
      ...[0x77, 0x4f, 0x46, 0x32],
      ...u32(0x00010000),
      ...u32(48 + directory.length + stream.length),
      ...u16(tables.length),
      ...u16(0),
      ...u32(0),
      ...u32(stream.length),
      ...new Array<number>(24).fill(0),
      ...directory,
      ...stream,
    ]);
  };
  const stored: BrotliDecoder = (bytes) => bytes;
  const table = (sfnt: Uint8Array, tag: string) => {
    const count = (sfnt[4]! << 8) | sfnt[5]!;
    for (let i = 0; i < count; i++) {
      const at = 12 + i * 16;
      if (String.fromCharCode(...sfnt.subarray(at, at + 4)) !== tag) continue;
      const view = new DataView(sfnt.buffer, sfnt.byteOffset);
      return [...sfnt.subarray(view.getUint32(at + 8), view.getUint32(at + 8) + view.getUint32(at + 12))];
    }
    throw new Error(`no ${tag}`);
  };

  // Three glyphs: nothing; a triangle (0,0) (100,0) and, off the curve, (50,80); and the triangle placed at (10,20).
  const contours = [...u16(0), ...u16(1), ...u16(0xffff)];
  const points = [3];
  const flags = [1, 11, 122 | 0x80];
  const moves = [0, 100, 3, 0x20, 80];
  const triangleInstructions = [0];
  const compositeInstructions = [2];
  const composite = [...u16(0x0102), ...u16(1), 10, 20]; // ARGS_ARE_XY_VALUES, WE_HAVE_INSTRUCTIONS; glyph 1; x 10, y 20
  const box = [0b00100000, 0, 0, 0, ...u16(10), ...u16(20), ...u16(110), ...u16(100)];
  const program = [0xb0, 0x01];
  const glyphStream = [...moves, ...triangleInstructions, ...compositeInstructions];
  const glyf = [
    ...u16(0),
    ...u16(0),
    ...u16(3),
    ...u16(0),
    ...u32(contours.length),
    ...u32(points.length),
    ...u32(flags.length),
    ...u32(glyphStream.length),
    ...u32(composite.length),
    ...u32(box.length),
    ...u32(program.length),
    ...contours,
    ...points,
    ...flags,
    ...glyphStream,
    ...composite,
    ...box,
    ...program,
  ];
  const head = new Array<number>(54).fill(0);
  const maxp = [...u32(0x00010000), ...u16(3)];
  const hhea = [...new Array<number>(34).fill(0), ...u16(2)];
  const outlines = [
    { tag: "head" as const, data: head, version: 0 },
    { tag: "hhea" as const, data: hhea, version: 0 },
    { tag: "maxp" as const, data: maxp, version: 0 },
    { tag: "glyf" as const, data: glyf, version: 0, original: 64 },
    { tag: "loca" as const, data: [], version: 0, original: 8 },
  ];

  it("rebuilds a simple glyph with the box of its points, and a glyph made of another with the box it carries", () => {
    const sfnt = woff2ToSfnt(pack(outlines), stored);

    const triangle = [
      ...u16(1),
      ...[...u16(0), ...u16(0), ...u16(100), ...u16(80)],
      ...u16(2),
      ...u16(0),
      ...[1, 1, 0],
      ...[...u16(0), ...u16(100), ...u16(-50 & 0xffff)],
      ...[...u16(0), ...u16(0), ...u16(80)],
    ];
    const placed = [...u16(0xffff), ...u16(10), ...u16(20), ...u16(110), ...u16(100), ...composite, ...u16(2), ...program];
    const padded = (bytes: number[]) => [...bytes, ...new Array<number>((4 - (bytes.length % 4)) % 4).fill(0)];
    expect(table(sfnt, "glyf")).toEqual([...padded(triangle), ...padded(placed)]);
    // The empty glyph takes no room, and loca is long: head says so.
    expect(table(sfnt, "loca")).toEqual([...u32(0), ...u32(0), ...u32(padded(triangle).length), ...u32(padded(triangle).length + padded(placed).length)]);
    expect(table(sfnt, "head").slice(50, 52)).toEqual([0, 1]);
  });

  it("takes the left side bearings a metrics table leaves out from the glyphs' left edges", () => {
    // Two widths for three glyphs, and neither list of bearings: flags 3.
    const hmtx = [3, ...u16(500), ...u16(600)];
    const sfnt = woff2ToSfnt(pack([...outlines, { tag: "hmtx", data: hmtx, version: 1, original: 10 }]), stored);

    // Width and bearing for the first two, a bearing alone for the third: 0 for the empty glyph, 0 and 10 for the others.
    expect(table(sfnt, "hmtx")).toEqual([...u16(500), ...u16(0), ...u16(600), ...u16(0), ...u16(10)]);
  });

  it("reads the bearings a metrics table does carry", () => {
    // Only the list for the glyphs past the widths is left out: flags 2.
    const hmtx = [2, ...u16(500), ...u16(600), ...u16(7), ...u16(-3 & 0xffff)];
    const sfnt = woff2ToSfnt(pack([...outlines, { tag: "hmtx", data: hmtx, version: 1, original: 10 }]), stored);

    expect(table(sfnt, "hmtx")).toEqual([...u16(500), ...u16(7), ...u16(600), ...u16(-3 & 0xffff), ...u16(10)]);
  });

  describe("a file that is not what it says", () => {
    const refused = (file: Uint8Array, decoder: BrotliDecoder = stored) => {
      try {
        woff2ToSfnt(file, decoder);
      } catch (error) {
        return error instanceof Woff2Error ? error.message : `not a Woff2Error: ${String(error)}`;
      }
      return "unpacked";
    };
    const DAMAGED = "This WOFF2 font is damaged and could not be read.";

    it("is refused in words when it is cut short, at any length", () => {
      const whole = pack(outlines);
      for (const length of [3, 20, 47, 50, whole.length - 30, whole.length - 1]) expect(refused(whole.subarray(0, length))).toBe(DAMAGED);
    });

    it("is refused when its stream does not hold what its directory lists", () => {
      expect(refused(pack(outlines), (bytes) => bytes.subarray(0, bytes.length - 1))).toBe(DAMAGED);
      expect(
        refused(pack(outlines), () => {
          throw new Error("Output buffer is not large enough");
        }),
      ).toBe(DAMAGED);
    });

    it("is refused when a glyph asks for more points than its streams hold", () => {
      const greedy = [...glyf];
      greedy[36 + contours.length] = 200; // the triangle's point count
      expect(refused(pack(outlines.map((entry) => (entry.tag === "glyf" ? { ...entry, data: greedy } : entry))))).toBe(DAMAGED);
    });

    it("is refused before anything is unpacked when it claims to be larger than a font can be", () => {
      const huge = pack(outlines);
      huge.set(u32(MAX_UNPACKED_FONT_BYTES + 1), 16);
      let decoded = false;
      expect(
        refused(huge, (bytes) => {
          decoded = true;
          return bytes;
        }),
      ).toBe("This WOFF2 font is too large to read.");
      expect(decoded).toBe(false);
    });

    it("says a collection of fonts is not one font", () => {
      const collection = pack(outlines);
      collection.set([0x74, 0x74, 0x63, 0x66], 4);
      expect(refused(collection)).toBe("This WOFF2 file is a font collection, which is not supported. Choose a file that holds one font.");
    });
  });
});
