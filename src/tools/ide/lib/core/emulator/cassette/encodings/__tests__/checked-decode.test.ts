/**
 * What a tape's own checks say of it.
 *
 * Each of these recordings carries something to check it by: a checksum, a
 * parity bit on every byte, a second copy of every record. The decoders took
 * those off and never looked at them, so a damaged recording decoded as clean
 * data. They now say what failed, beside the bytes, and the two formats that
 * record everything twice are mended from the second copy.
 *
 * The bytes of a sound tape are what they were.
 */
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { halfPeriodTStates } from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";
import { spectrumEncode, spectrumEncodeBlock, spectrumDecode, spectrumDecodeChecked } from "@/tools/ide/lib/core/emulator/cassette/encodings/zx-spectrum-encoding";
import { apple2Encode, apple2Decode, apple2DecodeChecked, apple2Record } from "@/tools/ide/lib/core/emulator/cassette/encodings/apple2-encoding";
import { basicodeEncode, basicodeDecode, basicodeDecodeChecked, basicodeBlock } from "@/tools/ide/lib/core/emulator/cassette/encodings/basicode-encoding";
import { ti99Encode, ti99Decode, ti99DecodeChecked, ti99Records } from "@/tools/ide/lib/core/emulator/cassette/encodings/ti99-encoding";
import { c64Encode, c64Decode, c64DecodeChecked, c64Copies } from "@/tools/ide/lib/core/emulator/cassette/encodings/c64-encoding";
import { cosmacEncode, cosmacDecode, cosmacDecodeChecked } from "@/tools/ide/lib/core/emulator/cassette/encodings/cosmac-encoding";

const DATA = Uint8Array.from({ length: 100 }, (_, i) => (i * 7 + 1) & 0x7f);
const bytes = (decoded: Uint8Array) => [...decoded];

/** A tape as the lengths between its edges, and back: to cut a piece out of one and put another in. */
const lengths = (tape: Transition[]) => tape.map((edge, i) => edge.tState - (i === 0 ? 0 : tape[i - 1]!.tState));
const tapeOf = (durations: number[], firstLevel: boolean): Transition[] => {
  let at = 0;
  return durations.map((duration, i) => ({ tState: (at += duration), level: i % 2 === 0 ? firstLevel : !firstLevel }));
};

describe("a sound tape", () => {
  it.each([
    ["ZX Spectrum", spectrumEncode, spectrumDecode, spectrumDecodeChecked, 3_500_000],
    ["Apple II", apple2Encode, apple2Decode, apple2DecodeChecked, 1_020_484],
    ["BASICODE", basicodeEncode, basicodeDecode, basicodeDecodeChecked, 1_000_000],
    ["TI-99", ti99Encode, ti99Decode, ti99DecodeChecked, 3_000_000],
    ["Commodore", c64Encode, c64Decode, c64DecodeChecked, 985_248],
    ["COSMAC", cosmacEncode, cosmacDecode, cosmacDecodeChecked, 1_760_000],
  ] as const)("of the %s has nothing said of it, and the bytes it had", (_name, encode, decode, decodeChecked, clockHz) => {
    const tape = encode(DATA, clockHz);
    const checked = decodeChecked(tape, clockHz);

    expect(checked.problems).toEqual([]);
    expect(bytes(checked.bytes)).toEqual(bytes(decode(tape, clockHz)));
    expect(bytes(checked.bytes).slice(0, DATA.length)).toEqual(bytes(DATA));
  });
});

describe("a ZX Spectrum block", () => {
  it("is said to fail its checksum, by its number, with both values", () => {
    // A header that is sound and a data block whose last byte, its checksum, is wrong.
    const header = Uint8Array.from([0x00, 1, 2, 3, 0x00 ^ 1 ^ 2 ^ 3]);
    const data = Uint8Array.from([0xff, 0x10, 0x20, 0x30, 0x00]);
    const first = spectrumEncodeBlock(header, 3_500_000, 0, false);
    const second = spectrumEncodeBlock(data, 3_500_000, first.tState + 3_500_000, first.level);

    const checked = spectrumDecodeChecked([...first.transitions, ...second.transitions], 3_500_000);

    // FF ^ 10 ^ 20 ^ 30 is FF.
    expect(checked.problems).toEqual(["Block 2 of 2 fails its checksum: the tape has 00 where the block's bytes make FF."]);
    // What the block holds is given all the same.
    expect(bytes(checked.bytes)).toEqual([0x10, 0x20, 0x30]);
  });
});

describe("an Apple II record", () => {
  it("is checked against the byte after its last", () => {
    // FF ^ 01 ^ 02 ^ 04 is F8.
    expect(apple2Record(Uint8Array.from([1, 2, 4, 0xf8]))).toEqual({ bytes: Uint8Array.from([1, 2, 4]), problems: [] });
    expect(apple2Record(Uint8Array.from([1, 2, 5, 0xf8]))).toEqual({ bytes: Uint8Array.from([1, 2, 5]), problems: ["The record fails its checksum: the tape has F8 where its bytes make F9."] });
  });
});

describe("a BASICODE block", () => {
  // As the bytes are on a tape: bit 7 turned over. STX, "A", "B", ETX, and the XOR of those four.
  const block = [0x82, 0xc1, 0xc2, 0x83];
  const sum = block.reduce((xor, byte) => xor ^ byte, 0);

  it("is checked against the byte after its end mark", () => {
    expect(basicodeBlock(Uint8Array.from([...block, sum]))).toEqual({ bytes: Uint8Array.from([0x41, 0x42]), problems: [] });
    expect(basicodeBlock(Uint8Array.from([...block, sum ^ 0x01]))).toMatchObject({
      bytes: Uint8Array.from([0x41, 0x42]),
      problems: [`The block fails its checksum: the tape has ${(sum ^ 1).toString(16).toUpperCase().padStart(2, "0")} where its bytes make ${sum.toString(16).toUpperCase().padStart(2, "0")}.`],
    });
  });

  it("is said to be unchecked where the tape stops before the checksum", () => {
    expect(basicodeBlock(Uint8Array.from(block)).problems).toEqual(["The tape ends before the block's checksum, so the block could not be checked."]);
    expect(basicodeBlock(Uint8Array.from(block.slice(0, 3))).problems).toEqual(["The tape ends before the block's checksum, so the block could not be checked."]);
  });
});

describe("a TI-99 record, which is on the tape twice", () => {
  const record = (fill: number) => Uint8Array.from({ length: 64 }, (_, i) => (fill + i) & 0xff);
  const withSum = (data: Uint8Array) => [...data, data.reduce((sum, byte) => (sum + byte) & 0xff, 0)];
  const twice = (data: Uint8Array) => [...withSum(data), ...withSum(data)];

  it("is taken from its second copy where the first fails its checksum", () => {
    const first = twice(record(1));
    const second = twice(record(9));
    second[5] ^= 0x40; // the first copy of the second record, damaged

    const checked = ti99Records(Uint8Array.from([...first, ...second]));

    expect(bytes(checked.bytes)).toEqual([...record(1), ...record(9)]);
    expect(checked.problems).toEqual(["1 record was damaged in its first copy and was taken from its second (the first is record 2)."]);
  });

  it("is given as its first copy has it where both fail, and said to be damaged", () => {
    const pair = twice(record(1));
    pair[5] ^= 0x40;
    pair[65 + 7] ^= 0x01;

    const checked = ti99Records(Uint8Array.from(pair));

    expect(checked.bytes[5]).toBe(record(1)[5]! ^ 0x40);
    expect(checked.problems).toEqual(["1 record is damaged in both copies (the first is record 1): its bytes are as the first copy has them."]);
  });

  it("is mended on a tape, read from its edges", () => {
    const data = Uint8Array.from({ length: 100 }, (_, i) => (i + 1) & 0x7f);
    const clockHz = 3_000_000;
    const tape = ti99Encode(data, clockHz);
    // The first bit of the first record's first copy is a 0: eight long half cycles, after
    // a lead-in of 768 zero bytes and the sync byte of eight 1s at sixteen short ones each.
    const firstBit = 768 * 8 * 8 + 8 * 16;
    const durations = lengths(tape);
    durations.splice(firstBit, 8, ...new Array<number>(16).fill(halfPeriodTStates(clockHz, 1379)));
    const damaged = tapeOf(durations, tape[0]!.level);

    // Unchecked, the damage is in the bytes.
    expect(ti99Decode(damaged, clockHz)[0]).toBe(0x81);

    const checked = ti99DecodeChecked(damaged, clockHz);
    expect(bytes(checked.bytes).slice(0, data.length)).toEqual(bytes(data));
    expect(checked.problems).toEqual(["1 record was damaged in its first copy and was taken from its second (the first is record 1)."]);
  });
});

describe("a Commodore tape, which has its data twice and a parity bit on every byte", () => {
  const sound = (values: number[]) => values.map((byte) => ({ byte, parityOk: true }));

  it("takes a byte that fails its parity from the second copy", () => {
    const first = sound([1, 2, 3, 4]);
    first[2] = { byte: 0x83, parityOk: false };

    expect(c64Copies(first, sound([1, 2, 3, 4]))).toEqual({
      bytes: Uint8Array.from([1, 2, 3, 4]),
      problems: ["1 byte failed its parity check in the first copy and was taken from the second (the first at offset 2)."],
    });
  });

  it("keeps the first copy's byte where both fail, and says so", () => {
    const first = sound([1, 2, 3]);
    const second = sound([1, 2, 3]);
    first[1] = { byte: 0x22, parityOk: false };
    second[1] = { byte: 0x42, parityOk: false };

    expect(c64Copies(first, second)).toEqual({ bytes: Uint8Array.from([1, 0x22, 3]), problems: ["1 byte fails its parity check in both copies (the first at offset 1)."] });
  });

  it("says a failed byte could not be mended where the tape has no second copy", () => {
    const first = sound([1, 2, 3]);
    first[0] = { byte: 0x81, parityOk: false };

    expect(c64Copies(first, null).problems).toEqual(["1 byte fails its parity check, and the tape has no second copy to take it from (the first at offset 0)."]);
  });

  it("says where two sound copies differ, and gives the first", () => {
    expect(c64Copies(sound([1, 2, 3]), sound([1, 9, 3]))).toEqual({ bytes: Uint8Array.from([1, 2, 3]), problems: ["The two copies differ at 1 byte that passes its parity check in both (the first at offset 1)."] });
    expect(c64Copies(sound([1, 2, 3]), sound([1, 2])).problems).toEqual(["The two copies are of different lengths: 3 bytes and 2."]);
  });

  it("is mended on a tape, read from its edges", () => {
    const clockHz = 985_248;
    const tape = c64Encode(DATA, clockHz);
    // The first copy: a leader of short pulses, nine sync bytes of twenty pulses each, and then
    // each byte's marker of two pulses before its bits. A pulse is two edges.
    const leader = Math.round(3_500_000 / 352);
    const bit0OfByte0 = (leader + 9 * 20 + 2) * 2;
    const durations = lengths(tape);
    // A bit is a pair of pulses, short then medium or medium then short: change them over.
    const [a1, a2, b1, b2] = durations.slice(bit0OfByte0, bit0OfByte0 + 4) as [number, number, number, number];
    durations.splice(bit0OfByte0, 4, b1, b2, a1, a2);
    const damaged = tapeOf(durations, tape[0]!.level);

    expect(c64Decode(damaged, clockHz)[0]).toBe(DATA[0]! ^ 0x01);

    const checked = c64DecodeChecked(damaged, clockHz);
    expect(bytes(checked.bytes)).toEqual(bytes(DATA));
    expect(checked.problems).toEqual(["1 byte failed its parity check in the first copy and was taken from the second (the first at offset 0)."]);
  });
});

describe("a COSMAC tape, with a parity bit on every byte", () => {
  it("says how many bytes fail it, and gives them as they were read", () => {
    const clockHz = 1_760_000;
    const tape = cosmacEncode(Uint8Array.from([0x01, 0x02, 0x03]), clockHz);
    // After a header of 8,000 cycles: a start bit, eight bits and a parity bit to a byte, a
    // cycle each. The last bit of the second byte, a 0, is made a 1: two half cycles of 800 Hz.
    const lastBitOfByte1 = (4 * 2000 + 10 + 8) * 2;
    const durations = lengths(tape);
    durations.splice(lastBitOfByte1, 2, halfPeriodTStates(clockHz, 800), halfPeriodTStates(clockHz, 800));

    const checked = cosmacDecodeChecked(tapeOf(durations, tape[0]!.level), clockHz);

    expect(bytes(checked.bytes)).toEqual([0x01, 0x03, 0x03]);
    expect(checked.problems).toEqual(["1 of 3 bytes fails its parity check (the first at offset 1)."]);
  });
});
