import { toCArray, type CArrayDataType } from "../cArray";
import { parseCArray } from "@/tools/binary-editor/lib/import/cArray";
import type { EndianMode } from "@/tools/binary-editor/lib/types";

const quiet = { includeTimestamp: false };

describe("toCArray", () => {
  it("packs bytes into uint16_t elements, low byte first by default", () => {
    const out = toCArray(new Uint8Array([0x34, 0x12, 0x78, 0x56]), { ...quiet, dataType: "uint16_t" });

    expect(out).toContain("uint16_t data[2]");
    expect(out).toContain("0x1234, 0x5678");
    expect(out).toContain("#define DATA_SIZE 4");
    expect(out).toMatch(/byte order: little/i);
  });

  it("packs high byte first when asked", () => {
    const out = toCArray(new Uint8Array([0x34, 0x12, 0x78, 0x56]), { ...quiet, dataType: "uint16_t", endian: "big" });

    expect(out).toContain("0x3412, 0x7856");
    expect(out).toMatch(/byte order: big/i);
  });

  it("packs uint32_t elements and pads an odd tail with zeros", () => {
    const out = toCArray(new Uint8Array([0x01, 0x23, 0x45, 0x67, 0x89]), { ...quiet, dataType: "uint32_t" });

    expect(out).toContain("uint32_t data[2]");
    expect(out).toContain("0x67452301, 0x00000089");
    expect(out).toContain("#define DATA_SIZE 5");
    expect(out).toMatch(/padded with 3 zero bytes/i);
  });

  it("keeps bytesPerLine in bytes for wide elements", () => {
    const out = toCArray(new Uint8Array(8), { ...quiet, dataType: "uint16_t", bytesPerLine: 4 });
    const dataLines = out.split("\n").filter((line) => line.includes("0x0000"));

    expect(dataLines).toHaveLength(2);
    expect(dataLines[0]).toContain("0x0000, 0x0000,");
    expect(dataLines[0]).toContain("/* 0000-0003 */");
    expect(dataLines[1]).toContain("/* 0004-0007 */");
  });

  it("leaves byte types as one byte per element", () => {
    const out = toCArray(new Uint8Array([0xab, 0x01]), { ...quiet, dataType: "unsigned char" });

    expect(out).toContain("unsigned char data[2]");
    expect(out).toContain("0xAB, 0x01");
    expect(out).not.toMatch(/byte order/i);
  });

  describe("round-trips through the importer", () => {
    const rom = new Uint8Array([0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd]); // 7 bytes: a partial last element for 16/32-bit types
    const types: CArrayDataType[] = ["uint8_t", "unsigned char", "char", "uint16_t", "uint32_t"];
    const endians: EndianMode[] = ["little", "big"];

    for (const dataType of types) {
      for (const endian of endians) {
        it(`${dataType} ${endian}-endian`, () => {
          const source = toCArray(rom, { ...quiet, dataType, endian, arrayName: "rom" });
          const result = parseCArray(source);

          expect(result.data).toEqual(rom);
          expect(result.arrayName).toBe("rom");
          expect(result.warnings).toEqual([]);
        });
      }
    }
  });
});
