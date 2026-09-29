/** @jest-environment node */
import { unitSuffix } from "@/tools/schematics/lib/kicad/schematic/symbolNaming";

describe("unitSuffix", () => {
  it("letters units like KiCad, with optional separator and numeric ids", () => {
    expect([1, 2, 26, 27, 28].map((u) => unitSuffix(u))).toEqual(["A", "B", "Z", "AA", "AB"]);
    expect(unitSuffix(2, { separator: 46, firstId: 65 })).toBe(".B");
    expect(unitSuffix(3, { separator: 0, firstId: 49 })).toBe("3");
  });
});
