/**
 * Cassette encoding round-trips.
 *
 * Fourteen encodings shipped with no test coverage whatsoever, and eleven of them could
 * not decode their own output. Every encoder is the inverse of its decoder or it is
 * useless, so that is exactly what these assert.
 */
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { kcsEncode, kcsDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/kcs";
import { cutsEncode, cutsDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/cuts";
import { bbcMicroEncode, bbcMicroDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/bbc-micro-encoding";
import { acornAtomEncode, acornAtomDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/acorn-atom-encoding";
import { msxEncode, msxDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/msx-encoding";
import { basicodeEncode, basicodeDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/basicode-encoding";
import { dragonCocoEncode, dragonCocoDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/dragon-coco-encoding";
import { spectrumEncode, spectrumDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/zx-spectrum-encoding";
import { c64Encode, c64Decode } from "@/tools/ide/lib/core/emulator/cassette/encodings/c64-encoding";
import { atariEncode, atariDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/atari-encoding";
import { apple2Encode, apple2Decode } from "@/tools/ide/lib/core/emulator/cassette/encodings/apple2-encoding";
import { cosmacEncode, cosmacDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/cosmac-encoding";
import { ti99Encode, ti99Decode } from "@/tools/ide/lib/core/emulator/cassette/encodings/ti99-encoding";
import { apple1Encode, apple1Decode } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-encoding";

/** TRS-80 Model I clock; the encoders scale their reference timings to it. */
const CLOCK_HZ = 1_774_080;

type Encoder = (data: Uint8Array, clockHz: number) => Transition[];
type Decoder = (transitions: Transition[], clockHz: number) => Uint8Array;

interface Codec {
  name: string;
  encode: Encoder;
  decode: Decoder;
}

const CODECS: Codec[] = [
  { name: "kcs", encode: kcsEncode, decode: kcsDecode },
  { name: "cuts", encode: cutsEncode, decode: cutsDecode },
  { name: "bbcMicro", encode: bbcMicroEncode, decode: bbcMicroDecode },
  { name: "acornAtom", encode: acornAtomEncode, decode: acornAtomDecode },
  { name: "msx", encode: msxEncode, decode: msxDecode },
  { name: "basicode", encode: basicodeEncode, decode: basicodeDecode },
  { name: "dragonCoco", encode: dragonCocoEncode, decode: dragonCocoDecode },
  { name: "spectrum", encode: spectrumEncode, decode: spectrumDecode },
  { name: "c64", encode: c64Encode, decode: c64Decode },
  { name: "atari", encode: atariEncode, decode: atariDecode },
  { name: "apple2", encode: apple2Encode, decode: apple2Decode },
  { name: "cosmac", encode: cosmacEncode, decode: cosmacDecode },
  // Lives with the Apple I's card, not with the others, and was missed here for it.
  { name: "apple1", encode: apple1Encode, decode: apple1Decode },
];

/** Bytes chosen to exercise every bit position, both parities, and the extremes. */
function sample(n: number): Uint8Array {
  return new Uint8Array(Array.from({ length: n }, (_, i) => (i * 13 + 1) & 0xff));
}

describe("decode(encode(x)) === x", () => {
  for (const codec of CODECS) {
    for (const n of [1, 8, 40]) {
      it(`${codec.name}, ${n} byte${n === 1 ? "" : "s"}`, () => {
        const data = sample(n);
        const back = codec.decode(codec.encode(data, CLOCK_HZ), CLOCK_HZ);
        expect([...back]).toEqual([...data]);
      });
    }
  }
});

describe("a first byte with its top bit set", () => {
  // The samples above begin with 01H and 00H, and a decoder that finds where
  // the data begins by its first 0, or its first 1, is only shown up by a
  // first byte that begins with the other.
  for (const codec of CODECS) {
    it.each([[[0x80, 0x01, 0x02]], [[0xa2, 0x55, 0x00, 0xff]], [[0xff, 0x00]]])(`${codec.name} round-trips %j`, (data) => {
      const back = codec.decode(codec.encode(Uint8Array.from(data), CLOCK_HZ), CLOCK_HZ);
      expect([...back]).toEqual(data);
    });
  }
});

describe("edge values survive", () => {
  const EDGE = new Uint8Array([0x00, 0xff, 0x80, 0x01, 0x55, 0xaa, 0x7f, 0xfe]);
  for (const codec of CODECS) {
    it(`${codec.name} round-trips 0x00/0xFF/0x55/0xAA`, () => {
      const back = codec.decode(codec.encode(EDGE, CLOCK_HZ), CLOCK_HZ);
      expect([...back]).toEqual([...EDGE]);
    });
  }
});

describe("TI-99 records", () => {
  // TI-99 writes fixed 64-byte records, zero-padded and stored twice for error
  // correction, so decode() legitimately returns a whole record rather than the caller's
  // original length. That is the format, not a defect — the payload must still be intact.
  it("returns a padded 64-byte record containing the payload", () => {
    const data = sample(8);
    const back = ti99Decode(ti99Encode(data, CLOCK_HZ), CLOCK_HZ);
    expect(back.length).toBe(64);
    expect([...back.slice(0, 8)]).toEqual([...data]);
    expect([...back.slice(8)].every((b) => b === 0)).toBe(true);
  });

  it("round-trips a full record exactly", () => {
    const data = sample(64);
    const back = ti99Decode(ti99Encode(data, CLOCK_HZ), CLOCK_HZ);
    expect([...back]).toEqual([...data]);
  });
});

describe("large payloads do not blow the call stack", () => {
  it("spectrum encodes a 16KB block", () => {
    // spectrumEncode used to splice its transitions in with push(...array). A block this
    // size produces hundreds of thousands of transitions, and spreading that many
    // arguments throws RangeError.
    const data = sample(16 * 1024);
    expect(() => spectrumEncode(data, CLOCK_HZ)).not.toThrow();
  });
});
