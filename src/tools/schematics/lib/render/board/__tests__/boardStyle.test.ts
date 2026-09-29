/** @jest-environment node */
import { boardLayerOf, boardLayerOrder, boardPolicy, boardRoleColor } from "@/tools/schematics/lib/render/board/boardStyle";
import type { DisplayBatch } from "@/tools/schematics/lib/render/core/displayList";

const COPPER = ["F.Cu", "In1.Cu", "B.Cu"];
const LAYERS = [...COPPER, "F.SilkS", "B.SilkS", "F.Mask", "Edge.Cuts", "User.2", "User.1"];

const above = (order: string[], a: string, b: string) => order.indexOf(a) > order.indexOf(b);

describe("boardLayerOrder", () => {
  it("draws the front side on top with pads over vias over tracks over zone fills", () => {
    const order = boardLayerOrder(COPPER, LAYERS, "front");
    expect(above(order, "pad:F.Cu", "via:F.Cu")).toBe(true);
    expect(above(order, "via:F.Cu", "F.Cu")).toBe(true);
    expect(above(order, "F.Cu", "zone:F.Cu")).toBe(true);
    expect(above(order, "zone:F.Cu", "pad:In1.Cu")).toBe(true);
    expect(above(order, "pad:In1.Cu", "pad:B.Cu")).toBe(true);
  });

  it("keeps holes and pad labels above all copper", () => {
    const order = boardLayerOrder(COPPER, LAYERS, "front");
    expect(above(order, "pad_platedholes", "pad:F.Cu")).toBe(true);
    expect(above(order, "pad_platedholes", "pad_holewalls")).toBe(true);
    expect(above(order, "via_holes", "via_holewalls")).toBe(true);
    expect(order.at(-1)).toBe("pad_netnames");
  });

  it("puts the active side's technical layers above the board edge, like pcbnew", () => {
    const front = boardLayerOrder(COPPER, LAYERS, "front");
    expect(above(front, "F.SilkS", "Edge.Cuts")).toBe(true);
    expect(above(front, "Edge.Cuts", "B.SilkS")).toBe(true);
    expect(above(front, "User.2", "User.1")).toBe(false);
  });

  it("promotes the back side instead when viewed from the back", () => {
    const back = boardLayerOrder(COPPER, LAYERS, "back");
    expect(above(back, "pad:B.Cu", "pad:F.Cu")).toBe(true);
    expect(above(back, "B.SilkS", "F.SilkS")).toBe(true);
    expect(above(back, "pad_bk_netnames", "pad_fr_netnames")).toBe(true);
    expect(above(back, "pad_platedholes", "pad:B.Cu")).toBe(true);
  });
});

describe("boardLayerOf", () => {
  it("ties painter layers to the board layer that hides them, holes and pad labels to none", () => {
    expect(["F.Cu", "zone:B.Cu", "pad:In1.Cu", "via:F.Cu", "netname:B.Cu", "pad_fr_netnames", "F.SilkS"].map(boardLayerOf)).toEqual(["F.Cu", "B.Cu", "In1.Cu", "F.Cu", "B.Cu", "F.Cu", "F.SilkS"]);
    expect(["via_holes", "pad_platedholes", "pad_netnames"].map(boardLayerOf)).toEqual([undefined, undefined, undefined]);
  });
});

describe("boardRoleColor", () => {
  it("uses layer colours, zone opacity and KiCad's hole colours", () => {
    expect(boardRoleColor("F.Cu")).toEqual([200, 52, 52, 1]);
    expect(boardRoleColor("zone:B.Cu")).toEqual([77, 127, 196, 0.6]);
    expect(boardRoleColor("pad_platedholes")).toEqual([0, 16, 35, 1]);
    expect(boardRoleColor("pad_holewalls")).toEqual([227, 183, 46, 1]);
    expect(boardRoleColor("via_holewalls")).toEqual([236, 236, 236, 1]);
  });

  it("writes net names in black on bright copper and white otherwise", () => {
    expect(boardRoleColor("netname:F.Cu")).toEqual([255, 255, 255, 0.7]);
    expect(boardRoleColor("netname:In1.Cu")).toEqual([0, 0, 0, 0.7]);
  });
});

describe("boardPolicy", () => {
  const batch = (role: string, net: number): DisplayBatch => ({ layer: role, role, net, mode: "stroke", width: 0.1, minScale: 0, shapes: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } });
  const policy = boardPolicy(COPPER, LAYERS, "front");

  it("brightens the highlighted net and darkens everything else by half", () => {
    expect(policy.color(batch("F.Cu", 3), "highlighted")).toEqual([227.5, 153.5, 153.5, 1]);
    expect(policy.color(batch("F.SilkS", -1), "dimmed")).toEqual([121, 118.5, 80.5, 1]);
    expect(policy.color(batch("F.Cu", 3), "normal")).toEqual([200, 52, 52, 1]);
  });

  it("hides roles it has no colour for", () => {
    expect(policy.color(batch("Nonexistent.Layer", -1), "normal")).toBeNull();
  });
});
