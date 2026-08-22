import { parseIntelHex } from "../intelHex";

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
