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

  // The text was told by its length alone, and a third byte is as long as the text beside two.
  it("does not take bytes set two spaces apart for the text beside the ones before them", () => {
    expect(Array.from(parseHexDump("0000: AA  BB  CC").data)).toEqual([0xaa, 0xbb, 0xcc]);
    expect(Array.from(parseHexDump("0000: 41  20  20").data)).toEqual([0x41, 0x20, 0x20]);
    expect(Array.from(parseHexDump("0000: 00  01  02  03  04  05  06  07").data)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("takes for the text only what the bytes before it spell, a full stop for each that cannot be printed", () => {
    // "41" is what the bytes 34 31 spell: this is xxd's row for them.
    expect(Array.from(parseHexDump("00000000: 3431  41").data)).toEqual([0x34, 0x31]);
    expect(Array.from(parseHexDump("00000000: 00ff 4142  ..AB").data)).toEqual([0x00, 0xff, 0x41, 0x42]);
    // Not what they spell, and not hex bytes either.
    expect(() => parseHexDump("00000000: 00ff 4142  ..AZ")).toThrow("Hex dump parse error at line 1: '..AZ' is not hex bytes");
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

/*
 * A row's text was looked for after every gap by reading the row again from
 * its start: a long row cost the square of its length, on the page's thread,
 * and Auto-Detect asks every text file whether it is a hex dump.
 */
describe("what a long row costs", () => {
  // Each of these took seconds to minutes. The limits are generous: one pass takes a few milliseconds.
  const within = (milliseconds: number, work: () => void) => {
    const started = performance.now();
    work();
    expect(performance.now() - started).toBeLessThan(milliseconds);
  };

  it("is one pass for a row of 20,000 bytes set two spaces apart", () => {
    const row = `0000: ${"AA  ".repeat(20_000)}`;

    within(500, () => expect(parseHexDump(row).data).toHaveLength(20_000));
    within(500, () => expect(isHexDump(row)).toBe(true));
  });

  it("is one pass for a row made to look, at every gap, like bytes with their text", () => {
    // The first bytes spell "20  20  ...", which is also how the row goes on: each gap's text matches for a long way.
    const spelled = "32  30  20  20  ".repeat(2_000);
    const row = `0000: ${spelled}21  ${"20  ".repeat(12_000)}`.trimEnd();

    within(500, () => expect(parseHexDump(row).data).toHaveLength(8_000 + 1 + 12_000));
  });

  it("names a group that is not hex bytes by its start, however long it is", () => {
    const row = `0000: ${"G".repeat(2_000_000)}`;

    within(500, () => expect(() => parseHexDump(row)).toThrow(`Hex dump parse error at line 1: '${"G".repeat(24)}…' is not hex bytes`));
    within(500, () => expect(isHexDump(row)).toBe(false));
  });
});
