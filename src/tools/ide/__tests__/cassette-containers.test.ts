/**
 * Cassette container formats: header validation and detection.
 *
 * These parsers accept arbitrary user files, so every bound matters. Two of the cases
 * below used to hang the tab outright rather than reject the file — and one of the two
 * is reachable from the tape converter on the MAIN thread, where the surrounding
 * try/catch cannot rescue an infinite loop.
 */
import { gzipSync, zlibSync } from "fflate";
import { wavFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/wav";
import { uefFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/uef";
import { readU32, readU24, readU16, writeU16 } from "@/tools/ide/lib/core/emulator/cassette/formats/bytes";

const CLOCK_HZ = 1_774_080;

/** Build a WAV with explicit fmt values, so malformed headers can be constructed. */
function buildWav(opts: {
  channels: number;
  bitsPerSample: number;
  sampleRate: number;
  dataBytes: number;
  dataSizeOverride?: number;
}) {
  const dataSize = opts.dataSizeOverride ?? opts.dataBytes;
  const total = 44 + opts.dataBytes;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  const tag = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) out[off + i] = s.charCodeAt(i);
  };
  tag(0, "RIFF");
  view.setUint32(4, total - 8, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, opts.channels, true);
  view.setUint32(24, opts.sampleRate, true);
  view.setUint32(28, opts.sampleRate * opts.channels * (opts.bitsPerSample / 8), true);
  view.setUint16(32, opts.channels * (opts.bitsPerSample / 8), true);
  view.setUint16(34, opts.bitsPerSample, true);
  tag(36, "data");
  view.setUint32(40, dataSize, true);
  return out;
}

describe("byte readers", () => {
  it("reads a 32-bit value with the high bit set as unsigned", () => {
    // Every format carried its own copy of this, and all of them unsigned only the top
    // term before the `|` re-signed the result. A chunk size >= 0x80000000 came back
    // negative, which made scan loops stall or walk backwards.
    const data = new Uint8Array([0x00, 0x00, 0x00, 0x80]);
    expect(readU32(data, 0)).toBe(0x80000000);
    expect(readU32(data, 0)).toBeGreaterThan(0);
  });

  it("reads 0xFFFFFFFF as 4294967295", () => {
    expect(readU32(new Uint8Array([0xff, 0xff, 0xff, 0xff]), 0)).toBe(0xffffffff);
  });

  it("reads 16-bit values unsigned", () => {
    expect(readU16(new Uint8Array([0xff, 0xff]), 0)).toBe(0xffff);
  });

  // Four formats kept a reader of their own beside these; they read through these now.
  it("reads 16 and 24 bits low byte first, from where it is told", () => {
    const data = new Uint8Array([0xee, 0x34, 0x12, 0x56, 0xee]);

    expect(readU16(data, 1)).toBe(0x1234);
    expect(readU24(data, 1)).toBe(0x561234);
    expect(readU24(new Uint8Array([0xff, 0xff, 0xff]), 0)).toBe(0xffffff);
  });

  it("reads what lies past the end as zero, as the formats' own readers did", () => {
    // A truncated file: the scan loops lean on a size of zero here, not on NaN.
    expect(readU16(new Uint8Array([0x12]), 1)).toBe(0);
    expect(readU24(new Uint8Array([0x12]), 4)).toBe(0);
  });

  it("writes 16 bits low byte first, and reads them back", () => {
    const buffer = new Uint8Array(4).fill(0xee);

    writeU16(buffer, 1, 44100);

    expect([...buffer]).toEqual([0xee, 0x44, 0xac, 0xee]);
    expect(readU16(buffer, 1)).toBe(44100);
  });

  it("writes only the low 16 bits of a larger value", () => {
    const buffer = new Uint8Array(2);

    writeU16(buffer, 0, 0x12345);

    expect([...buffer]).toEqual([0x45, 0x23]);
  });
});

describe("WAV header validation", () => {
  it("decodes a well-formed file", () => {
    const wav = buildWav({ channels: 1, bitsPerSample: 8, sampleRate: 22050, dataBytes: 200 });
    // Alternating samples so there are zero crossings to find.
    for (let i = 44; i < wav.length; i++) wav[i] = i % 2 === 0 ? 0xf0 : 0x10;
    expect(wavFormat.detect(wav)).toBe(true);
    expect(wavFormat.toTransitions(wav, CLOCK_HZ).length).toBeGreaterThan(0);
  });

  it("rejects zero channels instead of hanging", () => {
    // blockAlign becomes 0, so dataSize/blockAlign is Infinity, and the sample loop runs
    // forever. readSample returns 0 past the end, so it never even faults — it just
    // spins. This is the tab-hang.
    const wav = buildWav({ channels: 0, bitsPerSample: 8, sampleRate: 22050, dataBytes: 200 });
    expect(wavFormat.toTransitions(wav, CLOCK_HZ)).toEqual([]);
  }, 2000);

  it("rejects zero bits-per-sample instead of hanging", () => {
    const wav = buildWav({ channels: 1, bitsPerSample: 0, sampleRate: 22050, dataBytes: 200 });
    expect(wavFormat.toTransitions(wav, CLOCK_HZ)).toEqual([]);
  }, 2000);

  describe("a data chunk whose declared size is not the size of what is there", () => {
    /** Four hundred samples of a square wave, ten samples a half-cycle: forty edges to find. */
    const recording = (dataSizeOverride: number) => {
      const wav = buildWav({ channels: 1, bitsPerSample: 8, sampleRate: 22050, dataBytes: 400, dataSizeOverride });
      for (let i = 0; i < 400; i++) wav[44 + i] = Math.floor(i / 10) % 2 === 0 ? 0xe0 : 0x20;
      return wav;
    };
    const whole = () => wavFormat.toTransitions(recording(400), CLOCK_HZ);

    it("has edges to find when it is whole", () => {
      expect(whole().length).toBeGreaterThan(30);
    });

    // A recording cut short, a recorder that never went back to fill the size in, and one that wrote "until the end".
    it.each([
      ["larger than the file", 0x7fffffff],
      ["zero", 0],
      ["the placeholder FFFFFFFFH", 0xffffffff],
    ])("is read to the end of the file when the size is %s", (_what, size) => {
      // The chunk was thrown out before it was seen to be the data: such a recording decoded to no audio at all.
      expect(wavFormat.toTransitions(recording(size), CLOCK_HZ)).toEqual(whole());
    }, 2000);

    it("is read as far as it says when it says less than is there", () => {
      const half = wavFormat.toTransitions(recording(200), CLOCK_HZ);

      expect(half.length).toBeGreaterThan(10);
      expect(half.length).toBeLessThan(whole().length);
    });
  });

  it("stops on a chunk size that would seek past the end", () => {
    const wav = buildWav({ channels: 1, bitsPerSample: 8, sampleRate: 22050, dataBytes: 100 });
    new DataView(wav.buffer).setUint32(16, 0xfffffff0, true); // absurd fmt chunk size
    expect(() => wavFormat.toTransitions(wav, CLOCK_HZ)).not.toThrow();
  }, 2000);

  it("rejects a truncated fmt chunk rather than reading past it", () => {
    const wav = buildWav({ channels: 1, bitsPerSample: 8, sampleRate: 22050, dataBytes: 100 });
    new DataView(wav.buffer).setUint32(16, 8, true); // fmt too short for bitsPerSample
    expect(wavFormat.toTransitions(wav, CLOCK_HZ)).toEqual([]);
  }, 2000);
});

describe("UEF detection", () => {
  const SIGNATURE = "UEF File!\0";

  function buildUef() {
    const out = new Uint8Array(12);
    for (let i = 0; i < SIGNATURE.length; i++) out[i] = SIGNATURE.charCodeAt(i);
    out[10] = 0x0a; // minor version
    out[11] = 0x00; // major version
    return out;
  }

  it("detects an uncompressed UEF", () => {
    expect(uefFormat.detect(buildUef())).toBe(true);
  });

  it("detects a gzipped UEF", () => {
    // tryGunzip previously returned null unconditionally — the DecompressionStream check
    // guarding it was dead code, since that API is async and toTransitions is not — so
    // every gzipped UEF silently decoded to an empty tape.
    expect(uefFormat.detect(gzipSync(buildUef()))).toBe(true);
  });

  it("does not claim an unrelated gzip file", () => {
    // This returned true for ANY gzip magic. At priority 85 that outranks WAV and every
    // other content-detected format, so any .gz was claimed by UEF and decoded to
    // nothing.
    const notUef = gzipSync(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
    expect(uefFormat.detect(notUef)).toBe(false);
  });

  it("does not claim a zlib stream either", () => {
    expect(uefFormat.detect(zlibSync(buildUef()))).toBe(false);
  });

  it("rejects a corrupt gzip stream without throwing", () => {
    const broken = gzipSync(buildUef());
    broken[broken.length - 4] ^= 0xff; // damage the trailer
    expect(() => uefFormat.detect(broken)).not.toThrow();
  });
});
