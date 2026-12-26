/**
 * The TRS-80's own tapes in the Tape Converter.
 *
 * A TRS-80 .cas file is the tape's bytes: a leader of zeros, the sync byte
 * A5, and the data. The converter had the codec for it, as an encoding to
 * decode a WAV with, and read no such file: it was "unrecognized", since
 * Atari and MSX tapes are .cas files too and say what they are in their
 * first bytes. And what a tape decoded to could be looked at, as a hex dump,
 * and not saved: a WAV could be made into another WAV and never into the
 * .cas an emulator loads.
 */
import { buildConversion, useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { detectAndParse, ensureFormatsRegistered } from "@/tools/ide/lib/tape-converter/convert";
import { getEncodingAdapter } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { cassetteFormatRegistry } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { transitionsToWav } from "@/tools/ide/lib/tape-converter/convert";

/** A Level II SYSTEM tape as its .cas file: 255 zeros, the sync byte, a header naming TEST, and a block of data. */
const DATA = [0x55, 0x54, 0x45, 0x53, 0x54, 0x20, 0x20, 0x3c, 0x04, 0x00, 0x70, 0xc9, 0x21, 0x00, 0x3c, 0x8e, 0x78, 0x00, 0x70];
const CAS = new Uint8Array([...new Array<number>(255).fill(0x00), 0xa5, ...DATA]);

const store = () => useTapeConverterStore.getState();

beforeEach(() => store().reset());

describe("a TRS-80 .cas file", () => {
  it("is read as what it is, and decoded at once, as a tape whose format says its encoding is", () => {
    store().openTape("game.cas", CAS);

    expect(store()).toMatchObject({ parseError: null, formatId: "cas-trs80", formatName: "CAS (TRS-80)", sourceEncodingId: "trs80-cas", parsedClockHz: 1_774_080 });
    // What follows the sync byte.
    expect([...store().decodedBytes!]).toEqual(DATA);
    expect(store().transitionCount).toBeGreaterThan(0);
  });

  it("is known by its leader and its sync byte, not by its name", () => {
    // The same bytes under a name that says nothing.
    const parsed = detectAndParse(CAS, "tape.dat");
    expect("error" in parsed ? parsed.error : parsed.formatId).toBe("cas-trs80");

    // A .cas with neither is no tape this converter knows, as before.
    const none = detectAndParse(new Uint8Array([0x10, 0x20, 0x30, 0x40]), "notes.cas");
    expect(none).toEqual({ error: expect.stringContaining("Unrecognized file format: notes.cas") });
  });

  it("leaves an Atari tape to its own reader", () => {
    // A FUJI chunk and nothing else: its reader takes it, and says it holds no audio.
    const fuji = new Uint8Array([0x46, 0x55, 0x4a, 0x49, 0x00, 0x00, 0x00, 0x00]);

    expect(detectAndParse(fuji, "tape.cas")).toEqual({ error: expect.stringContaining("CAS (Atari") });
  });

  it("is a format of the converter alone: the emulator's deck gives the file to the machine as it is", () => {
    ensureFormatsRegistered();

    // The deck's machine encodes a .cas itself, at its own speed. Were the format in the
    // registry the deck looks in, the deck would play this converter's 500 baud instead.
    expect(cassetteFormatRegistry.get("cas-trs80")).toBeUndefined();
    expect(cassetteFormatRegistry.detect(CAS, "game.cas", { strict: true })).toBeUndefined();
  });
});

describe("what a tape decoded to, as a file", () => {
  it("comes back from a WAV as the .cas it was made from, byte for byte", () => {
    store().openTape("game.cas", CAS);
    const wav = buildConversion(store(), "direct-wav");
    if ("error" in wav) throw new Error(wav.error);

    // The WAV is audio: it says nothing of its encoding, and the user chooses.
    store().openTape("game.wav", wav.bytes);
    expect(store()).toMatchObject({ formatId: "wav", sourceEncodingId: null });
    store().setSourceEncoding("trs80-cas");

    const cas = buildConversion(store(), "raw-trs80-cas");
    expect(cas).toEqual({ bytes: CAS, filename: "game.cas" });
  });

  it("is a .cas with its leader and sync byte for a TRS-80 tape, and the bytes as they are for any other", () => {
    const kcs = getEncodingAdapter("kcs")!;
    const payload = new Uint8Array([1, 2, 3, 0xff, 0x00, 0x7f]);
    store().openTape("data.wav", transitionsToWav(kcs.encode(payload, kcs.referenceClockHz), kcs.referenceClockHz));
    store().setSourceEncoding("kcs");

    expect(buildConversion(store(), "raw-kcs")).toEqual({ bytes: payload, filename: "data.bin" });
  });

  it("is refused when nothing was decoded, or what was decoded is no bytes at all", () => {
    store().openTape("game.cas", CAS);
    store().setSourceEncoding(null);
    expect(buildConversion(store(), "raw-trs80-cas")).toEqual({ error: "No decoded data to save" });

    // A TRS-80 tape read as KCS decodes to nothing.
    store().setSourceEncoding("kcs");
    if (store().decodedBytes?.length === 0) expect(buildConversion(store(), "raw-kcs")).toEqual({ error: "No decoded data to save" });
  });

  it("is noted with the other conversions when it is made: its name and its size", () => {
    store().openTape("game.cas", CAS);

    store().runConversion("raw-trs80-cas");

    expect(store().conversionCache.get("raw-trs80-cas")).toEqual({ filename: "game.cas", size: CAS.length });
  });
});
