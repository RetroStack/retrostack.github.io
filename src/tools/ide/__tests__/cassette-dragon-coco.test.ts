/**
 * A Dragon or Color Computer tape, as MAME's coco_cas and its cassette
 * modulation write one (both fetched): a bit is one cycle, of 1200 Hz for a
 * 0 and of 2400 Hz for a 1; a byte is its eight bits from the lowest, with
 * nothing before or after them; and what is on the tape is 128 bytes of 55H,
 * then 55H 3CH, and then the block. A reader finds the 3CH in the stream of
 * bits, at whatever bit it falls.
 *
 * The encoding here was the Kansas City one under another name: two cycles
 * to a 1, a start bit and a stop bit round every byte, the highest bit
 * first, and five seconds of the 1's tone for a leader. Its own header
 * described the format it did not write.
 */
import { dragonCocoDecode, dragonCocoEncode } from "@/tools/ide/lib/core/emulator/cassette/encodings/dragon-coco-encoding";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

/** A clock both tones divide: half a cycle of 2400 Hz is 500, of 1200 Hz 1000. */
const CLOCK = 2_400_000;
const ONE = 500;
const ZERO = 1000;

/** The bits of a tape, a cycle to a bit: by the half cycle that ends each one. */
function bitsOf(transitions: Transition[]): number[] {
  const halves = transitions.map((transition, index) => transition.tState - (index === 0 ? 0 : transitions[index - 1]!.tState));
  const bits: number[] = [];
  for (let i = 0; i + 1 < halves.length; i += 2) {
    expect(halves[i]).toBe(halves[i + 1]);
    bits.push(halves[i] === ONE ? 1 : 0);
  }
  return bits;
}
/** Bytes from bits, the lowest bit of each first. */
const bytesOf = (bits: number[]) => {
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((byte, bit, n) => byte | (bit << n), 0));
  return bytes;
};
/** A tape from bytes, as the machine writes them, after some half cycles that are not part of it. */
function tape(bytes: number[], strayHalfCycles = 0): Transition[] {
  const halves = new Array<number>(strayHalfCycles).fill(ONE);
  for (const byte of bytes) for (let bit = 0; bit < 8; bit++) halves.push(...((byte >> bit) & 1 ? [ONE, ONE] : [ZERO, ZERO]));
  halves.push(ONE, ONE);
  let tState = 0;
  let level = false;
  return halves.map((half) => ({ tState: (tState += half), level: (level = !level) }));
}

/** A data block: type 01H, its length, its bytes, and the sum of all of those. */
const BLOCK = [0x01, 0x04, 0x1e, 0x07, 0x00, 0x0a, 0x34];

describe("a tape written for a Dragon or a CoCo", () => {
  it("is 128 bytes of 55H, a 3CH, and the bytes it was given, with nothing round them", () => {
    const bytes = bytesOf(bitsOf(dragonCocoEncode(Uint8Array.from(BLOCK), CLOCK)));

    expect(bytes.slice(0, 128)).toEqual(new Array(128).fill(0x55));
    expect(bytes.slice(128, 129 + BLOCK.length)).toEqual([0x3c, ...BLOCK]);
  });

  it("is a cycle to a bit: 2400 Hz for a 1 and 1200 Hz for a 0", () => {
    const transitions = dragonCocoEncode(Uint8Array.from([0x0f]), CLOCK);
    const halves = transitions.map((transition, index) => transition.tState - (index === 0 ? 0 : transitions[index - 1]!.tState));
    // After the 129 bytes before it: 0FH from its lowest bit is four 1s and four 0s.
    const data = halves.slice(129 * 16, 130 * 16);

    expect(data).toEqual([...new Array(8).fill(ONE), ...new Array(8).fill(ZERO)]);
  });
});

describe("a tape a Dragon or a CoCo wrote", () => {
  const LEADER = new Array<number>(128).fill(0x55);

  it("is read from the byte after its 3CH", () => {
    expect([...dragonCocoDecode(tape([...LEADER, 0x3c, ...BLOCK]), CLOCK)]).toEqual(BLOCK);
  });

  it.each([1, 2, 3, 4, 5, 7, 9])("is read with %i half cycles of something else before it: the 3CH is found at whatever bit it falls", (stray) => {
    expect([...dragonCocoDecode(tape([...LEADER, 0x3c, ...BLOCK], stray), CLOCK)]).toEqual(BLOCK);
  });

  it("is read with a short leader, as a tape that was started late has", () => {
    expect([...dragonCocoDecode(tape([0x55, 0x55, 0x55, 0x3c, ...BLOCK]), CLOCK)]).toEqual(BLOCK);
  });

  it("comes back from what this encoder wrote, 3CH and 55H among its bytes", () => {
    const data = [0x3c, 0x55, 0x00, 0xff, 0x80, 0x01, 0x3c];

    expect([...dragonCocoDecode(dragonCocoEncode(Uint8Array.from(data), CLOCK), CLOCK)]).toEqual(data);
  });

  it("is nothing where there is no 3CH", () => {
    expect([...dragonCocoDecode(tape(LEADER), CLOCK)]).toEqual([]);
  });
});
