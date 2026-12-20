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
