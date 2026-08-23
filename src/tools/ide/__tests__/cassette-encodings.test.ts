/**
 * Cassette encoding round-trips.
 *
 * Fourteen encodings shipped with no test coverage whatsoever, and eleven of them could
 * not decode their own output. Every encoder is the inverse of its decoder or it is
 * useless, so that is exactly what these assert.
 */
import * as enc from "@/tools/ide/lib/core/emulator/cassette/encodings";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

/** TRS-80 Model I clock; the encoders scale their reference timings to it. */
const CLOCK_HZ = 1_774_080;

type Encoder = (data: Uint8Array, clockHz: number) => Transition[];
type Decoder = (transitions: Transition[], clockHz: number) => Uint8Array;

interface Codec {
  name: string;
  encode: Encoder;
  decode: Decoder;
}

const registry = enc as unknown as Record<string, Encoder | Decoder>;

const CODECS: Codec[] = [
  "kcs",
  "cuts",
  "bbcMicro",
  "acornAtom",
  "msx",
  "basicode",
  "dragonCoco",
  "spectrum",
  "c64",
  "atari",
  "apple2",
  "cosmac",
].map((name) => ({
  name,
  encode: registry[`${name}Encode`] as Encoder,
  decode: registry[`${name}Decode`] as Decoder,
}));

/** Bytes chosen to exercise every bit position, both parities, and the extremes. */
function sample(n: number): Uint8Array {
  return new Uint8Array(Array.from({ length: n }, (_, i) => (i * 13 + 1) & 0xff));
}

describe("every codec is exported", () => {
  for (const codec of CODECS) {
    it(`${codec.name} has an encoder and a decoder`, () => {
      expect(typeof codec.encode).toBe("function");
      expect(typeof codec.decode).toBe("function");
    });
  }
});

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
    const back = enc.ti99Decode(enc.ti99Encode(data, CLOCK_HZ), CLOCK_HZ);
    expect(back.length).toBe(64);
    expect([...back.slice(0, 8)]).toEqual([...data]);
    expect([...back.slice(8)].every((b) => b === 0)).toBe(true);
  });

  it("round-trips a full record exactly", () => {
    const data = sample(64);
    const back = enc.ti99Decode(enc.ti99Encode(data, CLOCK_HZ), CLOCK_HZ);
    expect([...back]).toEqual([...data]);
  });
});

describe("large payloads do not blow the call stack", () => {
  it("spectrum encodes a 16KB block", () => {
    // spectrumEncode used to splice its transitions in with push(...array). A block this
    // size produces hundreds of thousands of transitions, and spreading that many
    // arguments throws RangeError.
    const data = sample(16 * 1024);
    expect(() => enc.spectrumEncode(data, CLOCK_HZ)).not.toThrow();
  });
});
