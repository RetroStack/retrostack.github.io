import type { ImportResult } from "@/tools/binary-editor/lib/import/formats";
import { createSerializedDocument } from "@/tools/binary-editor/lib/__tests__/testUtils";
import {
  copySources,
  createdDocument,
  fileSizeProblem,
  filledBytes,
  hexDumpLines,
  importedDocument,
  importedName,
  MAX_NEW_FILE_SIZE,
  sharedChecksum,
  sharedDocument,
} from "@/tools/binary-editor/lib/library/newDocuments";

describe("the New page's size field", () => {
  it("accepts any whole size from one byte to 5 MB", () => {
    expect(fileSizeProblem("1")).toBeNull();
    expect(fileSizeProblem(String(MAX_NEW_FILE_SIZE))).toBeNull();
  });

  it("says what is wrong with anything else", () => {
    expect(fileSizeProblem(" ")).toBe("Enter a size.");
    expect(fileSizeProblem("0")).toBe("Size must be at least 1 byte.");
    expect(fileSizeProblem("-3")).toBe("Size must be at least 1 byte.");
    expect(fileSizeProblem(String(MAX_NEW_FILE_SIZE + 1))).toBe("Size must be at most 5,242,880 bytes (5 MB).");
  });

  // parseInt read "12abc" as 12, and "1e3" - which a number field lets through - as 1.
  it("takes the whole text or none of it", () => {
    const notWhole = "Size must be a whole number of bytes.";
    expect(fileSizeProblem("12abc")).toBe(notWhole);
    expect(fileSizeProblem("abc")).toBe(notWhole);
    expect(fileSizeProblem("1e3")).toBe(notWhole);
    expect(fileSizeProblem("1.5")).toBe(notWhole);
    expect(fileSizeProblem(" 2048 ")).toBeNull();
  });
});

describe("filledBytes", () => {
  it("fills with each fixed pattern", () => {
    expect([...filledBytes(3, "zero")]).toEqual([0, 0, 0]);
    expect([...filledBytes(2, "ff")]).toEqual([0xff, 0xff]);
    expect([...filledBytes(2, "aa")]).toEqual([0xaa, 0xaa]);
    expect([...filledBytes(2, "55")]).toEqual([0x55, 0x55]);
  });

  it("fills with random bytes on request", () => {
    const random = filledBytes(4096, "random");
    expect(random).toHaveLength(4096);
    expect(new Set(random).size).toBeGreaterThan(100);
  });
});

describe("copySources", () => {
  const docs = [
    createSerializedDocument("Boot ROM", { description: "BIOS" }),
    createSerializedDocument("Font", { origin: "character-editor" }),
    createSerializedDocument("Monitor"),
  ];
  const isCharacterRom = (doc: (typeof docs)[number]) => doc.metadata.origin === "character-editor";

  it("offers every document but a character ROM", () => {
    expect(copySources(docs, isCharacterRom, "").map((doc) => doc.metadata.name)).toEqual(["Boot ROM", "Monitor"]);
  });

  it("matches the search against the name or the description, ignoring case", () => {
    expect(copySources(docs, isCharacterRom, "bios").map((doc) => doc.metadata.name)).toEqual(["Boot ROM"]);
    expect(copySources(docs, isCharacterRom, "MON").map((doc) => doc.metadata.name)).toEqual(["Monitor"]);
    expect(copySources(docs, isCharacterRom, "font")).toEqual([]);
  });
});

describe("createdDocument", () => {
  it("makes a created document with trimmed details and the user as its source", () => {
    const doc = createdDocument({ name: " Blank ", description: " ", tags: ["a"] }, new Uint8Array(16));
    expect(doc.id).toBe(doc.metadata.id);
    expect(doc.name).toBe("Blank");
    expect(doc.metadata).toMatchObject({ name: "Blank", fileName: "", fileSize: 16, origin: "created", source: "yourself", tags: ["a"] });
    expect(doc.metadata.description).toBeUndefined();
    expect(doc.metadata).not.toHaveProperty("isPinned");
    expect(doc.metadata.updatedAt).toBe(doc.metadata.createdAt);
  });
});

describe("importedDocument", () => {
  const hex: ImportResult = { data: new Uint8Array(4), format: "intel-hex", fileName: "boot.hex", startAddress: 0x100, warnings: [] };

  it("names an import after the file unless named otherwise", () => {
    expect(importedName(hex)).toBe("boot");
    expect(importedName({ ...hex, fileName: undefined })).toBe("Imported");
    expect(importedDocument(hex, "  ").name).toBe("boot");
    expect(importedDocument(hex, " Mine ").name).toBe("Mine");
  });

  it("records the format it came from and its address, and tags a text format", () => {
    expect(importedDocument(hex, "").metadata).toMatchObject({
      fileName: "boot.hex",
      fileSize: 4,
      origin: "uploaded",
      source: "yourself",
      description: "Imported from intel-hex (address: 0x100)",
      tags: ["imported-intel-hex"],
    });
    // The address is kept as a number too: the description's text was all an export had, and it read none of it.
    expect(importedDocument(hex, "").metadata.baseAddress).toBe(0x100);
    const srec: ImportResult = { data: new Uint8Array(4), format: "s-record", startAddress: 0xc000, entryPoint: 0xc002, name: "HDR", warnings: [] };
    expect(importedDocument(srec, "")).toMatchObject({ name: "HDR", metadata: { baseAddress: 0xc000, entryPoint: 0xc002, header: "HDR" } });
    // A C array's name is its name, not an S-record header.
    const array = importedDocument({ data: new Uint8Array(2), format: "c-array", name: "rom_data", warnings: [] }, "");
    expect(array.metadata.header).toBeUndefined();
    expect(array.metadata.baseAddress).toBeUndefined();

    const binary = importedDocument({ data: new Uint8Array(2), format: "binary", warnings: [] }, "Raw");
    expect(binary.metadata).toMatchObject({ fileName: "Raw.bin", description: "Imported from binary" });
    expect(binary.metadata.tags).toBeUndefined();
  });
});

describe("sharedDocument", () => {
  it("saves a share link's data under its name, describing where it came from when it says nothing", () => {
    const doc = sharedDocument({ name: "Shared", data: new Uint8Array(8) });
    expect(doc.metadata).toMatchObject({ name: "Shared", fileName: "Shared.bin", fileSize: 8, origin: "uploaded", description: "Imported from share link" });
    expect(sharedDocument({ name: "S", description: "Mine", data: new Uint8Array(1) }).metadata.description).toBe("Mine");
  });
});

describe("the Shared page's preview", () => {
  it("prints the checksum unsigned, as eight hex digits", () => {
    expect(sharedChecksum(new Uint8Array([]))).toBe("00000000");
    expect(sharedChecksum(new Uint8Array([1, 2, 3]))).toBe("00000402");
    expect(sharedChecksum(new Uint8Array(64).fill(0xff))).toMatch(/^[0-9A-F]{8}$/);
  });

  it("dumps offset, hex and printable text per line, and says how many bytes it left out", () => {
    const data = new Uint8Array([0x41, 0x42, 0x00, 0x7f, 0x20]);
    expect(hexDumpLines(data, 4, 1)).toEqual({ lines: [{ offset: 0, hex: "41 42 00 7F", ascii: "AB.." }], moreBytes: 1 });
    expect(hexDumpLines(data, 4, 2).lines[1]).toEqual({ offset: 4, hex: "20         ", ascii: " " });
  });

  it("shows a byte as its character from space to tilde, and as a dot on either side", () => {
    const edges = new Uint8Array([0x1f, 0x20, 0x21, 0x7e, 0x7f, 0x80, 0xff, 0x00]);

    expect(hexDumpLines(edges, 8, 1).lines[0].ascii).toBe(". !~....");
  });
});
