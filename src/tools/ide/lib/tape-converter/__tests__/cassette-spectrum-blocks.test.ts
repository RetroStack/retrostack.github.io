/**
 * A Spectrum tape of more than one block, decoded back to bytes.
 *
 * What SAVE writes is two blocks: a header of seventeen bytes, a pause, and
 * the program. Each has its own pilot tone and sync. The decoder found the
 * first pilot and took every pulse after it for data, in pairs: the header
 * came out, then a bit for the pause, some two hundred FFs for the second
 * pilot, and the program itself one pulse out of step. The Tape Converter's
 * hex view and BASIC listing showed a header followed by garbage for every
 * ordinary .TAP and .TZX.
 */
import { spectrumDecode, spectrumDecodeBlocks, spectrumEncode } from "@/tools/ide/lib/core/emulator/cassette/encodings/zx-spectrum-encoding";
import { tapSpectrumFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/tap-spectrum";
import { tzxFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/tzx";
import { detectAndDetokenize } from "@/tools/ide/lib/tape-converter/basic-detokenizers";
import { decodeWithEncoding, detectAndParse, getImpliedEncoding } from "@/tools/ide/lib/tape-converter/convert";

const CLOCK = 3_500_000;
const u16 = (value: number) => [value & 0xff, value >> 8];
const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));

/** A block as it is on the tape: its flag, its bytes, and the XOR of them all. */
const block = (flag: number, payload: number[]) => [flag, ...payload, [flag, ...payload].reduce((sum, byte) => sum ^ byte, 0)];
/** The header SAVE writes before a program: type 0, a ten-letter name, and three lengths. */
const header = (name: string, length: number) => block(0x00, [0x00, ...ascii(name.padEnd(10)), ...u16(length), ...u16(10), ...u16(length)]);

/** 10 PRINT "HI" and 20 GO TO 10, as the Spectrum keeps a program. */
const PROGRAM = [
  0x00, 0x0a, ...u16(6), 0xf5, 0x22, ...ascii("HI"), 0x22, 0x0d,
  0x00, 0x14, ...u16(4), 0xec, ...ascii("10"), 0x0d,
];
const CODE = [0x3e, 0x02, 0xcd, 0x01, 0x16, 0xc9];

const tap = (...blocks: number[][]) => Uint8Array.from(blocks.flatMap((bytes) => [...u16(bytes.length), ...bytes]));
/** The same blocks as a TZX: each a standard-speed block with the pause after it in milliseconds. */
const tzx = (pause: number, ...blocks: number[][]) =>
  Uint8Array.from([...ascii("ZXTape!"), 0x1a, 1, 20, ...blocks.flatMap((bytes) => [0x10, ...u16(pause), ...u16(bytes.length), ...bytes])]);

const SAVED = [header("demo", PROGRAM.length), block(0xff, PROGRAM)];

describe("the blocks of a tape", () => {
  it("are each decoded from their own pilot and sync: a header and the program after it", () => {
    const blocks = spectrumDecodeBlocks(tapSpectrumFormat.toTransitions(tap(...SAVED), CLOCK), CLOCK);

    expect(blocks.map((bytes) => [...bytes])).toEqual(SAVED);
  });

  it("are found in a TZX the same way, with a pause between them or with none", () => {
    for (const pause of [1000, 0]) {
      const blocks = spectrumDecodeBlocks(tzxFormat.toTransitions(tzx(pause, ...SAVED), CLOCK), CLOCK);

      expect([pause, blocks.map((bytes) => [...bytes])]).toEqual([pause, SAVED]);
    }
  });

  it("are all found on a tape of several files", () => {
    const tape = [...SAVED, header("code", CODE.length), block(0xff, CODE)];

    expect(spectrumDecodeBlocks(tapSpectrumFormat.toTransitions(tap(...tape), CLOCK), CLOCK).map((bytes) => [...bytes])).toEqual(tape);
  });

  it("are found at a machine's own clock, not only the Spectrum's", () => {
    const clock = 1_774_080;

    expect(spectrumDecodeBlocks(tapSpectrumFormat.toTransitions(tap(...SAVED), clock), clock).map((bytes) => [...bytes])).toEqual(SAVED);
  });

  it("do not end at a run of ones, whose pulses are the nearest thing in a block to a pilot's", () => {
    const ones = block(0xff, new Array<number>(64).fill(0xff));

    expect(spectrumDecodeBlocks(tapSpectrumFormat.toTransitions(tap(ones), CLOCK), CLOCK).map((bytes) => [...bytes])).toEqual([ones]);
  });
});

describe("the bytes a tape decodes to", () => {
  it("are the program, where they were its header and then garbage", () => {
    const decoded = spectrumDecode(tapSpectrumFormat.toTransitions(tap(...SAVED), CLOCK), CLOCK);

    expect([...decoded]).toEqual(PROGRAM);
  });

  it("are every data block's bytes in order, on a tape of several files", () => {
    const tape = tap(...SAVED, header("code", CODE.length), block(0xff, CODE));

    expect([...spectrumDecode(tapSpectrumFormat.toTransitions(tape, CLOCK), CLOCK)]).toEqual([...PROGRAM, ...CODE]);
  });

  it("are a header's own bytes when a header is all the tape holds", () => {
    const only = header("demo", 0);

    expect([...spectrumDecode(tapSpectrumFormat.toTransitions(tap(only), CLOCK), CLOCK)]).toEqual(only.slice(1, -1));
  });

  it("are still what was encoded, for the one block the encoder writes", () => {
    const data = Uint8Array.from({ length: 300 }, (_, i) => (i * 7) & 0xff);

    expect([...spectrumDecode(spectrumEncode(data, CLOCK), CLOCK)]).toEqual([...data]);
  });

  it("are nothing for a signal with no pilot in it", () => {
    const noise = Array.from({ length: 200 }, (_, i) => ({ tState: (i + 1) * 855, level: i % 2 === 0 }));

    expect([...spectrumDecode(noise, CLOCK)]).toEqual([]);
  });
});

describe("a Spectrum tape in the Tape Converter", () => {
  it.each([
    ["demo.tap", tap(...SAVED)],
    ["demo.tzx", tzx(1000, ...SAVED)],
  ])("lists the program saved in %s", (name, file) => {
    const parsed = detectAndParse(file, name);
    if ("error" in parsed) throw new Error(parsed.error);
    const encoding = getImpliedEncoding(parsed.formatId)!;
    const decoded = decodeWithEncoding(parsed.transitions, encoding, parsed.clockHz);
    if (!(decoded instanceof Uint8Array)) throw new Error(decoded.error);

    expect(detectAndDetokenize(decoded, encoding)).toEqual({ name: "ZX Spectrum BASIC", listing: '10  PRINT "HI"\n20  GO TO 10' });
  });
});
