/** @jest-environment node */
/*
 * A WOFF2 file says how large its tables are, and its Brotli stream can hold
 * any amount more: a few hundred bytes unpack to gigabytes. The decoder's
 * plain entry point takes the size it is given as a first guess and makes
 * room for whatever the stream goes on to ask for, so a crafted font kept a
 * core and the tab's memory busy until an allocation failed. The stream is
 * decoded into a buffer that cannot grow instead.
 */
import { brotliCompressSync, constants } from "node:zlib";
import { BrotliDecompress } from "brotli/dec/decode.js";
import { brotliWithin, fontReadError, parsableFontBytes } from "@/tools/character-editor/lib/import/fontBytes";

jest.setTimeout(60_000);

/** Bytes that do not compress, the same on every run. */
const noise = (length: number) => {
  const bytes = new Uint8Array(length);
  let seed = 0x2545f491;
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  return bytes;
};
const compress = (plain: Uint8Array) => new Uint8Array(brotliCompressSync(plain, { params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_LGWIN]: 24 } }));
/** 256 KB of noise 128 times over: 32 MB that pack into a little more than the noise itself. */
const bomb = () => {
  const block = noise(256 * 1024);
  const plain = new Uint8Array(block.length * 128);
  for (let at = 0; at < plain.length; at += block.length) plain.set(block, at);
  return compress(plain);
};
/** The decoder, with every read it makes of its input counted: it pulls 4 KB at a time. */
const counted = () => {
  const reads = { count: 0 };
  const decode: typeof BrotliDecompress = (input, output) =>
    BrotliDecompress({ read: (target, at, count) => ((reads.count += 1), input.read(target, at, count)) }, output);
  return { reads, decode };
};

describe("decoding a Brotli stream into a size it may not exceed", () => {
  it("gives back exactly what was packed, when that is what the size promised", () => {
    const plain = noise(100_000);

    expect(brotliWithin(BrotliDecompress)(compress(plain), plain.length)).toEqual(plain);
  });

  it("gives back less than the size, when the stream holds less", () => {
    const plain = noise(1000);

    expect(brotliWithin(BrotliDecompress)(compress(plain), 5000)).toEqual(plain);
  });

  it("stops at the first block that will not fit, without reading the rest of the stream", () => {
    const packed = bomb();
    expect(packed.length).toBeGreaterThan(200_000);
    const { reads, decode } = counted();

    expect(() => brotliWithin(decode)(packed, 1024)).toThrow("This WOFF2 font is damaged and could not be read.");
    // One read of 4 KB out of more than 200: nothing of the 32 MB was unpacked.
    expect(reads.count).toBe(1);
  });

  it("stops where a stream that fits at first goes on past its size", () => {
    const plain = noise(100_000);
    const { reads, decode } = counted();

    expect(() => brotliWithin(decode)(compress(plain), plain.length - 1)).toThrow("This WOFF2 font is damaged and could not be read.");
    expect(reads.count).toBeLessThanOrEqual(1 + Math.ceil(plain.length / 4096));
  });
});

describe("a WOFF2 file whose stream holds more than its directory lists", () => {
  const u16 = (value: number) => [(value >> 8) & 0xff, value & 0xff];
  const u32 = (value: number) => [...u16(value >>> 16), ...u16(value & 0xffff)];
  /** One `head` table of 54 bytes by the directory, and `stream` for its bytes. */
  const file = (stream: Uint8Array) =>
    new Uint8Array([...[0x77, 0x4f, 0x46, 0x32], ...u32(0x00010000), ...u32(48 + 2 + stream.length), ...u16(1), ...u16(0), ...u32(54), ...u32(stream.length), ...new Array<number>(24).fill(0), 1, 54, ...stream]);

  it("is refused as damaged", async () => {
    // That nothing of it is unpacked first is held above, by the count of reads: a clock says little on a busy machine.
    await expect(parsableFontBytes(file(bomb()).buffer)).rejects.toThrow("This WOFF2 font is damaged and could not be read.");
  });

  it("is still read when its stream holds what the directory lists", async () => {
    const sfnt = new Uint8Array(await parsableFontBytes(file(compress(new Uint8Array(54))).buffer));

    // One table of 54 bytes: a header of 12, a directory entry of 16, the table padded to 56.
    expect(sfnt.length).toBe(12 + 16 + 56);
  });
});

describe("the error shown for a font that could not be read", () => {
  it("keeps the parser's own reason as its cause, out of the sentence and in the console's reach", () => {
    const parsers = new Error("Unsupported OpenType signature wOF2");

    const shown = fontReadError(parsers);

    expect(shown.message).toBe("This font file could not be read.");
    expect(shown.cause).toBe(parsers);
  });
});
