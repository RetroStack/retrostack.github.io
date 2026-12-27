/**
 * What a tape's own checks say of it, as the Tape Converter keeps it beside
 * the bytes it decoded.
 */
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { c64Encode } from "@/tools/ide/lib/core/emulator/cassette/encodings/c64-encoding";
import { decodeTape } from "@/tools/ide/lib/tape-converter/convert";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

const store = () => useTapeConverterStore.getState();
/** A Spectrum .tap of one data block: its length, the flag FF, three bytes and the checksum. */
const spectrumTap = (checksum: number) => Uint8Array.from([5, 0, 0xff, 0x10, 0x20, 0x30, checksum]);
const FAILS = "Block 1 of 1 fails its checksum: the tape has 00 where the block's bytes make FF.";

beforeEach(() => store().reset());

describe("a tape opened in the converter", () => {
  it("has nothing said of it where its checksum holds", () => {
    store().openTape("sound.tap", spectrumTap(0xff));

    expect(store()).toMatchObject({ sourceEncodingId: "zx-spectrum", decodeError: null, decodeProblems: [] });
    expect([...store().decodedBytes!]).toEqual([0x10, 0x20, 0x30]);
  });

  it("is decoded all the same where it does not, with what failed beside the bytes", () => {
    store().openTape("damaged.tap", spectrumTap(0x00));

    expect(store().decodeProblems).toEqual([FAILS]);
    expect([...store().decodedBytes!]).toEqual([0x10, 0x20, 0x30]);
  });

  it("says nothing of a tape that is decoded with no encoding, or closed", () => {
    store().openTape("damaged.tap", spectrumTap(0x00));

    store().setSourceEncoding(null);
    expect(store().decodeProblems).toEqual([]);

    store().setSourceEncoding("zx-spectrum");
    expect(store().decodeProblems).toEqual([FAILS]);

    store().reset();
    expect(store().decodeProblems).toEqual([]);
  });

  it("says nothing left over from the tape before", () => {
    store().openTape("damaged.tap", spectrumTap(0x00));
    store().openTape("sound.tap", spectrumTap(0xff));

    expect(store().decodeProblems).toEqual([]);
  });
});

describe("decodeTape", () => {
  const clockHz = 985_248;
  const data = Uint8Array.from({ length: 40 }, (_, i) => (i * 3 + 1) & 0xff);
  /** A Commodore tape with one bit of its first copy turned over: the pair of pulses changed about. */
  const damaged = (): Transition[] => {
    const tape = c64Encode(data, clockHz);
    const at = (Math.round(3_500_000 / 352) + 9 * 20 + 2) * 2;
    const lengths = tape.map((edge, i) => edge.tState - (i === 0 ? 0 : tape[i - 1]!.tState));
    const [a1, a2, b1, b2] = lengths.slice(at, at + 4) as [number, number, number, number];
    lengths.splice(at, 4, b1, b2, a1, a2);
    let tState = 0;
    return lengths.map((length, i) => ({ tState: (tState += length), level: i % 2 === 0 ? tape[0]!.level : !tape[0]!.level }));
  };

  it("mends a Commodore tape from its second copy, and says it did", () => {
    const decoded = decodeTape(damaged(), "c64", clockHz);

    expect(decoded).toEqual({ bytes: data, problems: ["1 byte failed its parity check in the first copy and was taken from the second (the first at offset 0)."] });
  });

  it("gives an encoding with nothing to check by its bytes and no problems", () => {
    const decoded = decodeTape(c64Encode(data, clockHz), "kcs", clockHz);

    expect(decoded).toMatchObject({ problems: [] });
  });

  it("says an encoding is unknown, as before", () => {
    expect(decodeTape([], "nope", clockHz)).toEqual({ error: "Unknown encoding: nope" });
  });
});
