import {
  defaultAssemblyOptions,
  defaultCArrayOptions,
  defaultIntelHexOptions,
  defaultSRecordOptions,
  exportDocument,
  exportPreview,
  exportProblem,
  suggestedFilename,
  withFormatExtension,
  type ExportSettings,
} from "@/tools/binary-editor/lib/export/exportSettings";

const settings = (overrides: Partial<ExportSettings> = {}): ExportSettings => ({
  format: "binary",
  filename: "boot.bin",
  cArray: defaultCArrayOptions("boot"),
  assembly: defaultAssemblyOptions("boot"),
  intelHex: defaultIntelHexOptions(),
  sRecord: defaultSRecordOptions(),
  ...overrides,
});

describe("the Export page's starting options", () => {
  it("names the array and the label after the document, as an identifier", () => {
    expect(defaultCArrayOptions("Boot ROM v1.2").arrayName).toBe("Boot_ROM_v1_2");
    expect(defaultAssemblyOptions("").label).toBe("rom_data");
  });

  it("suggests the document's name without its extension", () => {
    expect(suggestedFilename("boot.rom")).toBe("boot");
    expect(suggestedFilename("boot")).toBe("boot");
  });
});

describe("withFormatExtension", () => {
  it("swaps an export extension for the chosen format's first", () => {
    expect(withFormatExtension("boot.bin", "intel-hex")).toBe("boot.hex");
    expect(withFormatExtension("boot.HEX", "c-array")).toBe("boot.h");
    expect(withFormatExtension("boot", "assembly")).toBe("boot.asm");
  });

  it("keeps any other extension as part of the name", () => {
    expect(withFormatExtension("boot.v2", "binary")).toBe("boot.v2.bin");
  });
});

describe("exportDocument", () => {
  const data = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);

  it("names the file from the field, with the format's own extension", () => {
    expect(exportDocument(data, settings({ filename: "boot.hex", format: "intel-hex" })).fileName).toBe("boot.hex");
    expect(exportDocument(data, settings({ format: "c-array" }), "clipboard").fileName).toBe("clipboard.h");
  });

  it("builds the format with its options", () => {
    const hex = exportDocument(data, settings({ format: "intel-hex", intelHex: { startAddress: 0x100, bytesPerLine: 2 } }));
    expect(hex.data).toBe(":02010000DEAD72\n:02010200BEEF4E\n:00000001FF\n");
    expect(exportDocument(data, settings()).data).toEqual(data);
  });
});

/*
 * An S-Record format the data does not fit. The page and the agent's tools ask
 * this before they build anything, so the reason is on the page and Export is
 * off, where a file with its second half written over its first used to come.
 */
describe("exportProblem", () => {
  const image = new Uint8Array(0x20000);

  it("leaves the S-Record format to the data until one is chosen", () => {
    expect(defaultSRecordOptions().format).toBeUndefined();
    expect(exportProblem(image, settings({ format: "s-record" }))).toBeNull();
    expect((exportDocument(image, settings({ format: "s-record" })).data as string).startsWith("S2")).toBe(true);
  });

  it("says why a chosen S-Record format cannot hold the data", () => {
    const chosen = settings({ format: "s-record", sRecord: { ...defaultSRecordOptions(), format: "S19" } });
    expect(exportProblem(image, chosen)).toBe("S19 addresses stop at 0xFFFF; this data needs S28 or S37.");
    expect(exportProblem(new Uint8Array(16), chosen)).toBeNull();
  });

  it("has nothing to say of the other formats", () => {
    const chosen = { ...defaultSRecordOptions(), format: "S19" as const };
    expect(exportProblem(image, settings({ format: "binary", sRecord: chosen }))).toBeNull();
    expect(exportProblem(image, settings({ format: "intel-hex", sRecord: chosen }))).toBeNull();
  });
});

describe("exportPreview", () => {
  it("shows a text format's first 30 lines and counts the rest", () => {
    const text = Array.from({ length: 40 }, (_, i) => `line ${i}`).join("\n");
    expect(exportPreview({ data: text, fileName: "x.h", mimeType: "text/plain", isText: true })).toMatchObject({ hasMore: true, totalLines: 40, lines: expect.arrayContaining(["line 29"]) });
  });

  it("shows a binary's first 256 bytes as hex lines", () => {
    const preview = exportPreview({ data: new Uint8Array(300).fill(0xab), fileName: "x.bin", mimeType: "application/octet-stream", isText: false });
    expect(preview.lines).toHaveLength(16);
    expect(preview.lines[1]).toBe(`0010: ${new Array(16).fill("AB").join(" ")}`);
    expect(preview).toMatchObject({ hasMore: true, totalLines: 19 });
  });
});
