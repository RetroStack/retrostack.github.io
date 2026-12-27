/**
 * A Coleco Adam data pack in the Tape Converter.
 *
 * A .ddp is no recording: it is the pack's 256 blocks of 1,024 bytes, as the
 * drive hands them over. The converter makes a signal of it to draw and to
 * save as audio, and that signal is the converter's own, which no encoding
 * here reads. So the pack opened with a waveform and nothing else: no Hex
 * Dump, nothing to re-encode, though the bytes were the file itself.
 */
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { heldData } from "@/tools/ide/lib/tape-converter/convert";

const BLOCK = 1024;
/** A pack with each block full of its own number. */
function pack(): Uint8Array {
  const image = new Uint8Array(256 * BLOCK);
  for (let block = 0; block < 256; block++) image.fill(block, block * BLOCK, (block + 1) * BLOCK);
  return image;
}
const store = () => useTapeConverterStore.getState();

describe("heldData", () => {
  it("is the file itself for a data pack, which is its data", () => {
    const image = pack();

    expect(heldData("ddp", image)).toBe(image);
  });

  it("is nothing for a recording, which an encoding has to read", () => {
    for (const format of ["wav", "csw", "tzx", "tap-spectrum", "cas-trs80", "uef"]) {
      expect([format, heldData(format, new Uint8Array(8))]).toEqual([format, null]);
    }
  });

  it("is nothing where there is no file or no format", () => {
    expect(heldData("ddp", null)).toBeNull();
    expect(heldData(null, pack())).toBeNull();
  });
});

describe("a data pack opened in the converter", () => {
  // One pack, opened once: its signal is some five million changes.
  const image = pack();
  beforeAll(() => {
    store().reset();
    store().openTape("games.ddp", image);
  });
  afterAll(() => store().reset());

  it("is known for what it is, with a signal to draw", () => {
    expect(store()).toMatchObject({ formatId: "ddp", parseError: null, sourceEncodingId: null });
    expect(store().transitionCount).toBeGreaterThan(0);
  });

  it("shows its bytes with no encoding chosen: all 262,144 of them, as they are in the file", () => {
    const decoded = store().decodedBytes!;

    expect(decoded).toHaveLength(256 * BLOCK);
    expect([decoded[0], decoded[BLOCK], decoded[255 * BLOCK], decoded[256 * BLOCK - 1]]).toEqual([0, 1, 255, 255]);
    expect(store()).toMatchObject({ decodeError: null, decodeProblems: [] });
  });

  it("is not looked through for a BASIC program: it is a whole volume, and no lister here is the Adam's", () => {
    expect(store()).toMatchObject({ basicListing: null, basicVariant: null });
  });

  it("shows them again when the encoding is put back to none", () => {
    useTapeConverterStore.setState({ sourceEncodingId: "kcs", decodedBytes: null });

    store().setSourceEncoding(null);

    expect(store().sourceEncodingId).toBeNull();
    expect(store().decodedBytes).toHaveLength(256 * BLOCK);
  });
});

describe("a recording opened in the converter", () => {
  it("still shows nothing until an encoding is chosen, and nothing again when it is put back to none", () => {
    store().reset();
    // A WAV of a second of nothing but one cycle: a recording of something, in no encoding the file names.
    const wav = new Uint8Array(44 + 200);
    const view = new DataView(wav.buffer);
    [..."RIFF"].forEach((ch, i) => (wav[i] = ch.charCodeAt(0)));
    view.setUint32(4, 36 + 200, true);
    [..."WAVEfmt "].forEach((ch, i) => (wav[8 + i] = ch.charCodeAt(0)));
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 44100, true);
    view.setUint32(28, 44100, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    [..."data"].forEach((ch, i) => (wav[36 + i] = ch.charCodeAt(0)));
    view.setUint32(40, 200, true);
    for (let i = 0; i < 200; i++) wav[44 + i] = Math.floor(i / 10) % 2 === 0 ? 0xe0 : 0x20;

    store().openTape("sound.wav", wav);
    expect(store()).toMatchObject({ formatId: "wav", sourceEncodingId: null, decodedBytes: null });

    store().setSourceEncoding(null);
    expect(store().decodedBytes).toBeNull();
    store().reset();
  });
});
