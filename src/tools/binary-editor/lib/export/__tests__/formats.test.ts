/**
 * The export dispatcher.
 *
 * The individual writers have their own suites; what this covers is the
 * contract the export view depends on — which extension, MIME type and
 * text-or-binary flag each format produces, and that the bytes reaching the
 * browser are the bytes the writer produced.
 */
const downloads: { blob: Blob; fileName: string }[] = [];
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, fileName: string) => {
    downloads.push({ blob, fileName });
  },
}));

import { downloadExport, EXPORT_FORMATS, exportBinary, type ExportFormat } from "../formats";

function ramp(length: number, start = 0): Uint8Array {
  const data = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) data[i] = (start + i) & 0xff;
  return data;
}

const at = (format: ExportFormat) => exportBinary(ramp(8), { format, fileName: "rom" });

beforeEach(() => {
  downloads.length = 0;
});

describe("the format catalogue", () => {
  it("lists all five formats", () => {
    expect(EXPORT_FORMATS.map((f) => f.id)).toEqual([
      "binary",
      "intel-hex",
      "s-record",
      "c-array",
      "assembly",
    ]);
  });

  it("gives every format a name, a description and at least one extension", () => {
    for (const format of EXPORT_FORMATS) {
      expect(format.name.length).toBeGreaterThan(0);
      expect(format.description.length).toBeGreaterThan(0);
      expect(format.extensions.length).toBeGreaterThan(0);
      expect(format.mimeType.length).toBeGreaterThan(0);
    }
  });
});

describe("what each format produces", () => {
  it.each([
    ["binary", "rom.bin", "application/octet-stream", false],
    ["intel-hex", "rom.hex", "application/octet-stream", true],
    ["c-array", "rom.h", "text/x-c", true],
  ] as const)("%s writes %s", (format, fileName, mimeType, isText) => {
    expect(at(format)).toMatchObject({ fileName, mimeType, isText });
  });

  it("hands binary back untouched rather than encoding it", () => {
    const data = ramp(8);
    expect(exportBinary(data, { format: "binary", fileName: "rom" }).data).toBe(data);
  });

  it.each([
    ["S19", "rom.s19"],
    ["S28", "rom.s28"],
    ["S37", "rom.s37"],
  ] as const)("names an %s export %s", (sFormat, fileName) => {
    expect(
      exportBinary(ramp(8), { format: "s-record", fileName: "rom", sRecord: { format: sFormat } }),
    ).toMatchObject({ fileName, isText: true });
  });

  it("defaults an S-record export to the 16-bit variant", () => {
    expect(at("s-record").fileName).toBe("rom.s19");
  });

  it("names an S-record export after the format the data needed when none was given", () => {
    // 128 KiB does not fit S19's addresses; the writer goes up to S28, and so does the name.
    const big = exportBinary(ramp(0x20000), { format: "s-record", fileName: "rom" });
    expect(big.fileName).toBe("rom.s28");
    expect((big.data as string).startsWith("S2")).toBe(true);
  });

  it.each([
    ["motorola", "rom.s"],
    ["intel", "rom.asm"],
  ] as const)("names %s assembly %s", (syntax, fileName) => {
    expect(
      exportBinary(ramp(8), { format: "assembly", fileName: "rom", assembly: { syntax } }),
    ).toMatchObject({ fileName, mimeType: "text/x-asm", isText: true });
  });

  it("defaults assembly to .asm", () => {
    expect(at("assembly").fileName).toBe("rom.asm");
  });

  it("passes its options through to the writer", () => {
    const wide = exportBinary(ramp(64), {
      format: "s-record",
      fileName: "rom",
      sRecord: { bytesPerLine: 8 },
    }).data as string;
    expect(wide.trim().split("\n").filter((l) => l.startsWith("S1"))).toHaveLength(8);
  });
});

describe("the extension the catalogue advertises", () => {
  it("does not match the one an S-record export actually gets", () => {
    // `EXPORT_FORMATS` lists `.srec` first, and the export view builds its
    // suggested filename from `extensions[0]`, but `exportBinary` returns
    // `.s19`. The field offers `rom.srec` and the download arrives as
    // `rom.s19`. Pinned as current behaviour, not fixed.
    const advertised = EXPORT_FORMATS.find((f) => f.id === "s-record")!.extensions[0];
    expect(advertised).toBe(".srec");
    expect(at("s-record").fileName).toBe("rom.s19");
    expect(at("s-record").fileName).not.toBe(`rom${advertised}`);
  });

  it.each([
    ["binary", ".bin"],
    ["intel-hex", ".hex"],
    ["c-array", ".h"],
  ] as const)("agrees for %s", (format, extension) => {
    // The counterpart that makes the mismatch above specific to S-record
    // rather than a property of the catalogue.
    const advertised = EXPORT_FORMATS.find((f) => f.id === format)!.extensions[0];
    expect(advertised).toBe(extension);
    expect(at(format).fileName).toBe(`rom${extension}`);
  });
});

describe("handing the result to the browser", () => {
  it("downloads text under the result's own name and type", async () => {
    const result = at("intel-hex");
    downloadExport(result);

    expect(downloads).toHaveLength(1);
    expect(downloads[0].fileName).toBe("rom.hex");
    expect(downloads[0].blob.type).toBe("application/octet-stream");
    expect(await downloads[0].blob.text()).toBe(result.data);
  });

  it("downloads binary as the exact bytes", async () => {
    downloadExport(at("binary"));

    const bytes = new Uint8Array(await downloads[0].blob.arrayBuffer());
    expect(Array.from(bytes)).toEqual(Array.from(ramp(8)));
  });

  it("writes only the view's bytes, not the whole backing buffer", async () => {
    // `.buffer` ignores byteOffset/byteLength, so a view over a larger buffer
    // would otherwise be written out in full. The module's own comment says
    // this is "not currently reachable"; nothing checked it.
    const backing = ramp(32);
    const view = backing.subarray(8, 12);
    downloadExport({ data: view, fileName: "slice.bin", mimeType: "application/octet-stream", isText: false });

    const bytes = new Uint8Array(await downloads[0].blob.arrayBuffer());
    expect(Array.from(bytes)).toEqual([8, 9, 10, 11]);
  });

  it("refuses a result whose shape does not match its own flag", () => {
    expect(() =>
      downloadExport({
        data: "text" as unknown as Uint8Array,
        fileName: "rom.bin",
        mimeType: "application/octet-stream",
        isText: false,
      }),
    ).toThrow("Invalid export data");
    expect(downloads).toHaveLength(0);
  });
});
