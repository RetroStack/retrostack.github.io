/**
 * Where a tape's bits begin does not depend on how long its leader was.
 *
 * The FSK decoders took half cycles in fixed groups from the first one on:
 * four short ones for a 1, two long ones for a 0, and so on down the tape.
 * A leader that is not a whole number of groups, which is any real one, and
 * every group after it lay across two bits. The decoder also never sees the
 * tape's first half cycle, so a leader of whole cycles was one of those.
 *
 * Bits are now counted from runs: a run of one tone is as many bits as it is
 * long, and the count starts afresh at every change of tone.
 */
import { uefFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/uef";
import { getEncodingAdapter } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { decodeFskSerialBytes, measureHalfCycles } from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";
import { ti99Decode, ti99Encode } from "@/tools/ide/lib/core/emulator/cassette/encodings/ti99-encoding";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

const u16 = (value: number) => [value & 0xff, value >> 8];
const u32 = (value: number) => [...u16(value & 0xffff), ...u16(value >>> 16)];

describe("a UEF's data after its carrier", () => {
  const CLOCK = 2_400_000;
  const chunk = (id: number, ...body: number[]) => [...u16(id), ...u32(body.length), ...body];
  const uef = (...chunks: number[][]) => Uint8Array.from([...new TextEncoder().encode("UEF File!"), 0x00, 10, 0, ...chunks.flat()]);
  const bbc = getEncodingAdapter("bbc-micro")!;
  const DATA = [0x00, 0x2a, 0xff, 0x41];
  const decodedAfter = (carrierCycles: number) =>
    [...bbc.decode(uefFormat.toTransitions(uef(chunk(0x0110, ...u16(carrierCycles)), chunk(0x0100, ...DATA)), CLOCK), CLOCK)];

  it.each([1, 2, 3, 4, 5, 6, 7, 600, 601, 1499])("is the same data after a carrier of %i cycles", (cycles) => {
    expect(decodedAfter(cycles)).toEqual(DATA);
  });
});

describe("a serial frame after a leader", () => {
  // A 1 is two cycles of the high tone (four short half cycles), a 0 one of the low (two long).
  const SHORT = 500;
  const LONG = 1000;
  /** A tape of a leader's half cycles and then each byte: a 0 to start it, its bits from the lowest, two 1s to stop it. */
  function tape(leaderHalfCycles: number, bytes: number[]): number[] {
    const halves = new Array<number>(leaderHalfCycles).fill(SHORT);
    const bit = (one: boolean) => halves.push(...(one ? [SHORT, SHORT, SHORT, SHORT] : [LONG, LONG]));
    for (const byte of bytes) {
      bit(false);
      for (let i = 0; i < 8; i++) bit(((byte >> i) & 1) === 1);
      bit(true);
      bit(true);
    }
    return halves;
  }
  const decode = (halves: number[]) => [...decodeFskSerialBytes(halves, 750, 1, 2, { bitOrder: "lsb", startBits: 1, stopBits: 2, parity: "none" })];
  const DATA = [0x00, 0xa5, 0xff, 0x13];

  it.each([0, 1, 2, 3, 4, 5, 6, 7, 401, 402, 403])("is read the same after a leader of %i half cycles", (leader) => {
    expect(decode(tape(leader, DATA))).toEqual(DATA);
  });

  it("is not found in a silence between two blocks", () => {
    // One long stretch with no edge in it is no start bit: with the leader's
    // 1s after it, it made a byte of FFH that no block has.
    const first = tape(400, [0x11, 0x22]);
    const second = tape(400, [0x33]);

    expect(decode([...first, 1_000_000, ...second])).toEqual([0x11, 0x22, 0x33]);
  });

  it("is read through a half cycle the tape lost in the middle of a stop bit", () => {
    const halves = tape(400, DATA);
    // The last short half cycle before the second byte's start bit.
    const stop = halves.length - tape(0, DATA.slice(1)).length - 1;
    halves.splice(stop, 1);

    expect(decode(halves)).toEqual(DATA);
  });
});

describe("a TI-99 tape", () => {
  const CLOCK = 3_000_000;
  const DATA = Uint8Array.from({ length: 64 }, (_, index) => (index * 7 + 0x81) & 0xff);
  const whole = ti99Encode(DATA, CLOCK);

  it.each([1, 2, 3, 5, 9])("is read the same with %i half cycles of its lead-in gone", (lost) => {
    // What a recording that starts a moment late has.
    const late: Transition[] = whole.slice(lost);

    expect(measureHalfCycles(late).length).toBe(measureHalfCycles(whole).length - lost);
    expect([...ti99Decode(late, CLOCK)]).toEqual([...ti99Decode(whole, CLOCK)]);
    expect([...ti99Decode(late, CLOCK)].slice(0, 64)).toEqual([...DATA]);
  });
});
