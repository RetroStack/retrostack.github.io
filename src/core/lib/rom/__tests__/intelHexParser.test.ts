import { IntelHexParseError, parseIntelHex } from "../intelHexParser";

describe("parseIntelHex", () => {
  it("treats an extended linear address of 0x8000 and above as a positive address", () => {
    const hex = [":020000048000" + "7A", ":01000000AA55", ":00000001FF"].join("\n");
    const result = parseIntelHex(hex);

    expect(result.startAddress).toBe(0x80000000);
    expect(result.endAddress).toBe(0x80000000);
    expect(Array.from(result.data)).toEqual([0xaa]);
    expect(result.warnings).toEqual([]);
  });

  it("places data after an extended segment address", () => {
    const hex = [":020000021000" + "EC", ":01000000AA55", ":00000001FF"].join("\n");
    const result = parseIntelHex(hex);

    expect(result.startAddress).toBe(0x10000);
    expect(Array.from(result.data)).toEqual([0xaa]);
  });

  it("rejects an extended linear address record with the wrong length", () => {
    const hex = [":01000004807B", ":01000000AA55", ":00000001FF"].join("\n");

    expect(() => parseIntelHex(hex)).toThrow(/2 data bytes/);
  });
});

/*
 * The parser dropped blank lines before it counted, so the line it named was
 * short by every blank line above; it named "line 0" for what is wrong with
 * the file as a whole; and it wrote a checksum of 05 as "5".
 */
describe("what parseIntelHex says of a file it cannot read", () => {
  function refusal(content: string): IntelHexParseError {
    try {
      parseIntelHex(content);
    } catch (error) {
      return error as IntelHexParseError;
    }
    throw new Error("The file was read.");
  }

  it("counts lines as an editor does, blank ones included", () => {
    const error = refusal([":01000000AA55", "", "", ":01000000AA00", ":00000001FF"].join("\n"));

    expect(error.line).toBe(4);
    expect(error.message).toBe("Intel HEX parse error at line 4: Checksum mismatch: expected 55, got 00");
  });

  it("numbers an unknown record's warning the same way", () => {
    const result = parseIntelHex([":01000000AA55", "", ":00000007F9", ":00000001FF"].join("\n"));

    expect(result.warnings).toEqual(["Line 3: Unknown record type 7"]);
  });

  it("writes a checksum as the two digits the file has", () => {
    expect(refusal(":01000000FA0A\n:00000001FF").message).toBe("Intel HEX parse error at line 1: Checksum mismatch: expected 05, got 0A");
  });

  it("names no line for what is wrong with the file as a whole", () => {
    expect(refusal("").message).toBe("Intel HEX parse error: Empty file");
    expect(refusal("\n \n").line).toBeUndefined();
    expect(refusal(":00000001FF").message).toBe("Intel HEX parse error: No data records found");
  });

  it("reads a file with blank lines in it as it reads one without", () => {
    expect(Array.from(parseIntelHex([":01000000AA55", "", ":00000001FF", ""].join("\r\n")).data)).toEqual([0xaa]);
  });
});

describe("an Intel HEX file that spans more than the editor opens", () => {
  it("is refused with the limit the editor has and the span the file has", () => {
    // One byte at 0 and one 32 MB further on.
    const hex = [":01000000AA55", ":020000040200F8", ":01000000AA55", ":00000001FF"].join("\n");

    expect(() => parseIntelHex(hex)).toThrow("Intel HEX parse error: Data too large: 33,554,433 bytes is over the 16 MB limit");
  });

  it("is refused at the limit whoever reads it gives: a 64 KB machine takes no more than its memory", () => {
    // One byte at 0000 and one at 1:0000, the first address past 64 KB.
    const hex = [":01000000AA55", ":020000040001F9", ":01000000AA55", ":00000001FF"].join("\n");

    expect(() => parseIntelHex(hex, 0x10000)).toThrow("Intel HEX parse error: Data too large: 65,537 bytes is over the 64 KB limit");
    // The same file within a larger limit.
    expect(parseIntelHex(hex, 0x20000).data).toHaveLength(0x10001);
  });
});
