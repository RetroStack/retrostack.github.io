/**
 * @jest-environment node
 *
 * The compressed part of a tape image.
 *
 * A gzipped UEF and a Z-RLE CSW are inflated before they are read. Both
 * were inflated whole and measured afterwards, so a megabyte of either was a
 * gigabyte built on the emulator's thread before anything looked at its size.
 */
import { gzipSync, zlibSync } from "fflate";
import { cswFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/csw";
import { uefFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/uef";

const CLOCK = 2_000_000;
const MB = 1024 * 1024;
const UEF_HEADER = [...[..."UEF File!"].map((c) => c.charCodeAt(0)), 0, 10, 0];

/** A UEF with one data chunk of `bytes` bytes. */
function uef(bytes: number): Uint8Array {
  const file = new Uint8Array(UEF_HEADER.length + 6 + bytes).fill(0x55);
  file.set(UEF_HEADER);
  file.set([0x00, 0x01, bytes & 0xff, (bytes >> 8) & 0xff, (bytes >> 16) & 0xff, bytes >>> 24], UEF_HEADER.length);
  return file;
}

/** A CSW version 2 file whose pulses are `pulses`, zlib-compressed as its Z-RLE form is. */
function cswZrle(compressed: Uint8Array): Uint8Array {
  const header = new Uint8Array(0x34);
  header.set([..."Compressed Square Wave"].map((c) => c.charCodeAt(0)));
  header[0x16] = 0x1a;
  header[0x17] = 2; // version 2
  header.set([0x44, 0xac, 0, 0], 0x19); // 44,100 Hz
  header[0x21] = 2; // Z-RLE
  const file = new Uint8Array(header.length + compressed.length);
  file.set(header);
  file.set(compressed, header.length);
  return file;
}

/**
 * Rubbish for the last eighth: of 48 MB, the 42 MB before it is past the
 * limit by more than one slice of reading, so only a reader that stopped
 * there never reaches it.
 */
function spoiled(stream: Uint8Array): Uint8Array {
  stream.fill(0xff, stream.length - (stream.length >> 3));
  return stream;
}

describe("a gzipped UEF", () => {
  it("still loads, and is still told from other gzip files by what it holds", () => {
    const tape = gzipSync(uef(64));

    expect(uefFormat.detect!(tape)).toBe(true);
    expect(uefFormat.toTransitions(tape, CLOCK).length).toBeGreaterThan(0);
    expect(uefFormat.detect!(gzipSync(new TextEncoder().encode("just some notes, gzipped")))).toBe(false);
  });

  it("loads whatever size its trailer claims", () => {
    const tape = gzipSync(uef(64));
    new DataView(tape.buffer).setUint32(tape.length - 4, 0xfffffff0, true);

    expect(uefFormat.toTransitions(tape, CLOCK).length).toBeGreaterThan(0);
  });

  it("is refused in words when it unpacks to more than a tape holds, without being unpacked to the end", () => {
    const bomb = spoiled(gzipSync(uef(48 * MB), { level: 9 }));

    // Known for what it is from its first bytes; it used to be inflated whole just to be recognised.
    expect(uefFormat.detect!(bomb)).toBe(true);
    expect(() => uefFormat.toTransitions(bomb, CLOCK)).toThrow(/unpacks to more than 32 MB/);
  });

  it("is an empty tape, as before, when its data is damaged", () => {
    const damaged = gzipSync(uef(64));
    damaged.fill(0xff, 12);

    expect(uefFormat.toTransitions(damaged, CLOCK)).toEqual([]);
  });
});

describe("a Z-RLE CSW", () => {
  it("still loads", () => {
    const pulses = new Uint8Array(2000).fill(20);

    expect(cswFormat.toTransitions(cswZrle(zlibSync(pulses)), CLOCK)).toHaveLength(2000);
  });

  it("is refused in words when it unpacks to more than a tape holds, without being unpacked to the end", () => {
    const bomb = spoiled(zlibSync(new Uint8Array(48 * MB).fill(20), { level: 9 }));

    expect(() => cswFormat.toTransitions(cswZrle(bomb), CLOCK)).toThrow(/unpacks to more than 32 MB/);
  });

  it("is an empty tape, as before, when its data is damaged", () => {
    expect(cswFormat.toTransitions(cswZrle(new Uint8Array(64).fill(0xff)), CLOCK)).toEqual([]);
  });
});
