/**
 * importFile's auto-detection path and the typed-parse-error narrowing.
 *
 * The reproducer for the silent fallback: a malformed Intel HEX file used to
 * fall through content detection and could import as raw binary garbage with
 * no error; the typed parse error - and the line number it carries - never
 * reached the caller.
 */
import { importFile, describeImportError, getFormatInfo, IMPORT_FORMATS } from "@/tools/binary-editor/lib/import/formats";
import { IntelHexParseError } from "@/tools/binary-editor/lib/import/intelHex";
import { SRecordParseError } from "@/tools/binary-editor/lib/import/sRecord";

function makeFile(name: string, content: string): File {
  return new File([content], name);
}

// File.arrayBuffer is missing from jsdom's File; give it a working one.
beforeAll(() => {
  if (typeof File.prototype.arrayBuffer !== "function") {
    File.prototype.arrayBuffer = function (this: File) {
      return new Promise<ArrayBuffer>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.readAsArrayBuffer(this);
      });
    };
  }
});

describe("importFile auto detection", () => {
  it("propagates the typed parse error for a malformed file of the extension's format", async () => {
    // Valid start code, garbage record - fails at line 2 with the EOF record missing
    const file = makeFile("rom.hex", ":0200000001FE\n:zz\n");

    await expect(importFile(file, "auto")).rejects.toBeInstanceOf(IntelHexParseError);
    const error = await importFile(file, "auto").catch((e) => e);
    expect(error.line).toBeGreaterThan(0);
    expect(String(error.message)).toContain("line");
  });

  it("does not import a malformed text format as raw binary", async () => {
    const file = makeFile("rom.srec", "S1130000FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFXX\n");

    await expect(importFile(file, "auto")).rejects.toBeInstanceOf(SRecordParseError);
  });

  it("rescues a file whose extension is wrong but whose content is another text format", async () => {
    // S-Record content in a .hex file: S0 header + S1 data (bytes 01 02) + S9 terminator
    const srec = "S00600004844521B\nS10500000102F7\nS9030000FC\n";
    const file = makeFile("rom.hex", srec);

    const result = await importFile(file, "auto");
    expect(result.format).toBe("s-record");
    expect(Array.from(result.data)).toEqual([1, 2]);
  });

  it("still imports valid files of the extension's format", async () => {
    // One data byte 0xAB at address 0, then EOF
    const hex = ":01000000AB54\n:00000001FF\n";
    const file = makeFile("rom.hex", hex);

    const result = await importFile(file, "auto");
    expect(result.format).toBe("intel-hex");
    expect(Array.from(result.data)).toEqual([0xab]);
  });
});

describe("describeImportError", () => {
  it("narrows typed parse errors to their line and content", () => {
    const info = describeImportError(new IntelHexParseError("Invalid record", 12, ":zz"));
    expect(info.message).toContain("line 12");
    expect(info.line).toBe(12);
    expect(info.content).toBe(":zz");
  });

  it("gives no line for an error about the file as a whole", () => {
    const info = describeImportError(new SRecordParseError("Empty file"));

    expect(info.message).toBe("S-Record parse error: Empty file");
    expect(info.line).toBeUndefined();
  });

  it("passes plain errors through as message only", () => {
    const info = describeImportError(new Error("boom"));
    expect(info).toEqual({ message: "boom" });
  });

  it("gives non-errors a generic message", () => {
    expect(describeImportError("nope")).toEqual({ message: "Failed to parse file" });
  });
});

/*
 * The import page drew its cards from a list of its own, and named the format
 * it expected from this one. The two disagreed: under the card "C/C++ Array"
 * the page said "Expected format: C/C++ Header".
 */
describe("the names of the import formats", () => {
  it("are the ones the import page's cards carry", () => {
    expect(IMPORT_FORMATS.map((format) => [format.id, format.name])).toEqual([
      ["auto", "Auto-Detect"],
      ["binary", "Binary File"],
      ["intel-hex", "Intel HEX"],
      ["s-record", "Motorola S-Record"],
      ["c-array", "C/C++ Array"],
      ["assembly", "Assembly Data"],
    ]);
    expect(getFormatInfo("c-array")?.name).toBe("C/C++ Array");
  });
});
