/**
 * importFile's auto-detection path and the typed-parse-error narrowing.
 *
 * The reproducer for the silent fallback: a malformed Intel HEX file used to
 * fall through content detection and could import as raw binary garbage with
 * no error; the typed parse error - and the line number it carries - never
 * reached the caller.
 */
import {
  importFile,
  describeImportError,
  detectFormat,
  detectFormatFromExtension,
  getFormatInfo,
  parseImport,
  IMPORT_FORMATS,
} from "@/tools/binary-editor/lib/import/formats";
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
      ["hex-dump", "Hex Dump"],
    ]);
    expect(getFormatInfo("c-array")?.name).toBe("C/C++ Array");
  });
});

/*
 * xxd output, a monitor's listing and a bare list of bytes matched no
 * importer, and Auto-Detect brought each in as its own text.
 */
describe("hex dumps", () => {
  const XXD = "00000000: 4865 6c6c 6f                             Hello\n";

  it("are detected, after the formats that say more about themselves", () => {
    expect(detectFormat(XXD)).toBe("hex-dump");
    expect(detectFormat("FF00: A9 00\n")).toBe("hex-dump");
    expect(detectFormat("Hello, World!\n")).toBe("binary");
    // Each of these is all hex digits too, and is what it says it is.
    expect(detectFormat(":04000000DEADBEEFC4\n:00000001FF\n")).toBe("intel-hex");
    expect(detectFormat("S1070000DEADBEEFC0\nS9030000FC\n")).toBe("s-record");
  });

  it("import as the bytes they show, with the address they start at", () => {
    const result = parseImport("FF00: A9 00 8D 00 02\n", "auto", "woz.txt");

    expect(result).toMatchObject({ format: "hex-dump", fileName: "woz.txt", startAddress: 0xff00, endAddress: 0xff04, warnings: [] });
    expect(Array.from(result.data)).toEqual([0xa9, 0x00, 0x8d, 0x00, 0x02]);
    expect(Array.from(parseImport(XXD, "hex-dump").data)).toEqual([0x48, 0x65, 0x6c, 0x6c, 0x6f]);
  });

  it("are a format the import page and the file's extension can name", async () => {
    expect(getFormatInfo("hex-dump")).toMatchObject({ name: "Hex Dump" });
    expect(detectFormatFromExtension("rom.xxd")).toBe("hex-dump");
    const imported = await importFile(new File([XXD], "rom.xxd"));
    expect(Array.from(imported.data)).toEqual([0x48, 0x65, 0x6c, 0x6c, 0x6f]);
  });

  it("say which line is wrong, as the other text formats do", () => {
    const failure = (() => {
      try {
        parseImport("0000: 48 6\n", "hex-dump");
      } catch (error) {
        return error;
      }
    })();

    expect(describeImportError(failure)).toEqual({ message: "Hex dump parse error at line 1: '6' is not hex bytes", line: 1, content: "0000: 48 6" });
  });
});
