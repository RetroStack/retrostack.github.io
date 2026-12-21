/** @jest-environment node */
import { dirOf, resolvePath } from "@/tools/schematics/lib/kicad/common/paths";

describe("dirOf", () => {
  it("is the folder a file is in, and nothing for a file at the top", () => {
    expect(dirOf("blocks/cpu/alu.kicad_sch")).toBe("blocks/cpu");
    expect(dirOf("root.kicad_sch")).toBe("");
  });
});

describe("resolvePath", () => {
  it("joins a path onto the folder it is written in", () => {
    expect(resolvePath("", "cpu.kicad_sch")).toBe("cpu.kicad_sch");
    expect(resolvePath("blocks", "cpu.kicad_sch")).toBe("blocks/cpu.kicad_sch");
  });

  it("resolves . and .., so one file has one path however it is written", () => {
    expect(resolvePath("blocks", "./cpu.kicad_sch")).toBe("blocks/cpu.kicad_sch");
    expect(resolvePath("blocks/cpu", "../../shared/io.kicad_sch")).toBe("shared/io.kicad_sch");
    expect(resolvePath("", "./blocks/../blocks/cpu.kicad_sch")).toBe("blocks/cpu.kicad_sch");
  });

  it("is nothing for a path that climbs out of the top", () => {
    expect(resolvePath("", "../outside.kicad_sch")).toBeUndefined();
    expect(resolvePath("blocks", "../../outside.kicad_sch")).toBeUndefined();
  });

  it("is the folder itself for an empty path", () => {
    expect(resolvePath("blocks", "")).toBe("blocks");
  });
});
