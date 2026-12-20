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

import { cswFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/csw";
import { tzxFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/tzx";
import { uefFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/uef";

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
