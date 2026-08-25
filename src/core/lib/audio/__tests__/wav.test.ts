import { decodeWavPcm, encodeWavPcm, estimateWavBytes, type WavBitDepth } from "../wav";

function readTag(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}

function readU32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, true);
}

function readU16(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint16(offset, true);
}

describe("encodeWavPcm — header", () => {
  it("writes the RIFF/WAVE container tags", () => {
    const wav = encodeWavPcm([new Float32Array(4)], 44100);

    expect(readTag(wav, 0, 4)).toBe("RIFF");
    expect(readTag(wav, 8, 4)).toBe("WAVE");
    expect(readTag(wav, 12, 4)).toBe("fmt ");
    expect(readTag(wav, 36, 4)).toBe("data");
  });

  it("declares PCM format with the given rate, channels and depth", () => {
    const wav = encodeWavPcm([new Float32Array(8), new Float32Array(8)], 48000, 24);

    expect(readU32(wav, 16)).toBe(16); // fmt chunk length
    expect(readU16(wav, 20)).toBe(1); // format 1 = PCM
    expect(readU16(wav, 22)).toBe(2); // channels
    expect(readU32(wav, 24)).toBe(48000); // sample rate
    expect(readU16(wav, 34)).toBe(24); // bits per sample
  });

  it("computes block align and byte rate from channels and depth", () => {
    const wav = encodeWavPcm([new Float32Array(8), new Float32Array(8)], 44100, 16);

    const blockAlign = 2 * 2; // 2 channels x 2 bytes
    expect(readU16(wav, 32)).toBe(blockAlign);
    expect(readU32(wav, 28)).toBe(44100 * blockAlign);
  });

  it("sets the RIFF size to the file length minus the leading tag and size field", () => {
    const wav = encodeWavPcm([new Float32Array(10)], 8000, 16);

    expect(readU32(wav, 4)).toBe(wav.length - 8);
  });

  it("sets the data chunk size to the sample bytes only", () => {
    const wav = encodeWavPcm([new Float32Array(10), new Float32Array(10)], 8000, 16);

    expect(readU32(wav, 40)).toBe(10 * 2 * 2);
  });
});

describe("encodeWavPcm — sample conversion", () => {
  it("centres 8-bit samples at 128, per the unsigned PCM specification", () => {
    const wav = encodeWavPcm([Float32Array.from([0, 1, -1])], 8000, 8);

    expect(wav[44]).toBe(128);
    expect(wav[45]).toBe(255);
    expect(wav[46]).toBe(1);
  });

  it("writes 16-bit samples as signed little-endian at full scale", () => {
    const wav = encodeWavPcm([Float32Array.from([0, 1, -1])], 8000, 16);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);

    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(32767);
    expect(view.getInt16(48, true)).toBe(-32767);
  });

  it("clamps samples beyond full scale instead of wrapping", () => {
    const wav = encodeWavPcm([Float32Array.from([4, -4])], 8000, 16);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);

    expect(view.getInt16(44, true)).toBe(32767);
    expect(view.getInt16(46, true)).toBe(-32767);
  });

  it("writes silence for NaN rather than garbage", () => {
    const wav = encodeWavPcm([Float32Array.from([NaN])], 8000, 16);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);

    expect(view.getInt16(44, true)).toBe(0);
  });

  it("interleaves channels frame by frame", () => {
    const left = Float32Array.from([1, 0]);
    const right = Float32Array.from([0, -1]);
    const wav = encodeWavPcm([left, right], 8000, 16);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);

    expect(view.getInt16(44, true)).toBe(32767); // frame 0 left
    expect(view.getInt16(46, true)).toBe(0); // frame 0 right
    expect(view.getInt16(48, true)).toBe(0); // frame 1 left
    expect(view.getInt16(50, true)).toBe(-32767); // frame 1 right
  });
});

describe("encodeWavPcm — invalid input", () => {
  it("rejects an empty channel list", () => {
    expect(() => encodeWavPcm([], 44100)).toThrow(/at least one channel/);
  });

  it("rejects channels of differing length, which would silently truncate a render", () => {
    expect(() => encodeWavPcm([new Float32Array(4), new Float32Array(5)], 44100)).toThrow(/same length/);
  });

  it.each([0, -1, NaN, Infinity])("rejects the invalid sample rate %p", (rate) => {
    expect(() => encodeWavPcm([new Float32Array(4)], rate)).toThrow(/invalid sample rate/);
  });
});

describe("decodeWavPcm", () => {
  const depths: WavBitDepth[] = [8, 16, 24];

  it.each(depths)("round-trips %d-bit audio within its quantisation step", (bitDepth) => {
    const original = Float32Array.from([0, 0.5, -0.5, 1, -1, 0.25]);
    const decoded = decodeWavPcm(encodeWavPcm([original], 22050, bitDepth));

    expect(decoded).not.toBeNull();
    expect(decoded!.sampleRate).toBe(22050);
    expect(decoded!.bitDepth).toBe(bitDepth);
    expect(decoded!.channels).toHaveLength(1);

    // Quantisation step for a symmetric signed conversion at this depth.
    const step = 1 / (2 ** (bitDepth - 1) - 1);
    for (let i = 0; i < original.length; i++) {
      expect(Math.abs(decoded!.channels[0][i] - original[i])).toBeLessThanOrEqual(step);
    }
  });

  it("re-encodes decoded samples to identical bytes", () => {
    const encoded = encodeWavPcm([Float32Array.from([0, 0.5, -0.5, 1, -1])], 44100, 16);
    const decoded = decodeWavPcm(encoded)!;

    expect(encodeWavPcm(decoded.channels, decoded.sampleRate, decoded.bitDepth)).toEqual(encoded);
  });

  it("separates interleaved channels back into planar arrays", () => {
    const left = Float32Array.from([1, 0, -1]);
    const right = Float32Array.from([-1, 0, 1]);
    const decoded = decodeWavPcm(encodeWavPcm([left, right], 44100, 16))!;

    expect(decoded.channels).toHaveLength(2);
    expect(Array.from(decoded.channels[0])).toEqual([1, 0, -1]);
    expect(Array.from(decoded.channels[1])).toEqual([-1, 0, 1]);
  });

  it("returns null for a buffer too short to hold a header", () => {
    expect(decodeWavPcm(new Uint8Array(10))).toBeNull();
  });

  it("returns null when the RIFF or WAVE tag is wrong", () => {
    const wav = encodeWavPcm([new Float32Array(4)], 44100);
    const notRiff = wav.slice();
    notRiff[0] = "X".charCodeAt(0);
    const notWave = wav.slice();
    notWave[8] = "X".charCodeAt(0);

    expect(decodeWavPcm(notRiff)).toBeNull();
    expect(decodeWavPcm(notWave)).toBeNull();
  });

  it("returns null when no data chunk is present", () => {
    const wav = encodeWavPcm([new Float32Array(4)], 44100);
    const noData = wav.slice();
    noData.set("junk".split("").map((c) => c.charCodeAt(0)), 36);

    expect(decodeWavPcm(noData)).toBeNull();
  });

  it("returns null for an unsupported bit depth", () => {
    const wav = encodeWavPcm([new Float32Array(4)], 44100);
    const view = new DataView(wav.buffer);
    view.setUint16(34, 32, true); // 32-bit float, not handled here

    expect(decodeWavPcm(wav)).toBeNull();
  });

  it("does not loop forever on a corrupt chunk size", () => {
    const wav = encodeWavPcm([new Float32Array(4)], 44100);
    const view = new DataView(wav.buffer);
    view.setUint32(16, 0xffffffff, true); // fmt chunk claims to be enormous

    expect(decodeWavPcm(wav)).toBeNull();
  });
});

describe("estimateWavBytes", () => {
  it("matches the length the encoder actually produces", () => {
    const frames = 100;
    const channels = [new Float32Array(frames), new Float32Array(frames)];

    for (const bitDepth of [8, 16, 24] as WavBitDepth[]) {
      const actual = encodeWavPcm(channels, 44100, bitDepth).length;
      expect(estimateWavBytes(frames, 2, bitDepth)).toBe(actual);
    }
  });

  it("scales with duration, channel count and depth", () => {
    expect(estimateWavBytes(44100, 2, 16)).toBe(44 + 44100 * 2 * 2);
    expect(estimateWavBytes(44100, 1, 16)).toBe(44 + 44100 * 2);
    expect(estimateWavBytes(44100, 2, 8)).toBe(44 + 44100 * 2);
  });
});
