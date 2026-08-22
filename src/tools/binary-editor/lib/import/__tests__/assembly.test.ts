import { parseAssembly } from "../assembly";
import { toAssembly } from "@/tools/binary-editor/lib/export/assembly";

describe("parseAssembly", () => {
  it("ignores whole-line and trailing * comments", () => {
    const source = ["* ROM image", "rom:", "    dc.b $01,$02  * first two bytes", "    dc.b $03", "* done"].join("\n");
    const result = parseAssembly(source);

    expect(result.data).toEqual(new Uint8Array([1, 2, 3]));
    expect(result.label).toBe("rom");
    expect(result.warnings).toEqual([]);
  });

  it("re-imports a Motorola export with comments byte for byte", () => {
    const rom = Uint8Array.from({ length: 40 }, (_, i) => (i * 37) & 0xff);
    const source = toAssembly(rom, { syntax: "motorola", includeComments: true, bytesPerLine: 16, label: "rom" });
    const result = parseAssembly(source);

    expect(result.data).toEqual(rom);
    expect(result.warnings).toEqual([]);
  });
});
