/*
 * A hex dump is a file's bytes written out to be read: `xxd`'s output, a
 * monitor's "FF00: A9 00" listing, or the bytes alone. None of the importers
 * read one, so it came in as its own text: the characters "4", "8", "6", "5".
 */
import { HexDumpParseError, isHexDump, parseHexDump } from "../hexDump";

const text = (bytes: Uint8Array) => String.fromCharCode(...bytes);

/** `xxd` as it prints by default: sixteen bytes to a row, in pairs, then the text. */
const XXD = [
  "00000000: 4865 6c6c 6f2c 2057 6f72 6c64 210a 4142  Hello, World!.AB",
  "00000010: 4344 2020                                CD  ",
].join("\n");

describe("parseHexDump", () => {
  it("reads xxd's rows as the bytes they show, and not the text beside them", () => {
    const result = parseHexDump(XXD);

    // "ABCD" beside the bytes is all hex digits, and is still not data.
    expect(text(result.data)).toBe("Hello, World!\nABCD  ");
    expect([result.startAddress, result.endAddress]).toEqual([0, 0x13]);
  });

  it("reads them when an editor has taken the spaces off the ends of the lines", () => {
    expect(text(parseHexDump(XXD.replace(/ +$/gm, "")).data)).toBe("Hello, World!\nABCD  ");
  });

  it("reads one byte to a group, and a row split in two halves", () => {
    const single = "00000000: 48 65 6c 6c 6f                                   Hello";
    const halves = "00000000: 48 65 6C 6C 6F 2C 20 57  6F 72 6C 64 21 0A        Hello, World!.";

    expect(text(parseHexDump(single).data)).toBe("Hello");
    expect(text(parseHexDump(halves).data)).toBe("Hello, World!\n");
  });

  it("puts a monitor's listing at the addresses it names", () => {
    const result = parseHexDump("FF00: A9 00 8D 00 02\nFF05: 60\n");

    expect(Array.from(result.data)).toEqual([0xa9, 0x00, 0x8d, 0x00, 0x02, 0x60]);
    expect([result.startAddress, result.endAddress]).toEqual([0xff00, 0xff05]);
  });

  it("takes an address written with a $ or 0x", () => {
    expect(parseHexDump("$C000: 4C 00 C0").startAddress).toBe(0xc000);
    expect(parseHexDump("0xC000: 4C 00 C0").startAddress).toBe(0xc000);
  });

  it("fills what lies between two addresses as an erased EPROM reads, and takes rows in any order", () => {
    const result = parseHexDump("0010: AA\n0000: 01 02\n");

    expect(result.startAddress).toBe(0);
    expect(Array.from(result.data.subarray(0, 3))).toEqual([0x01, 0x02, 0xff]);
    expect([result.data.length, result.data[0x10]]).toEqual([0x11, 0xaa]);
  });

  it("reads bytes alone, spaced or run together, as one run from no address", () => {
    const spaced = parseHexDump("A9 00 8D\n00 02 60\n");
    const plain = parseHexDump("48656c6c6f\n2c20\n");

    expect(Array.from(spaced.data)).toEqual([0xa9, 0x00, 0x8d, 0x00, 0x02, 0x60]);
    expect(spaced.startAddress).toBeUndefined();
    expect(text(plain.data)).toBe("Hello, ");
  });

  it("carries on from the last byte for a row with no address of its own", () => {
    const result = parseHexDump("C000: 01 02\n03 04\n");

    expect(Array.from(result.data)).toEqual([1, 2, 3, 4]);
  });

  it("passes over blank lines, and counts them when it names a line", () => {
    expect(Array.from(parseHexDump("\nAA\n\nBB\n").data)).toEqual([0xaa, 0xbb]);
    expect(() => parseHexDump("AA\n\nBB GG\n")).toThrow("Hex dump parse error at line 3: 'GG' is not hex bytes");
  });

  it("says which line is not a row of hex bytes, with the line", () => {
    const failure = (() => {
      try {
        parseHexDump("0000: 48 65\n0002: 6c 6 6f\n");
      } catch (error) {
        return error as HexDumpParseError;
      }
    })();

    expect(failure).toBeInstanceOf(HexDumpParseError);
    expect(failure).toMatchObject({ line: 2, content: "0002: 6c 6 6f", message: "Hex dump parse error at line 2: '6' is not hex bytes" });
  });

  it("refuses a dump with no bytes in it, and one whose addresses span more than the editor opens", () => {
    expect(() => parseHexDump("\n\n")).toThrow("Hex dump parse error: No bytes found");
    expect(() => parseHexDump("0000: AA\n")).not.toThrow();
    expect(() => parseHexDump("00000000: AA\n02000000: BB\n")).toThrow(/Data too large/);
  });
});

describe("isHexDump", () => {
  it("knows xxd's output, a monitor's listing and bytes alone", () => {
    expect(isHexDump(XXD)).toBe(true);
    expect(isHexDump("FF00: A9 00\n")).toBe(true);
    expect(isHexDump("A9 00 8D\n")).toBe(true);
  });

  it("does not take other text for one", () => {
    expect(isHexDump("Hello, World!\n")).toBe(false);
    expect(isHexDump("")).toBe(false);
    // One line that is not a row of bytes is enough.
    expect(isHexDump("A9 00\nsee the manual\n")).toBe(false);
    // An Intel HEX record starts with the colon, not with an address.
    expect(isHexDump(":04000000DEADBEEFC4\n")).toBe(false);
  });
});
