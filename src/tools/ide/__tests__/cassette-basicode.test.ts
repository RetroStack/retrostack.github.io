/**
 * A BASICODE tape, as the format is described (Wikipedia's BASICODE page,
 * fetched): each byte is a start bit, eight data bits from the lowest, and
 * two stop bits, and its highest bit is sent inverted, so that every ASCII
 * character goes out with it set. A block opens with 02H and closes with
 * 03H, and after that comes the XOR of all that went before. Five seconds
 * of 2400 Hz come first, and one second of it last.
 *
 * The encoding sent every byte as it stood: 02H, the text, 03H. A machine's
 * BASICODE loader looks for 82H.
 */
import { BASICODE_PARAMS, basicodeDecode, basicodeEncode } from "@/tools/ide/lib/core/emulator/cassette/encodings/basicode-encoding";
import { kcsDecode, kcsEncode } from "@/tools/ide/lib/core/emulator/cassette/encodings/kcs";

const CLOCK = 2_400_000;
const ascii = (text: string) => Uint8Array.from(text, (ch) => ch.charCodeAt(0));
const PROGRAM = ascii('1000 A=5:GOTO 20\r1010 PRINT "HI"\r');

/** The bytes as they are on the tape, before anything is made of them. */
const onTape = (data: Uint8Array) => [...kcsDecode(basicodeEncode(data, CLOCK), CLOCK, BASICODE_PARAMS)];

describe("a BASICODE tape that is written", () => {
  it("has every byte with its highest bit inverted: 82H, the text, 83H", () => {
    const tape = onTape(PROGRAM);

    expect(tape[0]).toBe(0x82);
    expect(tape.slice(1, 1 + PROGRAM.length)).toEqual([...PROGRAM].map((byte) => byte | 0x80));
    expect(tape[1 + PROGRAM.length]).toBe(0x83);
    expect(tape).toHaveLength(PROGRAM.length + 3);
  });

  it("ends with the XOR of every byte sent before it", () => {
    const tape = onTape(PROGRAM);

    expect(tape[tape.length - 1]).toBe(tape.slice(0, -1).reduce((sum, byte) => sum ^ byte, 0));
  });

  it("has five seconds of 2400 Hz before it and one second after", () => {
    const transitions = basicodeEncode(ascii("A"), CLOCK);
    const half = CLOCK / 2400 / 2;
    const lengths = transitions.map((transition, index) => transition.tState - (index === 0 ? 0 : transitions[index - 1]!.tState));
    const firstLong = lengths.findIndex((length) => length > half);
    const lastLong = lengths.length - 1 - [...lengths].reverse().findIndex((length) => length > half);
    const seconds = (from: number, to: number) => lengths.slice(from, to).reduce((sum, length) => sum + length, 0) / CLOCK;

    expect(seconds(0, firstLong)).toBeCloseTo(5, 2);
    // After the last 0 bit of the check byte come its remaining 1 bits and its stop bits, a few milliseconds, and then the tone.
    expect(seconds(lastLong + 1, lengths.length)).toBeGreaterThan(1);
    expect(seconds(lastLong + 1, lengths.length)).toBeLessThan(1.02);
  });
});

describe("a BASICODE tape that is read", () => {
  /** A tape as a machine writes one: the bytes given, framed and toned as BASICODE is. */
  const tapeOf = (bytes: number[]) => kcsEncode(Uint8Array.from(bytes), CLOCK, BASICODE_PARAMS);
  const sent = [...PROGRAM].map((byte) => byte | 0x80);
  const check = (bytes: number[]) => bytes.reduce((sum, byte) => sum ^ byte, 0);

  it("is the text between 82H and 83H, with the highest bit put back", () => {
    const block = [0x82, ...sent, 0x83];

    expect([...basicodeDecode(tapeOf([...block, check(block)]), CLOCK)]).toEqual([...PROGRAM]);
  });

  it("is read whatever comes before the 82H and after the check byte", () => {
    const block = [0x82, ...sent, 0x83];

    expect([...basicodeDecode(tapeOf([0xff, 0x80, ...block, check(block), 0xff]), CLOCK)]).toEqual([...PROGRAM]);
  });

  it("is still read where it was written the old way, with nothing inverted", () => {
    const block = [0x02, ...PROGRAM, 0x03];

    expect([...basicodeDecode(tapeOf([...block, check(block)]), CLOCK)]).toEqual([...PROGRAM]);
  });

  it("comes back from what this encoder wrote", () => {
    expect([...basicodeDecode(basicodeEncode(PROGRAM, CLOCK), CLOCK)]).toEqual([...PROGRAM]);
  });
});
