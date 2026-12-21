/**
 * A COSMAC VIP tape, as the VIP's manual gives it (Appendix A): one cycle at
 * 2 kHz for a 0 and one at 0.8 kHz for a 1; four seconds of 0s to
 * synchronise on; and each byte a start bit that is a 1, eight data bits and
 * a parity bit that makes the count of 1s odd.
 *
 * The leader here was the 1's tone. A start bit that is a 1 cannot be told
 * from a leader of 1s: the decoder took the first 0 for the first byte's
 * second bit, and a tape whose first byte was 80H or more came back a bit
 * late, every byte of it. A leader of 0s ends at the first 1 there is.
 */
import { cosmacDecode, cosmacEncode } from "@/tools/ide/lib/core/emulator/cassette/encodings/cosmac-encoding";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

/** A clock that both tones divide: a 0 is a cycle of 1,000, a 1 a cycle of 2,500. */
const CLOCK = 2_000_000;
const ZERO = 500;
const ONE = 1250;

/** The cycles of a tape, as 0s and 1s: each is two half cycles of one length. */
function cyclesOf(transitions: Transition[]): number[] {
  const halves = transitions.slice(1).map((transition, index) => transition.tState - transitions[index]!.tState);
  const cycles: number[] = [];
  // The first half cycle is before the first transition, so each pair here is the end of one cycle and the start of the next.
  for (let i = 0; i < halves.length; i += 2) cycles.push(halves[i] === ONE ? 1 : 0);
  return cycles;
}

/** The manual's reader: the first 1 after the 0s is a start bit, and then ten bits to a byte. */
function vipRead(cycles: number[]): { bytes: number[]; parityHolds: boolean } {
  let at = cycles.indexOf(1);
  const bytes: number[] = [];
  let parityHolds = true;
  while (cycles[at] === 1 && at + 10 <= cycles.length) {
    const frame = cycles.slice(at + 1, at + 10);
    bytes.push(parseInt(frame.slice(0, 8).join(""), 2));
    if (frame.reduce((ones, bit) => ones + bit, 0) % 2 !== 1) parityHolds = false;
    at += 10;
  }
  return { bytes, parityHolds };
}

/** A tape with a leader of 1s, as this encoder used to write one. */
function tapeWithALeaderOfOnes(data: number[]): Transition[] {
  const cycles = new Array<number>(3200).fill(1);
  for (const byte of data) {
    const bits = [7, 6, 5, 4, 3, 2, 1, 0].map((bit) => (byte >> bit) & 1);
    cycles.push(1, ...bits, bits.reduce((ones, bit) => ones + bit, 0) % 2 === 0 ? 1 : 0);
  }
  cycles.push(...new Array<number>(10).fill(1));
  let tState = 0;
  let level = false;
  const transitions: Transition[] = [];
  for (const cycle of cycles) for (let half = 0; half < 2; half++) transitions.push({ tState: (tState += cycle ? ONE : ZERO), level: (level = !level) });
  return transitions;
}

describe("a tape written for a COSMAC VIP", () => {
  it("opens with four seconds of 0s, and its first 1 is the first byte's start bit", () => {
    const cycles = cyclesOf(cosmacEncode(Uint8Array.from([0xa2]), CLOCK));

    expect(cycles.indexOf(1)).toBeGreaterThanOrEqual(4 * 2000 - 1);
    expect(vipRead(cycles)).toEqual({ bytes: [0xa2], parityHolds: true });
  });

  it.each([
    ["80H", [0x80]],
    ["A2H and more", [0xa2, 0x00, 0xff, 0x12]],
    ["all its bits set", [0xff, 0xff, 0xff]],
    ["none of them set", [0x00, 0x00, 0x00]],
    ["a small first byte", [0x01, 0x80, 0x7f]],
  ])("is read back by the manual's rule when it begins with %s", (_name, data) => {
    expect(vipRead(cyclesOf(cosmacEncode(Uint8Array.from(data), CLOCK)))).toEqual({ bytes: data, parityHolds: true });
  });

  it.each([
    ["80H", [0x80]],
    ["A2H and more", [0xa2, 0x00, 0xff, 0x12]],
    ["all its bits set", [0xff, 0xff, 0xff]],
    ["none of them set", [0x00, 0x00, 0x00]],
    ["80H over and over, which was one bit away from 00H over and over", [0x80, 0x80, 0x80]],
  ])("comes back from the decoder when it begins with %s", (_name, data) => {
    expect([...cosmacDecode(cosmacEncode(Uint8Array.from(data), CLOCK), CLOCK)]).toEqual(data);
  });
});

describe("a tape this encoder wrote before, with its leader of 1s", () => {
  it("is still read, as far as it ever could be: one whose first byte is under 80H", () => {
    const data = [0x01, 0x0e, 0x80, 0xff, 0x55];

    expect([...cosmacDecode(tapeWithALeaderOfOnes(data), CLOCK)]).toEqual(data);
  });
});
