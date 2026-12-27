/**
 * The WAV reader, on the recordings people have.
 *
 * It read PCM at 8 or 16 bits and nothing else, and looked for the signal
 * crossing fixed levels a twentieth of full scale either side of zero. A
 * recording made at 24 bits or in floating point, which is what most
 * recorders write now, or one with the "extensible" header that anything
 * above 16 bits is meant to have, opened as a tape of nothing. So did one
 * recorded quietly, or one whose signal sits off centre: it never crossed
 * the fixed levels.
 */
import { wavFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/wav";

const CLOCK_HZ = 1_774_080;
const RATE = 22_050;

type Kind = { format: "pcm" | "float"; bits: number };
/** The tail every SubFormat of the extensible header shares: the format's number goes before it. */
const SUBFORMAT_TAIL = [0x00, 0x00, 0x00, 0x00, 0x10, 0x00, 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71];

/** A WAV of the given samples (each -1 to 1), stored as `kind` says. */
function wavOf(samples: number[], kind: Kind, options: { extensible?: boolean; channels?: number; tag?: number; subformat?: number } = {}): Uint8Array {
  const { extensible = false, channels = 1 } = options;
  const width = kind.bits / 8;
  const fmtSize = extensible ? 40 : 16;
  const dataSize = samples.length * width * channels;
  const out = new Uint8Array(12 + 8 + fmtSize + 8 + dataSize);
  const view = new DataView(out.buffer);
  const tag = (at: number, text: string) => [...text].forEach((ch, i) => (out[at + i] = ch.charCodeAt(0)));
  const number = kind.format === "pcm" ? 1 : 3;

  tag(0, "RIFF");
  view.setUint32(4, out.length - 8, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, fmtSize, true);
  view.setUint16(20, options.tag ?? (extensible ? 0xfffe : number), true);
  view.setUint16(22, channels, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * channels * width, true);
  view.setUint16(32, channels * width, true);
  view.setUint16(34, kind.bits, true);
  if (extensible) {
    view.setUint16(36, 22, true); // the size of what follows
    view.setUint16(38, kind.bits, true); // valid bits
    view.setUint32(40, channels === 1 ? 0x4 : 0x3, true); // which speakers
    view.setUint16(44, options.subformat ?? number, true);
    out.set(SUBFORMAT_TAIL, 46);
  }
  const data = 20 + fmtSize;
  tag(data, "data");
  view.setUint32(data + 4, dataSize, true);

  samples.forEach((sample, i) => {
    for (let channel = 0; channel < channels; channel++) {
      // The signal is on the first channel. The others hold its opposite, which a reader of the wrong channel would find.
      const value = channel === 0 ? sample : -sample;
      const at = data + 8 + (i * channels + channel) * width;
      if (kind.format === "float") {
        if (kind.bits === 32) view.setFloat32(at, value, true);
        else view.setFloat64(at, value, true);
      } else if (kind.bits === 8) {
        out[at] = Math.round(value * 127) + 128;
      } else {
        const scaled = Math.round(value * (2 ** (kind.bits - 1) - 1));
        for (let byte = 0; byte < width; byte++) out[at + byte] = (scaled >> (8 * byte)) & 0xff;
      }
    }
  });
  return out;
}

/** A tone as a tape has one: forty half-cycles of ten samples, at `amplitude` of full scale about `centre`. */
const tone = (amplitude = 0.75, centre = 0) => Array.from({ length: 400 }, (_, i) => centre + (Math.floor(i / 10) % 2 === 0 ? amplitude : -amplitude));
const edges = (file: Uint8Array) => wavFormat.toTransitions(file, CLOCK_HZ);
/** What the reader has always made of that tone at 16 bits. */
const REFERENCE = edges(wavOf(tone(), { format: "pcm", bits: 16 }));

it("the tone has its forty edges at 16 bits, as it always had", () => {
  expect(REFERENCE).toHaveLength(40);
  expect(REFERENCE[0]).toEqual({ tState: 0, level: true });
  expect(REFERENCE[1]).toEqual({ tState: Math.round(10 * (CLOCK_HZ / RATE)), level: false });
});

describe("a recording at another depth", () => {
  it.each([
    ["8-bit PCM", { format: "pcm", bits: 8 }],
    ["24-bit PCM", { format: "pcm", bits: 24 }],
    ["32-bit PCM", { format: "pcm", bits: 32 }],
    ["32-bit float", { format: "float", bits: 32 }],
    ["64-bit float", { format: "float", bits: 64 }],
  ] as const)("is read at %s, to the edges the 16-bit recording has", (_name, kind) => {
    expect(edges(wavOf(tone(), kind))).toEqual(REFERENCE);
  });

  it("is read from its first channel when it has two", () => {
    expect(edges(wavOf(tone(), { format: "pcm", bits: 24 }, { channels: 2 }))).toEqual(REFERENCE);
    expect(edges(wavOf(tone(), { format: "float", bits: 32 }, { channels: 2 }))).toEqual(REFERENCE);
  });

  it("is read past a sample that is no number, which a float file can hold", () => {
    const samples = tone();
    samples[5] = Number.NaN;
    samples[15] = Number.POSITIVE_INFINITY;

    expect(edges(wavOf(samples, { format: "float", bits: 32 }))).toHaveLength(40);
  });
});

describe("a recording with the extensible header", () => {
  it.each([
    ["16-bit PCM", { format: "pcm", bits: 16 }],
    ["24-bit PCM", { format: "pcm", bits: 24 }],
    ["32-bit float", { format: "float", bits: 32 }],
  ] as const)("is read where what it holds is %s", (_name, kind) => {
    expect(edges(wavOf(tone(), kind, { extensible: true }))).toEqual(REFERENCE);
  });

  it("is not read where what it holds is neither: a compressed sound is not samples", () => {
    // 2 is ADPCM.
    expect(edges(wavOf(tone(), { format: "pcm", bits: 16 }, { extensible: true, subformat: 2 }))).toEqual([]);
  });

  it("is not read where the header is cut short of saying what it holds", () => {
    const file = wavOf(tone(), { format: "pcm", bits: 16 }, { extensible: true });
    // The fmt chunk says it is 16 bytes long, as a plain header is: the rest is taken for the next chunk.
    new DataView(file.buffer).setUint32(16, 16, true);

    expect(edges(file)).toEqual([]);
  });
});

describe("a recording that is not samples", () => {
  it.each([
    ["ADPCM", 2],
    ["A-law", 6],
    ["mu-law", 7],
  ])("is not read: %s", (_name, tag) => {
    expect(edges(wavOf(tone(), { format: "pcm", bits: 16 }, { tag }))).toEqual([]);
  });

  it.each([
    ["12-bit PCM, which is no whole number of bytes", { format: "pcm", bits: 12 }],
    ["16-bit float, which nothing writes", { format: "float", bits: 16 }],
    ["40-bit PCM", { format: "pcm", bits: 40 }],
  ] as const)("is not read: %s", (_name, kind) => {
    const file = wavOf(tone(), { format: "pcm", bits: 16 });
    const view = new DataView(file.buffer);
    view.setUint16(20, kind.format === "pcm" ? 1 : 3, true);
    view.setUint16(34, kind.bits, true);

    expect(edges(file)).toEqual([]);
  });
});

describe("a quiet recording", () => {
  it("is read at -30 dBFS, to the edges the loud one has: it never crossed the fixed levels", () => {
    // 0.0316 of full scale. The reader's levels were 0.05 either side of zero.
    expect(edges(wavOf(tone(0.0316), { format: "pcm", bits: 16 }))).toEqual(REFERENCE);
    expect(edges(wavOf(tone(0.0316), { format: "float", bits: 32 }))).toEqual(REFERENCE);
  });

  it("is read where it sits off centre, all of it above the middle", () => {
    // Between 0.3 and 0.7: it rose past the upper level once and never came back below the lower.
    expect(edges(wavOf(tone(0.2, 0.5), { format: "pcm", bits: 16 }))).toEqual(REFERENCE);
    expect(edges(wavOf(tone(0.2, -0.5), { format: "pcm", bits: 8 }))).toEqual(REFERENCE);
  });

  it("is still nothing where it is silence, or the last bit flickering", () => {
    expect(edges(wavOf(new Array<number>(400).fill(0), { format: "pcm", bits: 16 }))).toEqual([]);
    // An 8-bit recording of nothing: 128 and 129 by turns.
    expect(edges(wavOf(Array.from({ length: 400 }, (_, i) => (i % 2) / 127), { format: "pcm", bits: 8 }))).toEqual([]);
    // Hiss: twenty steps of 32,768 either way.
    expect(edges(wavOf(Array.from({ length: 400 }, (_, i) => ((i * 7919) % 41 - 20) / 32768), { format: "pcm", bits: 16 }))).toEqual([]);
  });
});

describe("a recording the fixed levels read", () => {
  /** The reader as it was: up past 0.05, down past -0.05, about zero. */
  function asBefore(samples: number[]) {
    const found: { tState: number; level: boolean }[] = [];
    let level = false;
    samples.forEach((sample, i) => {
      const stored = Math.round(sample * 32767) / 32768;
      if (!level && stored > 0.05) found.push({ tState: Math.round(i * (CLOCK_HZ / RATE)), level: (level = true) });
      else if (level && stored < -0.05) found.push({ tState: Math.round(i * (CLOCK_HZ / RATE)), level: (level = false) });
    });
    return found;
  }

  it("is read exactly as it was, though it sits a little off centre and has a quiet stretch in it", () => {
    // A slow triangle of 0.6, sitting 0.03 above the middle, with a stretch of 0.04 in it that the fixed levels do not see.
    const samples = Array.from({ length: 600 }, (_, i) => {
      const swing = i >= 200 && i < 300 ? 0.04 : 0.6;
      const phase = (i % 40) / 40;
      return 0.03 + swing * (phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase);
    });

    const read = edges(wavOf(samples, { format: "pcm", bits: 16 }));

    expect(read).toEqual(asBefore(samples));
    expect(read.length).toBeGreaterThan(20);
  });
});
