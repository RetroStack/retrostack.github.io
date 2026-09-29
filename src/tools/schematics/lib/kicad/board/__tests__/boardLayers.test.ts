/** @jest-environment node */
import type { BoardLayer } from "@/tools/schematics/lib/kicad/board/BoardTypes";
import { uiLayerOrder } from "@/tools/schematics/lib/kicad/board/boardLayers";

const layer = (id: number, name: string): BoardLayer => ({ id, name, type: "user" });

describe("uiLayerOrder", () => {
  it("lists copper in stack order, then technical layers and User layers as pcbnew does", () => {
    const layers = [layer(0, "F.Cu"), layer(31, "B.Cu"), layer(4, "In2.Cu"), layer(2, "In1.Cu"), layer(44, "Edge.Cuts"), layer(37, "F.SilkS"), layer(36, "B.SilkS"), layer(51, "User.2"), layer(50, "User.1"), layer(49, "F.Fab"), layer(39, "F.Mask")];
    expect(uiLayerOrder(layers).map((l) => l.name)).toEqual(["F.Cu", "In1.Cu", "In2.Cu", "B.Cu", "F.SilkS", "B.SilkS", "F.Mask", "Edge.Cuts", "F.Fab", "User.1", "User.2"]);
  });
});
