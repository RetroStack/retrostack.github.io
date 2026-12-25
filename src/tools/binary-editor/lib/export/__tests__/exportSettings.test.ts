import {
  defaultAssemblyOptions,
  defaultCArrayOptions,
  defaultIntelHexOptions,
  defaultSRecordOptions,
  exportDocument,
  exportPreview,
  exportProblem,
  stripExportExtension,
  suggestedFilename,
  withFormatExtension,
  type ExportSettings,
} from "@/tools/binary-editor/lib/export/exportSettings";

import { parseImport } from "@/tools/binary-editor/lib/import/formats";
import { importedDocument } from "@/tools/binary-editor/lib/library/newDocuments";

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

/*
 * A file imported from C000 was exported at 0000: the address was in the
 * description's text and nowhere an export could read it.
 */
describe("the address the document was loaded at", () => {
  const AT_C000 = ":04C00000DEADBEEF04\n:00000001FF\n";

  it("starts each addressed format where the document says its bytes go", () => {
    const from = { baseAddress: 0xc000, entryPoint: 0xc002, header: "HDR" };

    expect(defaultIntelHexOptions(from).startAddress).toBe(0xc000);
    expect(defaultAssemblyOptions("boot", from).startAddress).toBe(0xc000);
    expect(defaultSRecordOptions(from)).toMatchObject({ startAddress: 0xc000, header: "HDR" });
  });

  it("starts at 0 for a document that says nothing", () => {
    expect(defaultIntelHexOptions().startAddress).toBe(0);
    expect(defaultIntelHexOptions({}).startAddress).toBe(0);
    expect(defaultAssemblyOptions("boot").startAddress).toBe(0);
    expect(defaultSRecordOptions()).toEqual({ startAddress: 0, bytesPerLine: 16 });
  });

  it("writes an Intel HEX file imported at C000 back out at C000", () => {
    const imported = importedDocument(parseImport(AT_C000, "intel-hex", "kernal.hex"), "");

    const exported = exportDocument(imported.data, settings({ format: "intel-hex", intelHex: defaultIntelHexOptions(imported.metadata) }));

    expect(exported.data).toBe(AT_C000);
  });

  it("writes an S-record's header back out with it", () => {
    const exported = exportDocument(new Uint8Array([0xde, 0xad]), settings({ format: "s-record", sRecord: defaultSRecordOptions({ baseAddress: 0xc000, header: "HDR" }) }));

    expect(String(exported.data).split("\n").slice(0, 2)).toEqual(["S00600004844521B", "S105C000DEADAF"]);
  });
});

/*
 * A document's name has already lost its file's extension when it was made.
 * The page then took everything after the last dot off again, and Export did
 * so a third time: "kernal.901227-03", a ROM named by its part number, was
 * offered and downloaded as "kernal".
 */
describe("a name with a dot in it", () => {
  const data = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);

  it("is suggested whole, losing only an extension an export would add", () => {
    expect(suggestedFilename("kernal.901227-03")).toBe("kernal.901227-03");
    expect(suggestedFilename("basic.901226-01.bin")).toBe("basic.901226-01");
    expect(suggestedFilename("boot.v2")).toBe("boot.v2");
  });

  it("is the name the file is exported under, with the format's extension added", () => {
    expect(exportDocument(data, settings({ filename: "kernal.901227-03" })).fileName).toBe("kernal.901227-03.bin");
    expect(exportDocument(data, settings({ filename: "kernal.901227-03", format: "intel-hex" })).fileName).toBe("kernal.901227-03.hex");
    // The extension the field shows for the format is not doubled.
    expect(exportDocument(data, settings({ filename: "kernal.901227-03.hex", format: "intel-hex" })).fileName).toBe("kernal.901227-03.hex");
  });

  it("strips the same extensions wherever a name is cut", () => {
    expect(stripExportExtension("boot.S19")).toBe("boot");
    expect(stripExportExtension("boot.asm")).toBe("boot");
    expect(stripExportExtension("boot.901227-03")).toBe("boot.901227-03");
    expect(stripExportExtension("boot")).toBe("boot");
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
