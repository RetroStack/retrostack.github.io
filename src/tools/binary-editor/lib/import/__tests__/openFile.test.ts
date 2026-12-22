/**
 * What Open File puts in the editor.
 *
 * The pickers offer .hex, .ihex, .srec and .s19 among the ROM extensions, and
 * handed whatever they were given to the editor as it was: an Intel HEX file
 * opened as its own text, ":10000000..." in ASCII, where the ROM it describes
 * was meant. Only the Import page decoded one.
 */
import { IntelHexParseError } from "@/tools/binary-editor/lib/import/intelHex";
import { bytesForEditor } from "@/tools/binary-editor/lib/import/openFile";

const text = (content: string) => new TextEncoder().encode(content);
const ROM = [0xde, 0xad, 0xbe, 0xef];
const HEX = ":04000000DEADBEEFC4\n:00000001FF\n";
const SREC = "S1070000DEADBEEFC0\nS9030000FC\n";

describe("bytesForEditor", () => {
  it("decodes an Intel HEX file to the bytes it describes", () => {
    const opened = bytesForEditor(text(HEX), "kernal.hex");

    expect(Array.from(opened.bytes)).toEqual(ROM);
    expect(opened.decodedFrom).toBe("intel-hex");
    expect(bytesForEditor(text(HEX), "KERNAL.IHEX").decodedFrom).toBe("intel-hex");
  });

  it("decodes an S-record file to the bytes it describes", () => {
    const opened = bytesForEditor(text(SREC), "kernal.s19");

    expect(Array.from(opened.bytes)).toEqual(ROM);
    expect(opened.decodedFrom).toBe("s-record");
    expect(bytesForEditor(text(SREC), "kernal.srec").decodedFrom).toBe("s-record");
  });

  it("goes by what the file holds when its name says the other format, or neither", () => {
    expect(bytesForEditor(text(SREC), "kernal.hex")).toMatchObject({ decodedFrom: "s-record" });
    expect(Array.from(bytesForEditor(text(HEX), "dump.bin").bytes)).toEqual(ROM);
  });

  it("leaves a ROM as it is, whatever it is called", () => {
    const raw = new Uint8Array([0x00, 0x3a, 0xff, 0x10]);

    expect(bytesForEditor(raw, "boot.rom")).toEqual({ bytes: raw });
    // A raw dump that happens to be named .hex is not text, so it is not Intel HEX.
    expect(bytesForEditor(raw, "boot.hex")).toEqual({ bytes: raw });
  });

  it("leaves other text as it is: source files are the Import page's to read", () => {
    const hello = text("HELLO WORLD");
    const source = text("const unsigned char rom[] = { 0xDE, 0xAD };\n");

    expect(bytesForEditor(hello, "notes.bin")).toEqual({ bytes: hello });
    expect(bytesForEditor(source, "rom.h")).toEqual({ bytes: source });
  });

  it("says what is wrong with a file named as Intel HEX that does not add up", () => {
    // The last byte of the first record is its checksum, and it is one off.
    const damaged = text(":04000000DEADBEEFC5\n:00000001FF\n");

    expect(() => bytesForEditor(damaged, "kernal.hex")).toThrow(IntelHexParseError);
  });

  it("opens a file as it is when it only looks like one and was not named as one", () => {
    const damaged = text(":04000000DEADBEEFC4\n:04000400DEADBEEF00\n");

    expect(bytesForEditor(damaged, "dump.bin")).toEqual({ bytes: damaged });
  });
});
