/** @jest-environment node */
import { BOARD_COLORS, BOARD_OPACITY, boardLayerColor, SCHEMATIC_COLORS } from "@/tools/schematics/lib/render/theme/defaultTheme";

describe("KiCad Default theme", () => {
  it("uses KiCad's schematic colours for connectivity and highlight", () => {
    expect(SCHEMATIC_COLORS.background).toEqual([245, 244, 239, 1]);
    expect(SCHEMATIC_COLORS.wire).toEqual([0, 150, 0, 1]);
    expect(SCHEMATIC_COLORS.bus).toEqual([0, 0, 132, 1]);
    expect(SCHEMATIC_COLORS.brightened).toEqual([255, 0, 255, 1]);
    expect(SCHEMATIC_COLORS.worksheet).toEqual([132, 0, 0, 1]);
  });

  it("colours board layers by canonical name, cycling inner copper and user layers", () => {
    expect(boardLayerColor("F.Cu")).toEqual([200, 52, 52, 1]);
    expect(boardLayerColor("B.Cu")).toEqual([77, 127, 196, 1]);
    expect(boardLayerColor("F.Mask")).toEqual([216, 100, 255, 0.4]);
    expect(boardLayerColor("In1.Cu")).toEqual([127, 200, 127, 1]);
    expect(boardLayerColor("In13.Cu")).toEqual(boardLayerColor("In5.Cu"));
    expect(boardLayerColor("In30.Cu")).toEqual([242, 237, 161, 1]);
    expect(boardLayerColor("User.9")).toEqual([232, 178, 167, 1]);
    expect(boardLayerColor("User.10")).toEqual(boardLayerColor("User.2"));
    expect(boardLayerColor("In31.Cu")).toBeUndefined();
    expect(boardLayerColor("Mystery")).toBeUndefined();
  });

  it("keeps KiCad's board background and default zone opacity", () => {
    expect(BOARD_COLORS.background).toEqual([0, 16, 35, 1]);
    expect(BOARD_OPACITY.zones).toBe(0.6);
  });
});
