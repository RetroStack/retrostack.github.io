/** @jest-environment node */
import { parseKicadPro } from "@/tools/schematics/lib/kicad/project/parseKicadPro";
import type { DisplayBatch } from "@/tools/schematics/lib/render/core/displayList";
import { colorRole, roleColor, schematicPolicy, schematicStyle, SCH_IU } from "@/tools/schematics/lib/render/schematic/schematicStyle";

const batch = (layer: string, role: string): DisplayBatch => ({
  layer,
  role,
  net: 1,
  mode: "stroke",
  width: 0.1524,
  minScale: 0,
  shapes: [],
  bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
});

describe("schematicStyle", () => {
  it("defaults to KiCad's 6 mil lines, 12 mil buses and 36 mil junctions", () => {
    const style = schematicStyle();
    expect(style.defaultLineWidth).toBeCloseTo(0.1524, 12);
    expect(style.busWidth).toBeCloseTo(0.3048, 12);
    expect(style.junctionDiameter).toBeCloseTo(0.9144, 12);
    expect(style.dashRatios).toEqual({ dash: 12, gap: 3 });
  });

  it("derives junction size from the choice and the default net class wire width", () => {
    const project = (choice: number) =>
      parseKicadPro(
        JSON.stringify({
          schematic: { drawing: { junction_size_choice: choice, default_line_thickness: 8 } },
          net_settings: { classes: [{ name: "Default", wire_width: 10, bus_width: 20 }] },
        }),
        "p",
      );
    expect(schematicStyle(project(1)).junctionDiameter).toBeCloseTo(10 * 0.0254 * 1.7, 12);
    expect(schematicStyle(project(0)).junctionDiameter).toBe(SCH_IU);
    expect(schematicStyle(project(3)).defaultLineWidth).toBeCloseTo(8 * 0.0254, 12);
    expect(schematicStyle(project(3)).wireWidth).toBeCloseTo(10 * 0.0254, 12);
  });
});

describe("schematicPolicy", () => {
  const policy = schematicPolicy();

  it("turns highlighted items magenta without dimming anything else", () => {
    expect(policy.color(batch("wire", "wire"), "highlighted")).toEqual([255, 0, 255, 1]);
    expect(policy.color(batch("wire", "wire"), "dimmed")).toEqual([0, 150, 0, 1]);
    expect(policy.color(batch("device_background", "component_body"), "highlighted")).toEqual([255, 0, 255, 0.2]);
  });

  it("draws a 15 % magenta halo 2 px + 2 mil wider around highlighted strokes only", () => {
    expect(policy.halo?.(batch("wire", "wire"))).toEqual({ color: [255, 0, 255, 0.15], extraWidth: 2 * 0.0254, extraPixels: 2 });
    expect(policy.halo?.(batch("sheet_background", "sheet_background"))).toBeNull();
  });

  it("uses item colours when set and hides fully transparent ones", () => {
    const custom = colorRole([10, 20, 30, 0.5], "wire");
    expect(roleColor(custom)).toEqual([10, 20, 30, 0.5]);
    expect(colorRole(undefined, "bus")).toBe("bus");
    expect(policy.color(batch("sheet_background", "sheet_background"), "normal")).toBeNull();
  });
});
