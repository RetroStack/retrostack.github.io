/**
 * An Apple II tape, as the Monitor ROM writes one and reads it back.
 *
 * From the ROM's own code (WRITE at FECDH, READ at FEFDH, HEADR at FCC9H):
 *
 * - HEADR writes half cycles of about 650 µs, A times 256 of them, and then
 *   one of about 200 µs and one of about 250: the sync bit. It leaves FFH
 *   in A, which is what WRITE's running EOR and READ's CHKSUM start from.
 * - WRBYTE shifts a byte out from its top bit, and a bit is two half cycles:
 *   about 250 µs each for a 0, about 500 for a 1.
 * - READ waits out 16H times 256 half cycles of its own, about 3.6 seconds,
 *   then looks for one short half cycle, skips the one after it, and reads
 *   bytes. The 16H is that count. It is not on the tape.
 *
 * The encoding here wrote 16H as a byte after the header, and started the
 * checksum at 0: a real machine read every byte seven bits late.
 */
import { apple2Decode, apple2Encode } from "@/tools/ide/lib/core/emulator/cassette/encodings/apple2-encoding";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

/** A clock of a million a second: a T-state is a microsecond. */
const CLOCK = 1_000_000;
const halfCycles = (transitions: Transition[]) => transitions.slice(1).map((transition, index) => transition.tState - transitions[index]!.tState);

/**
 * The Monitor's READ, on the lengths of a tape's half cycles: what it would
 * store, and whether the last byte it read is the checksum it had worked
 * out. Its two tests are counts of a 12 µs loop: a half cycle of 36 counts
 * or fewer is the sync's, and a whole cycle of more than 58 is a 1.
 */
function monitorRead(durations: number[], count: number): { bytes: number[]; checksumMatches: boolean } {
  let at = 0;
  // HEADR with 16H: 22 times 256 half cycles of 650 µs, with the tape running.
  for (let waited = 0; waited < 0x16 * 256 * 650; at++) waited += durations[at]!;
  // RD2: until a half cycle is short, and then one more.
  while (durations[at]! > 36 * 12) at++;
  at += 2;
  const readByte = () => {
    let byte = 0;
    for (let bit = 0; bit < 8; bit++, at += 2) byte = (byte << 1) | (durations[at]! + durations[at + 1]! > 58 * 12 ? 1 : 0);
    return byte;
  };
  const bytes: number[] = [];
  let checksum = 0xff;
  for (let i = 0; i < count; i++) {
    bytes.push(readByte());
    checksum ^= bytes[i]!;
  }
  return { bytes, checksumMatches: readByte() === checksum };
}

/** A tape as WRITE makes it, from its half cycles. */
function monitorWrite(data: number[], headerSeconds = 4): Transition[] {
  const lengths = new Array<number>(Math.round((headerSeconds * 1_000_000) / 650)).fill(650);
  lengths.push(200, 250);
  const checksum = data.reduce((sum, byte) => sum ^ byte, 0xff);
  for (const byte of [...data, checksum]) for (let bit = 7; bit >= 0; bit--) lengths.push(...((byte >> bit) & 1 ? [500, 500] : [250, 250]));
  let tState = 0;
  let level = false;
  const transitions: Transition[] = [{ tState, level }];
  for (const length of lengths) transitions.push({ tState: (tState += length), level: (level = !level) });
  return transitions;
}

const PROGRAM = [0xa9, 0x16, 0x8d, 0x00, 0x04, 0x60, 0xff, 0x00, 0x16];

describe("a tape written for an Apple II", () => {
  it("is one the Monitor's READ takes: every byte, and the checksum it expects", () => {
    const tape = halfCycles(apple2Encode(Uint8Array.from(PROGRAM), CLOCK));

    expect(monitorRead(tape, PROGRAM.length)).toEqual({ bytes: PROGRAM, checksumMatches: true });
  });

  it("goes from the header to the data by one short half cycle and one of a 0's, and no byte", () => {
    const tape = halfCycles(apple2Encode(Uint8Array.from([0xa5]), CLOCK));
    const sync = tape.findIndex((length) => length < 400);

    // A5H from its top bit, and then 5AH: FFH and A5H, exclusive-ored.
    const bits = (byte: number) => [7, 6, 5, 4, 3, 2, 1, 0].flatMap((bit) => ((byte >> bit) & 1 ? [500, 500] : [250, 250]));
    expect(tape.slice(sync - 2, sync + 2 + 32)).toEqual([649, 649, 200, 250, ...bits(0xa5), ...bits(0x5a)]);
  });
});

describe("a tape an Apple II wrote", () => {
  it("is read: the bytes between the sync bit and the checksum", () => {
    expect([...apple2Decode(monitorWrite(PROGRAM), CLOCK)]).toEqual(PROGRAM);
  });

  it("is read with a ten-second header too, which is what WRITE makes", () => {
    expect([...apple2Decode(monitorWrite([0x01, 0x02, 0x03], 10.6), CLOCK)]).toEqual([0x01, 0x02, 0x03]);
  });

  it("is not taken to begin at a 16H among its bytes", () => {
    // The decoder looked for the bits of 16H, wherever they first were.
    const data = [0x00, 0x16, 0x42, 0x16, 0x99];

    expect([...apple2Decode(monitorWrite(data), CLOCK)]).toEqual(data);
  });

  it("comes back from what this encoder wrote", () => {
    expect([...apple2Decode(apple2Encode(Uint8Array.from(PROGRAM), CLOCK), CLOCK)]).toEqual(PROGRAM);
  });
});
