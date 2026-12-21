/**
 * Commodore tapes: what a byte of a TAP file is, and how long the datasette's
 * pulses are.
 *
 * A TAP byte is the time from one falling edge of the read line to the next:
 * a whole cycle, in units of eight clock cycles (VICE's manual, "The raw tape
 * image format"). The KERNAL's three pulses are whole cycles too, of 352,
 * 512 and 672 microseconds: "a short pulse is 176 µs of HIGH and 176 µs of
 * LOW" (C64-Wiki, Datassette Encoding). A 0 bit is a short then a medium
 * one, a 1 bit a medium then a short, a byte begins with a long then a
 * medium, and its bits go lowest first with odd parity after them.
 */
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { c64Decode, c64Encode } from "@/tools/ide/lib/core/emulator/cassette/encodings/c64-encoding";
import { tapCommodoreFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/tap-commodore";

const PAL = 985_248;

/** A TAP file for a PAL C64 around `data`. */
const tap = (data: number[], version = 1) =>
  new Uint8Array([
    ...[..."C64-TAPE-RAW"].map((ch) => ch.charCodeAt(0)),
    version, 0, 0, 0,
    data.length & 0xff, (data.length >> 8) & 0xff, (data.length >> 16) & 0xff, 0,
    ...data,
  ]);

/** Where the line falls, and the time from each fall to the next. */
const falls = (transitions: Transition[]) => transitions.filter((edge) => !edge.level).map((edge) => edge.tState);
const cycles = (transitions: Transition[]) => {
  const at = [0, ...falls(transitions)];
  return at.slice(1).map((time, index) => time - at[index]!);
};

// The three pulses as a TAP made on a PAL machine holds them, to the nearest unit of eight cycles.
const S = 0x2d;
const M = 0x42;
const L = 0x56;

/** One byte as the KERNAL writes it: the marker, eight bits from the lowest, and odd parity. */
const kernalByte = (byte: number) => {
  const bits = Array.from({ length: 8 }, (_, bit) => (byte >> bit) & 1);
  const parity = bits.reduce((p, bit) => p ^ bit, 1);
  return [L, M, ...[...bits, parity].flatMap((bit) => (bit ? [M, S] : [S, M]))];
};

describe("a Commodore TAP file", () => {
  // Read at the machine's own clock, a T-state is a clock cycle.
  const read = (data: number[], version = 1) => tapCommodoreFormat.toTransitions(tap(data, version), PAL);

  it("holds whole cycles: each byte is the time from one fall of the line to the next", () => {
    // Each byte was turned into a single edge, so the line fell once for every
    // two bytes and every pulse came out twice as long as it is.
    expect(cycles(read([0x30, 0x30, 0x42]))).toEqual([0x30 * 8, 0x30 * 8, 0x42 * 8]);
  });

  it("rises half way through each cycle", () => {
    const edges = read([0x30, 0x42]);

    expect(edges).toEqual([
      { tState: 192, level: true },
      { tState: 384, level: false },
      { tState: 384 + 264, level: true },
      { tState: 384 + 528, level: false },
    ]);
  });

  it("holds an exact count of clock cycles after a zero, in version 1", () => {
    expect(cycles(read([0x00, 0x10, 0x27, 0x00, 0x30]))).toEqual([10_000, 0x30 * 8]);
  });

  it("holds a cycle too long to count as a zero, in version 0", () => {
    expect(cycles(read([0x00, 0x30], 0))).toEqual([256 * 8, 0x30 * 8]);
  });

  it("decodes to the bytes the KERNAL wrote: a file header after its leader and countdown", () => {
    // The first bytes of a header block: a BASIC program from $0801 to $080D, called HELLO.
    const header = [0x01, 0x01, 0x08, 0x0d, 0x08, ...[..."HELLO"].map((ch) => ch.charCodeAt(0))];
    const countdown = [0x89, 0x88, 0x87, 0x86, 0x85, 0x84, 0x83, 0x82, 0x81];
    const file = tap([...Array.from({ length: 200 }, () => S), ...[...countdown, ...header].flatMap(kernalByte), L, S]);

    // It decoded to nothing: every pulse measured long.
    expect([...c64Decode(tapCommodoreFormat.toTransitions(file, PAL), PAL)]).toEqual(header);
  });

  it("decodes the same at another clock than the tape's own", () => {
    const file = tap([...Array.from({ length: 50 }, () => S), ...[0x89, 0x88, 0x87, 0x86, 0x85, 0x84, 0x83, 0x82, 0x81, 0xa5, 0x5a].flatMap(kernalByte), L, S]);

    expect([...c64Decode(tapCommodoreFormat.toTransitions(file, 3_500_000), 3_500_000)]).toEqual([0xa5, 0x5a]);
  });
});

describe("a TAP file of version 2", () => {
  // "It is version 1, but each value represents a halfwave, starting with a
  // '0'->'1' transition", and its signature is C16-TAPE-RAW (VICE's manual,
  // "The raw tape image format"). The reader knew one signature, so such a
  // file was no Commodore tape at all; and by its version it would have
  // been read as whole cycles, at half its speed.
  /** A C16 TAP, PAL, around `data`: half waves. */
  const c16 = (data: number[], video = 0) =>
    new Uint8Array([
      ...[..."C16-TAPE-RAW"].map((ch) => ch.charCodeAt(0)),
      2, 2, video, 0,
      data.length & 0xff, (data.length >> 8) & 0xff, (data.length >> 16) & 0xff, 0,
      ...data,
    ]);
  const C16_PAL = 886_724;

  it("is a Commodore tape", () => {
    expect(tapCommodoreFormat.detect(c16([0x30]))).toBe(true);
  });

  it("holds half waves: one edge to a value, the first of them a rise", () => {
    expect(tapCommodoreFormat.toTransitions(c16([0x30, 0x30, 0x42, 0x42]), C16_PAL)).toEqual([
      { tState: 0x30 * 8, level: true },
      { tState: 0x30 * 16, level: false },
      { tState: 0x30 * 16 + 0x42 * 8, level: true },
      { tState: 0x30 * 16 + 0x42 * 16, level: false },
    ]);
  });

  it("holds an exact count after a zero, as version 1 does, for one half wave", () => {
    expect(tapCommodoreFormat.toTransitions(c16([0x00, 0x10, 0x27, 0x00, 0x30]), C16_PAL)).toEqual([
      { tState: 10_000, level: true },
      { tState: 10_000 + 0x30 * 8, level: false },
    ]);
  });
});

describe("the clock a TAP file's times are in", () => {
  // The platform and the video standard in the header say it (VICE's table).
  // A pair the reader did not know was taken for a PAL C64.
  const header = (platform: number, video: number) =>
    new Uint8Array([...[..."C64-TAPE-RAW"].map((ch) => ch.charCodeAt(0)), 1, platform, video, 0, 1, 0, 0, 0, 100]);
  /** How long a value of 100 lasts, in seconds, read at a clock of a million. */
  const seconds = (platform: number, video: number) => cycles(tapCommodoreFormat.toTransitions(header(platform, video), 1_000_000))[0]! / 1_000_000;

  it.each([
    ["a C64, PAL", 0, 0, 985_248],
    ["a C64, old NTSC", 0, 2, 1_022_730],
    ["a C64, PAL-N", 0, 3, 1_023_440],
    ["a VIC-20, PAL", 1, 0, 1_108_405],
    ["a C16, NTSC", 2, 1, 894_886],
    ["a PET", 3, 0, 1_000_000],
    ["a C5x0, NTSC", 4, 1, 1_022_730],
    ["a C6x0", 5, 0, 2_000_000],
  ])("is that of %s", (_name, platform, video, clock) => {
    expect(seconds(platform, video)).toBeCloseTo(800 / clock, 6);
  });

  it("is the platform's own PAL clock where the video standard is none it knows", () => {
    expect(seconds(1, 9)).toBeCloseTo(800 / 1_108_405, 6);
    expect(seconds(5, 9)).toBeCloseTo(800 / 2_000_000, 6);
  });
});

describe("the C64's tape encoding", () => {
  // At one T-state a microsecond, a cycle's length is its length in microseconds.
  const MICROSECONDS = 1_000_000;

  it("writes whole cycles of 352, 512 and 672 microseconds", () => {
    // Half of each was written: a tape twice too fast for a datasette.
    const written = cycles(c64Encode(new Uint8Array([0x00]), MICROSECONDS));

    expect([...new Set(written)].sort((a, b) => a - b)).toEqual([352, 512, 672]);
  });

  it("writes a byte as the KERNAL does: long and medium, the bits from the lowest, odd parity", () => {
    const written = cycles(c64Encode(new Uint8Array([0x00]), MICROSECONDS));
    const firstByte = written.slice(written.indexOf(672), written.indexOf(672) + 20);

    // The countdown's first byte, $89: bits 1,0,0,1,0,0,0,1 from the lowest, and three ones make the parity bit 0.
    const [short, medium, long] = [352, 512, 672];
    const one = [medium, short];
    const zero = [short, medium];
    expect(firstByte).toEqual([long, medium, ...one, ...zero, ...zero, ...one, ...zero, ...zero, ...zero, ...one, ...zero]);
  });

  it("rises half way through each cycle, so the datasette's falling edges are the cycles' ends", () => {
    const edges = c64Encode(new Uint8Array([0x00]), MICROSECONDS);

    expect(edges.slice(0, 4)).toEqual([
      { tState: 176, level: true },
      { tState: 352, level: false },
      { tState: 528, level: true },
      { tState: 704, level: false },
    ]);
  });
});
