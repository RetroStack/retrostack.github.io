/**
 * @jest-environment node
 *
 * Inflating what came from outside, up to a size.
 *
 * A compressed stream says nothing true about how large it unpacks: DEFLATE
 * expands a thousandfold, a gzip trailer and a zip directory state sizes
 * that nothing holds them to. The one-shot calls inflate first and let the
 * caller look afterwards, so a megabyte dropped on the page was a gigabyte
 * inflated on its thread. These read a slice at a time and stop.
 */
import * as fflate from "fflate";
import { deflateSync, gzipSync, unzipSync, zipSync, zlibSync } from "fflate";
import { inflateCapped, InflateLimitError, inflatePrefix, unzipCapped } from "../inflateCapped";

const MB = 1024 * 1024;
const text = (value: string) => new TextEncoder().encode(value);
/** Byte for byte. `toEqual` on a large typed array takes seconds. */
const same = (a: Uint8Array, b: Uint8Array) => Buffer.from(a.buffer, a.byteOffset, a.length).equals(Buffer.from(b.buffer, b.byteOffset, b.length));
/** Bytes that do not compress, so an entry's size in the archive is its real size. */
function noise(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  let seed = 12345;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    bytes[i] = seed >>> 16;
  }
  return bytes;
}

describe("inflateCapped", () => {
  const sample = noise(300_000);

  it("gives back what each of the three wrappings holds", () => {
    expect(same(inflateCapped(deflateSync(sample), { format: "raw", maxBytes: MB }), sample)).toBe(true);
    expect(same(inflateCapped(zlibSync(sample), { format: "zlib", maxBytes: MB }), sample)).toBe(true);
    expect(same(inflateCapped(gzipSync(sample), { format: "gzip", maxBytes: MB }), sample)).toBe(true);
  });

  it("gives back nothing for a stream that holds nothing", () => {
    expect(inflateCapped(deflateSync(new Uint8Array(0)), { format: "raw", maxBytes: MB })).toEqual(new Uint8Array(0));
  });

  it("allows exactly the limit and refuses one byte more", () => {
    const exact = new Uint8Array(MB);
    expect(inflateCapped(zlibSync(exact), { format: "zlib", maxBytes: MB })).toHaveLength(MB);
    expect(() => inflateCapped(zlibSync(new Uint8Array(MB + 1)), { format: "zlib", maxBytes: MB })).toThrow(InflateLimitError);
  });

  it("stops a bomb at the limit instead of inflating it and looking afterwards", () => {
    // 64 MB of zeros is 62 KB compressed. The second half of the stream is
    // rubbish: only a reader that stopped early never gets to it.
    const bomb = zlibSync(new Uint8Array(64 * MB), { level: 9 });
    expect(bomb.length).toBeLessThan(100_000);
    bomb.fill(0xff, bomb.length >> 1);

    expect(() => inflateCapped(bomb, { format: "zlib", maxBytes: MB })).toThrow(InflateLimitError);
    // With room for all of it, the rubbish is reached and is an error of another kind.
    let reached: unknown;
    try {
      inflateCapped(bomb, { format: "zlib", maxBytes: 128 * MB });
    } catch (error) {
      reached = error;
    }
    expect(reached).toBeInstanceOf(Error);
    expect(reached).not.toBeInstanceOf(InflateLimitError);
  });

  it("goes by what a gzip stream holds, not by the size its trailer claims", () => {
    const honest = noise(1000);
    const forged = gzipSync(honest);
    // The last four bytes are the size the stream says it unpacks to: almost 4 GB here.
    new DataView(forged.buffer).setUint32(forged.length - 4, 0xfffffff0, true);

    expect(inflateCapped(forged, { format: "gzip", maxBytes: MB })).toEqual(honest);
  });

  it("says in its error how much was allowed", () => {
    expect(() => inflateCapped(deflateSync(new Uint8Array(3 * MB)), { format: "raw", maxBytes: 2 * MB })).toThrow(/more than 2 MB/);
  });
});

describe("inflatePrefix", () => {
  it("gives the start of what a stream holds, without unpacking the rest", () => {
    const bomb = gzipSync(new Uint8Array(64 * MB).fill(7), { level: 9 });
    bomb.fill(0xff, bomb.length >> 1);

    expect(inflatePrefix(bomb, { format: "gzip", bytes: 12 })).toEqual(new Uint8Array(12).fill(7));
  });

  it("gives the start of a stream of ordinary data that is longer than one slice of reading", () => {
    // Not a run of one byte: data whose first packed block does not end inside the first slice.
    const mixed = new Uint8Array(400_000);
    mixed.set(noise(200_000));
    mixed.set(text("UEF File!\0 and then a long program, ".repeat(5000)).subarray(0, 200_000), 200_000);
    for (const wrapped of [gzipSync(mixed), gzipSync(noise(300_000)), gzipSync(text("LD A,1\nCALL PRINT\n".repeat(40_000)), { level: 9 })]) {
      expect(wrapped.length).toBeGreaterThan(8192 / 16);
      expect(inflatePrefix(wrapped, { format: "gzip", bytes: 12 })).toHaveLength(12);
    }
    expect(inflatePrefix(gzipSync(mixed), { format: "gzip", bytes: 12 })).toEqual(mixed.subarray(0, 12));
  });

  it("gives what there is when the stream is shorter, and nothing for what is not a stream", () => {
    expect(inflatePrefix(gzipSync(text("UEF")), { format: "gzip", bytes: 12 })).toEqual(text("UEF"));
    expect(inflatePrefix(text("plainly not gzip"), { format: "gzip", bytes: 12 })).toHaveLength(0);
  });
});

describe("unzipCapped", () => {
  const limits = { maxEntryBytes: 4 * MB, maxTotalBytes: 8 * MB, maxEntries: 100 };
  const files = {
    "project/main.asm": text("START: LD A,1\n".repeat(2000)),
    "project/lib/io.asm": text("; io"),
    "project/data.bin": noise(70_000),
    "empty.txt": new Uint8Array(0),
  };

  it("reads an archive as the one-shot reader does, stored entries and packed ones alike", () => {
    for (const level of [0, 6] as const) {
      const archive = zipSync(files, { level });
      const capped = unzipCapped(archive, limits);
      const oneShot = unzipSync(archive);
      expect(Object.keys(capped).sort()).toEqual(Object.keys(oneShot).sort());
      for (const name of Object.keys(oneShot)) expect([name, same(capped[name], oneShot[name])]).toEqual([name, true]);
    }
  });

  it("unpacks only the entries its filter names, and counts only those", () => {
    // The entry left out is a bomb: it is never inflated, so it trips nothing.
    const archive = zipSync({ "keep/a.kicad_sch": text("(kicad_sch)"), "skip/huge.bin": new Uint8Array(64 * MB), "keep/b.kicad_sch": text("(b)") }, { level: 9 });

    const entries = unzipCapped(archive, { ...limits, maxEntries: 2, filter: (name) => name.endsWith(".kicad_sch") });

    expect(Object.keys(entries).sort()).toEqual(["keep/a.kicad_sch", "keep/b.kicad_sch"]);
    expect(new TextDecoder().decode(entries["keep/b.kicad_sch"])).toBe("(b)");
  });

  it("refuses an entry larger than one entry may be", () => {
    const archive = zipSync({ "a.txt": text("ok"), "big.txt": new Uint8Array(5 * MB) }, { level: 9 });

    expect(() => unzipCapped(archive, limits)).toThrow(InflateLimitError);
    expect(() => unzipCapped(archive, limits)).toThrow(/big\.txt.*more than 4 MB/);
  });

  it("refuses an archive whose entries together are larger than an archive may hold", () => {
    const archive = zipSync({ "a.bin": new Uint8Array(3 * MB), "b.bin": new Uint8Array(3 * MB), "c.bin": new Uint8Array(3 * MB) }, { level: 9 });

    expect(() => unzipCapped(archive, limits)).toThrow(/more than 8 MB/);
  });

  it("refuses an archive with more entries than an archive may have", () => {
    const many = Object.fromEntries(Array.from({ length: 101 }, (_, index) => [`f${index}.txt`, text("x")]));

    expect(() => unzipCapped(zipSync(many), limits)).toThrow(/more than 100 files/);
    expect(Object.keys(unzipCapped(zipSync(many), { ...limits, maxEntries: 101 }))).toHaveLength(101);
  });

  it("goes by what an entry holds, not by the size the archive claims for it", () => {
    // 64 MB that the archive says is 10 bytes. The one-shot reader believed
    // the 10 for its buffer and still worked through all 64 MB.
    const archive = zipSync({ "liar.kicad_sch": new Uint8Array(64 * MB) }, { level: 9 });
    const view = new DataView(archive.buffer);
    for (let at = 0; at + 4 <= archive.length; at++) {
      const signature = view.getUint32(at, true);
      if (signature === 0x04034b50) view.setUint32(at + 22, 10, true);
      if (signature === 0x02014b50) view.setUint32(at + 24, 10, true);
    }
    expect(unzipSync(archive)["liar.kicad_sch"]).toHaveLength(10);

    expect(() => unzipCapped(archive, limits)).toThrow(InflateLimitError);
  });

  it("refuses what is not an archive, and an archive cut short", () => {
    expect(() => unzipCapped(text("this is not a zip file at all, however long it runs on"), limits)).toThrow(/not a zip archive/i);
    expect(() => unzipCapped(new Uint8Array(0), limits)).toThrow(/not a zip archive/i);

    const archive = zipSync(files, { level: 6 });
    let failure: unknown;
    try {
      unzipCapped(archive.subarray(0, archive.length - 200), limits);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(Error);
    expect(failure).not.toBeInstanceOf(InflateLimitError);
  });
});

describe("input that yields nothing", () => {
  // The inflater keeps what it has not used and joins every new slice to
  // it. Input it never uses - bytes after the stream's end, a gzip header
  // that never closes - grew that join with every slice: megabytes of
  // rubbish cost their square in copying, and nothing came out to trip a
  // limit on. Counted here in slices fed, which is what the cost follows.
  const SLICES_IN_8_MB = (8 * MB) / 4096;
  const fed = (spy: jest.SpyInstance) => spy.mock.calls.length;

  afterEach(() => jest.restoreAllMocks());

  it("is not read to its end when it follows a stream that has finished", () => {
    const stream = zlibSync(text("a short, honest stream"));
    const padded = new Uint8Array(stream.length + 8 * MB).fill(0x41);
    padded.set(stream);
    const push = jest.spyOn(fflate.Unzlib.prototype, "push");

    expect(() => inflateCapped(padded, { format: "zlib", maxBytes: MB })).toThrow(/damaged/);
    expect(fed(push)).toBeLessThan(100);
    expect(fed(push)).toBeLessThan(SLICES_IN_8_MB / 10);
  });

  it("is not read to its end when it is a gzip header that never closes", () => {
    // Flags say a file name follows; the name never ends.
    const endless = new Uint8Array(8 * MB).fill(0x41);
    endless.set([0x1f, 0x8b, 8, 0x08, 0, 0, 0, 0, 0, 3]);
    const push = jest.spyOn(fflate.Gunzip.prototype, "push");

    expect(() => inflateCapped(endless, { format: "gzip", maxBytes: MB })).toThrow();
    expect(fed(push)).toBeLessThan(100);
    expect(inflatePrefix(endless, { format: "gzip", bytes: 12 })).toHaveLength(0);
  });

  it("is not read to its end inside an archive's entry", () => {
    // An entry whose packed data is a finished stream and then 8 MB more.
    const stream = deflateSync(text("short"));
    const body = new Uint8Array(stream.length + 8 * MB).fill(0x41);
    body.set(stream);
    const name = text("a.kicad_sch");
    const local = new Uint8Array(30 + name.length);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(8, 8, true); // deflate
    view.setUint32(18, body.length, true); // packed size
    view.setUint32(22, 5, true); // unpacked size
    view.setUint16(26, name.length, true);
    local.set(name, 30);
    const end = new Uint8Array(22);
    new DataView(end.buffer).setUint32(0, 0x06054b50, true);
    const archive = new Uint8Array(local.length + body.length + end.length);
    archive.set(local);
    archive.set(body, local.length);
    archive.set(end, local.length + body.length);
    const push = jest.spyOn(fflate.Inflate.prototype, "push");

    expect(() => unzipCapped(archive, { maxEntryBytes: MB, maxTotalBytes: MB, maxEntries: 10 })).toThrow(/damaged/);
    expect(fed(push)).toBeLessThan(100);
  });

  it("is waited for when it is a stored block, which yields nothing until all of it has arrived", () => {
    // Level 0 writes stored blocks of up to 65,535 bytes: sixteen slices with nothing out, then the block.
    const data = noise(500_000);

    expect(same(inflateCapped(zlibSync(data, { level: 0 }), { format: "zlib", maxBytes: MB }), data)).toBe(true);
    expect(same(unzipCapped(zipSync({ "a.bin": data }, { level: 0 }), { maxEntryBytes: MB, maxTotalBytes: MB, maxEntries: 1 })["a.bin"], data)).toBe(true);
  });
});
