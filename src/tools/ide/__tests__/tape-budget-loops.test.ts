/**
 * Where the tape budget is counted.
 *
 * A block of tape data may be megabytes, and each byte of it expands to
 * sixteen signal changes or more. Counting only between blocks lets one
 * block build far past the limit before anything looks. These tests stand a
 * small limit in for the real one and watch how far past it a parser gets.
 */
const LIMIT = 1000;
let highestSeen = 0;

jest.mock("@/tools/ide/lib/core/emulator/cassette/tape-budget", () => {
  const count = (transitions: number) => {
    highestSeen = Math.max(highestSeen, transitions);
    if (transitions > LIMIT) throw new Error("over the budget");
  };
  return {
    MAX_TAPE_TRANSITIONS: LIMIT,
    MAX_TAPE_SECONDS: 4 * 60 * 60,
    assertTransitionCount: count,
    assertTapeBudget: count,
    assertTapeDuration: () => {},
  };
});

import { casAtariFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/cas-atari";
import { casMsxFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/cas-msx";
import { cswFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/csw";
import { tapSpectrumFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/tap-spectrum";
import { tzxFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/tzx";
import { uefFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/uef";

import { casToTransitions } from "@/tools/ide/lib/core/emulator/components/trs80/cas-encoding";
import { apple1Encode } from "@/tools/ide/lib/core/emulator/components/apple1/apple1-encoding";

const CLOCK = 3_500_000;
const TZX_HEADER = [0x5a, 0x58, 0x54, 0x61, 0x70, 0x65, 0x21, 0x1a, 1, 20];
/** The most one byte of data can add before the next look at the count. */
const ONE_BYTE = 64;

beforeEach(() => {
  highestSeen = 0;
});

const u24 = (value: number) => [value & 0xff, (value >> 8) & 0xff, value >> 16];

describe("a single block that alone passes the budget", () => {
  const length = 10_000;
  const data = new Array<number>(length).fill(0xaa);

  it("is stopped within a byte of the limit in a TZX pure-data block", () => {
    const file = new Uint8Array([...TZX_HEADER, 0x14, 0x57, 0x03, 0xae, 0x06, 8, 0, 0, ...u24(length), ...data]);

    expect(() => tzxFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + ONE_BYTE);
  });

  it("is stopped within a byte of the limit in a TZX turbo block", () => {
    // Pilot, two syncs, zero and one pulse lengths, no pilot pulses, 8 bits, no pause.
    const file = new Uint8Array([...TZX_HEADER, 0x11, 0x78, 0x08, 0x9b, 0x02, 0xdf, 0x02, 0x57, 0x03, 0xae, 0x06, 0, 0, 8, 0, 0, ...u24(length), ...data]);

    expect(() => tzxFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + ONE_BYTE);
  });

  it("is stopped within a byte of the limit in a TZX direct recording", () => {
    const file = new Uint8Array([...TZX_HEADER, 0x15, 0x4f, 0x00, 0, 0, 8, ...u24(length), ...data]);

    expect(() => tzxFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + ONE_BYTE);
  });

  it("is stopped within a byte of the limit in a CSW file's pulses", () => {
    // A pulse is a byte. Unpacked Z-RLE may be 32 MB of them, and every one became a signal change.
    const header = new Uint8Array(0x20);
    header.set([..."Compressed Square Wave"].map((c) => c.charCodeAt(0)));
    header[0x16] = 0x1a;
    header[0x17] = 1; // version 1
    header.set([0x44, 0xac], 0x19); // 44,100 Hz
    header[0x1b] = 1; // RLE
    const file = new Uint8Array([...header, ...new Array<number>(length).fill(20)]);

    expect(() => cswFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + ONE_BYTE);
  });

  it("is stopped within a byte of the limit in a UEF data chunk", () => {
    const chunk = (id: number, body: number[]) => [id & 0xff, id >> 8, body.length & 0xff, (body.length >> 8) & 0xff, 0, 0, ...body];
    const header = [...[..."UEF File!"].map((c) => c.charCodeAt(0)), 0, 10, 0];
    for (const id of [0x0100, 0x0104]) {
      highestSeen = 0;
      const body = id === 0x0104 ? [8, 0, 1, ...data] : data;

      expect(() => uefFormat.toTransitions(new Uint8Array([...header, ...chunk(id, body)]), CLOCK)).toThrow("over the budget");
      expect(highestSeen).toBeLessThanOrEqual(LIMIT + ONE_BYTE);
    }
  });
});

describe("the readers that play a file's bytes at their machine's own rate", () => {
  // Each of these writes a tone before the data, longer than the stand-in
  // limit by itself. What matters is how far past the tone a reader gets.
  const length = 10_000;
  const data = new Array<number>(length).fill(0xaa);

  it("stops a Spectrum TAP block within a byte of its pilot tone", () => {
    // A data block's pilot is 3,223 pulses, then two sync pulses; a byte is sixteen.
    const file = new Uint8Array([length & 0xff, length >> 8, ...data]);

    expect(() => tapSpectrumFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(3_223 + 2 + 16);
  });

  it("stops a run of Spectrum TAP blocks at the first", () => {
    // Three bytes of file are a block: 8,081 changes and a second of silence. A megabyte of them asked for 2.8 billion.
    const file = new Uint8Array(new Array<number[]>(100).fill([1, 0, 0]).flat());

    expect(() => tapSpectrumFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(8_063 + 2 + 16);
  });

  // An Atari CAS file is chunks from its first byte, and the first is FUJI:
  // type, length, aux. These files had the four letters alone, which is how
  // the reader took them before it read the format's own layout.
  const text = (word: string) => [...word].map((c) => c.charCodeAt(0));
  const FUJI = [...text("FUJI"), 0, 0, 0, 0];

  it("stops an Atari CAS data chunk within a byte of the limit", () => {
    // A 1 ms gap, then the data: a byte is ten bits of up to nine cycles at 600 baud.
    const file = new Uint8Array([...FUJI, ...text("data"), length & 0xff, length >> 8, 1, 0, ...data]);

    expect(() => casAtariFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + 10 * 9 * 2);
  });

  it("stops an Atari CAS chunk at a baud rate that makes one byte a hundred thousand changes", () => {
    // Twenty bytes are enough: without a look at the count they are two million changes.
    const file = new Uint8Array([...FUJI, ...text("baud"), 0, 0, 1, 0, ...text("data"), 20, 0, 1, 0, ...data.slice(0, 20)]);

    expect(() => casAtariFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    // A byte at one baud is ten bits of 5,327 cycles: the reader may finish the byte it is in, and no more.
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + 10 * 5_327 * 2);
  });

  it("stops an Atari CAS file whose baud rate is faster than the tones that carry it", () => {
    // At 65,535 baud a bit is less than one cycle of either tone. Rounded to
    // none, a bit added nothing to the tape and nothing was ever counted. A
    // bit is one cycle at the least, so its bytes count like any others.
    const file = new Uint8Array([...FUJI, ...text("baud"), 0, 0, 0xff, 0xff, ...text("data"), length & 0xff, length >> 8, 0, 0, ...data]);

    expect(() => casAtariFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + 10 * 2);
  });

  it("stops an Atari CAS file of gaps as the gaps are written, a cycle at a time", () => {
    // Eight bytes of file are a chunk that asks for a minute of tone: 650,000 changes.
    const gap = [...text("data"), 0, 0, 0xff, 0xff];
    const file = new Uint8Array([...FUJI, ...new Array<number[]>(50).fill(gap).flat()]);

    expect(() => casAtariFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + 2);
  });

  it("stops an MSX CAS file within a byte of its first leader", () => {
    // The four-second leader is 4,800 bits of two cycles; a byte is eleven bits of at most two.
    const file = new Uint8Array([0x1f, 0xa6, 0xde, 0xba, 0xcc, 0x13, 0x7d, 0x74, ...data]);

    expect(() => casMsxFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + 4);
  });

  it("stops an MSX CAS file of nothing but markers at the first", () => {
    // Eight bytes of file are a two-second leader. A megabyte of them asked for over a billion changes.
    const file = new Uint8Array(new Array<number[]>(50).fill([0x1f, 0xa6, 0xde, 0xba, 0xcc, 0x13, 0x7d, 0x74]).flat());

    expect(() => casMsxFormat.toTransitions(file, CLOCK)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + 4);
  });
});

describe("a file no tape format claims, played as the machine's own tape", () => {
  // Any file that is none of the tape formats goes to the machine's own
  // encoder: sixteen signal changes a byte and more. Neither encoder counted
  // them, and a file may be sixteen megabytes.
  const data = new Uint8Array(10_000).fill(0xaa);

  it("is stopped within a byte of its leader as a TRS-80 tape", () => {
    // The leader is 256 bytes of sixteen changes and the sync byte's twenty-four; a byte is at most thirty-two.
    expect(() => casToTransitions(data, 1_774_080, 500)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(256 * 16 + 24 + 32);
  });

  it("is stopped within a byte of its leader where it brings its own", () => {
    const own = new Uint8Array([...new Array<number>(255).fill(0x00), 0xa5, ...data]);

    expect(() => casToTransitions(own, 1_774_080, 500)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(LIMIT + 32);
  });

  it("is stopped within a byte of its header as an Apple I tape", () => {
    // The header is 16,384 changes, then the start bit's two; a byte is sixteen.
    expect(() => apple1Encode(data, 1_022_727)).toThrow("over the budget");
    expect(highestSeen).toBeLessThanOrEqual(64 * 256 + 2 + 16);
  });
});
