/** @jest-environment node */
import { parseBoard } from "@/tools/schematics/lib/kicad/board/parseBoard";
import { pointsBounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { copperLayers } from "@/tools/schematics/lib/kicad/board/boardLayers";
import { boardPolicy } from "@/tools/schematics/lib/render/board/boardStyle";
import { paintBoard } from "@/tools/schematics/lib/render/board/paintBoard";
import type { DisplayList } from "@/tools/schematics/lib/render/core/displayList";
import { planFrame } from "@/tools/schematics/lib/render/core/frame";

const BOARD = parseBoard(`(kicad_pcb (version 20240108) (generator "pcbnew") (generator_version "8.0")
  (general (thickness 1.6)) (paper "A4")
  (layers (0 "F.Cu" signal) (31 "B.Cu" signal) (37 "F.SilkS" user) (36 "B.SilkS" user) (39 "F.Mask" user) (38 "B.Mask" user) (44 "Edge.Cuts" user) (50 "User.1" user))
  (setup (pad_to_mask_clearance 0.05))
  (net 0 "") (net 1 "GND") (net 2 "/CPU/~{RD}")
  (footprint "Lib:DIP2" (layer "F.Cu") (uuid "fp1") (at 50 50 90)
    (property "Reference" "U1" (at 0 -3 0) (layer "F.SilkS") (uuid "r1") (effects (font (size 1 1) (thickness 0.15))))
    (property "Value" "7400" (at 0 3 90) (layer "F.Fab") (uuid "v1") (effects (font (size 1 1) (thickness 0.15))))
    (fp_text user "\${REFERENCE}" (at 0 0 90) (layer "User.1") (uuid "u1") (effects (font (size 1 1) (thickness 0.15)) (justify left)))
    (fp_line (start -2 -1) (end 2 -1) (stroke (width 0.12) (type solid)) (layer "F.SilkS") (uuid "l1"))
    (pad "1" thru_hole rect (at -1.27 0) (size 1.6 1.6) (drill 0.8) (layers "*.Cu" "*.Mask") (net 1 "GND") (pintype "passive") (uuid "p1"))
    (pad "2" thru_hole circle (at 1.27 0 90) (size 1.6 1.6) (drill 0.8) (layers "*.Cu" "*.Mask") (remove_unused_layers yes) (keep_end_layers no) (zone_layer_connections) (net 2 "/CPU/~{RD}") (pintype "input") (uuid "p2")))
  (segment (start 50 48.73) (end 60 48.73) (width 0.5) (layer "B.Cu") (net 2) (uuid "t1"))
  (segment (start 60 40) (end 70 40) (width 0.25) (layer "F.Cu") (net 1) (uuid "t2"))
  (segment (start 55 45) (end 55 55) (width 0.25) (layer "F.Cu") (net 1) (uuid "t3"))
  (via (at 70 40) (size 0.8) (drill 0.4) (layers "F.Cu" "B.Cu") (net 1) (uuid "via1"))
  (zone (net 1) (net_name "GND") (layer "B.Cu") (uuid "z1") (hatch edge 0.5) (connect_pads (clearance 0.2)) (min_thickness 0.25) (filled_areas_thickness no)
    (polygon (pts (xy 80 80) (xy 90 80) (xy 90 90) (xy 80 90)))
    (filled_polygon (layer "B.Cu") (pts (xy 80.5 80.5) (xy 89.5 80.5) (xy 89.5 89.5) (xy 80.5 89.5))))
  (gr_line (start 0 0) (end 100 0) (stroke (width 0.1) (type solid)) (layer "Edge.Cuts") (uuid "e1"))
  (gr_line (start 0 100) (end 100 100) (stroke (width 0.1) (type solid)) (layer "Edge.Cuts") (uuid "e2"))
  (gr_text "LEFT" (at 20 20 0) (layer "User.1") (uuid "g1") (effects (font (size 1 1) (thickness 0.15)) (justify left))))`);

const POLICY = boardPolicy(copperLayers(BOARD.layers), BOARD.layers.map((layer) => layer.name), "front");

const layerBounds = (list: DisplayList, layer: string) => {
  const points: Vec2[] = [];
  for (const batch of list.layers.get(layer) ?? []) {
    for (const shape of batch.shapes) {
      if (shape.kind === "polyline") points.push(...shape.points);
      if (shape.kind === "polygon") points.push(...shape.rings.flat());
      if (shape.kind === "circle") points.push([shape.center[0] - shape.radius, shape.center[1] - shape.radius], [shape.center[0] + shape.radius, shape.center[1] + shape.radius]);
    }
  }
  return pointsBounds(points);
};

describe("paintBoard", () => {
  const front = paintBoard(BOARD);

  it("places footprint pads through the footprint rotation and flashes plain pads on every copper layer", () => {
    // Pad 1 at (-1.27, 0) in a footprint at (50, 50) turned 90°: (50, 51.27).
    const f = layerBounds(front.list, "pad:F.Cu")!;
    expect(f.minX).toBeCloseTo(49.2, 6);
    expect(f.maxY).toBeCloseTo(51.27 + 0.8, 6);
    expect(front.list.layers.get("pad:B.Cu")?.flatMap((b) => b.shapes)).toHaveLength(2);
  });

  it("picks a footprint by its body, but a pad or track that is near first", () => {
    expect(front.hits.pick([50, 50], 0.1)?.data).toMatchObject({ kind: "footprint", key: "fp:fp1", ref: "U1" });
    expect(front.hits.pick([50, 51.27], 0.1)?.data).toMatchObject({ kind: "pad", ref: "U1", pin: "1" });
  });

  it("drops a pad's copper on layers where nothing connects when unused layers are removed", () => {
    const f = front.list.layers.get("pad:F.Cu")!.flatMap((b) => b.shapes);
    expect(f).toHaveLength(1);
    expect(front.hits.pick([50, 48.73], 0.01)?.data).toMatchObject({ kind: "pad", ref: "U1", pin: "2", net: 2 });
  });

  it("draws plated holes over golden hole walls and grows mask openings by the board margin", () => {
    const hole = front.list.layers.get("pad_platedholes")![0]!.shapes[0]!;
    const wall = front.list.layers.get("pad_holewalls")![0]!.shapes[0]!;
    expect(hole).toMatchObject({ kind: "circle", radius: 0.4 });
    expect(wall.kind === "circle" && wall.radius).toBeCloseTo(0.43, 9);
    expect(layerBounds(front.list, "F.Mask")!.minX).toBeCloseTo(49.2 - 0.05, 6);
  });

  it("labels pads with their number and short net name, only when zoomed in", () => {
    const labels = front.list.layers.get("pad_netnames")!;
    expect(labels.every((b) => b.minScale > 0 && b.role === "track_netnames")).toBe(true);
    expect([...new Set(labels.map((b) => b.net))].sort()).toEqual([1, 2]);
  });

  it("leaves out text until it is tall enough to read, where outlines always show", () => {
    const drawn = (scale: number, layer: string) =>
      planFrame(front.list, { center: [50, 50], scale, flipX: false, width: 800, height: 600 }, 1, POLICY, new Set()).filter((op) => op.batch.layer === layer);
    // The silkscreen outline is 0.12 mm wide; the 1 mm reference is stroked 0.15 mm wide.
    expect(drawn(2.9, "F.SilkS").map((op) => op.batch.width)).toEqual([0.12]);
    expect(drawn(3.1, "F.SilkS").map((op) => op.batch.width).sort()).toEqual([0.12, 0.15]);
    // KiCad's pad-size rule would show the labels of these 1.6 mm pads from 1.2 px/mm; they are unreadable at a whole-board 2 px/mm.
    expect(drawn(2, "pad_netnames")).toEqual([]);
    expect(drawn(12, "pad_netnames").length).toBeGreaterThan(0);
  });

  it("draws vias as a ring per copper layer, a hole wall and a golden hole", () => {
    expect(front.list.layers.get("via:F.Cu")![0]).toMatchObject({ mode: "stroke", width: 0.2, role: "F.Cu", net: 1 });
    expect(front.list.layers.get("via:B.Cu")![0]).toMatchObject({ role: "B.Cu" });
    expect(front.list.layers.get("via_holes")![0]!.shapes[0]).toMatchObject({ kind: "circle", center: [70, 40], radius: 0.2 });
  });

  it("fills zones on their own layer and outlines them with hairlines", () => {
    expect(front.list.layers.get("zone:B.Cu")![0]).toMatchObject({ mode: "fill", role: "zone:B.Cu", net: 1 });
    const outline = front.list.layers.get("B.Cu")!.find((b) => b.width === 0)!;
    expect(outline.shapes.length).toBeGreaterThan(1);
  });

  it("expands footprint variables in footprint texts", () => {
    const user = layerBounds(front.list, "User.1")!;
    // Two glyphs ("U1") read upwards from the footprint origin, plus the board text.
    expect(user.minX).toBeLessThan(21);
    expect(front.list.layers.get("User.1")!.flatMap((b) => b.shapes).length).toBeGreaterThan(4);
  });

  it("picks tracks with their net and prefers the side being viewed", () => {
    expect(front.hits.pick([58, 48.73], 0.1)?.data).toMatchObject({ kind: "track", net: 2, layer: "B.Cu" });
    expect(front.hits.pick([55, 48.73], 0.1)?.data).toMatchObject({ key: "t:t3", layer: "F.Cu" });
    expect(paintBoard(BOARD, { side: "back" }).hits.pick([55, 48.73], 0.1)?.data).toMatchObject({ key: "t:t1", layer: "B.Cu" });
    expect(front.hits.pick([65, 40.1], 0.2)?.data).toMatchObject({ kind: "track", net: 1 });
    expect(front.hits.pick([85, 85], 0.1)?.data).toMatchObject({ kind: "zone", net: 1 });
  });

  it("fits to the board outline rather than the page", () => {
    expect(front.boardBounds).toEqual({ minX: -0.05, minY: -0.05, maxX: 100.05, maxY: 100.05 });
  });

  it("keeps texts on non-side-specific layers readable from the back", () => {
    const back = paintBoard(BOARD, { side: "back" });
    const frontText = layerBounds(front.list, "User.1")!;
    const backText = layerBounds(back.list, "User.1")!;
    // Mirrored about its anchor and shifted by its width: the same area on the board.
    expect(backText.minX).toBeCloseTo(frontText.minX, 1);
    expect(backText.maxX).toBeCloseTo(frontText.maxX, 1);
    expect(layerBounds(back.list, "F.SilkS")).toEqual(layerBounds(front.list, "F.SilkS"));
  });
});

/*
 * A footprint is picked by the box around its graphics and pads. A circle
 * went into the box as the two corners of its own box, turned with the
 * footprint: at 45 degrees those two lie on one horizontal line, and the box
 * had no height. An arc went in as its three points.
 */
describe("the pick box of a footprint", () => {
  const board = (angle: number, graphic: string) =>
    paintBoard(
      parseBoard(`(kicad_pcb (version 20240108) (generator "pcbnew") (generator_version "8.0")
        (general (thickness 1.6)) (paper "A4")
        (layers (0 "F.Cu" signal) (31 "B.Cu" signal) (37 "F.SilkS" user))
        (net 0 "")
        (footprint "Lib:Round" (layer "F.Cu") (uuid "fp1") (at 50 50 ${angle})
          (property "Reference" "M1" (at 0 -8 0) (layer "F.SilkS") (uuid "r1") (effects (font (size 1 1) (thickness 0.15))))
          ${graphic}))`),
    );
  const CIRCLE = `(fp_circle (center 0 0) (end 5 0) (stroke (width 0.12) (type solid)) (fill none) (layer "F.SilkS") (uuid "c1"))`;
  // From 0 degrees round through 180 to 90: three quarters of the same circle.
  const ARC = `(fp_arc (start 5 0) (mid -5 0) (end 0 5) (stroke (width 0.12) (type solid)) (layer "F.SilkS") (uuid "a1"))`;

  it.each([0, 30, 45, 90])("holds a circle whole when the footprint is turned %i degrees", (angle) => {
    const { hits } = board(angle, CIRCLE);

    for (const point of [[50, 45.5], [50, 54.5], [45.5, 50], [54.5, 50]] as Vec2[]) {
      expect(hits.pick(point, 0.1)?.data).toMatchObject({ kind: "footprint", ref: "M1" });
    }
    expect(hits.pick([50, 57], 0.1)).toBeUndefined();
  });

  it("reaches as far as an arc does, on the side its three points do not", () => {
    const { hits } = board(0, ARC);

    expect(hits.pick([50, 45.5], 0.1)?.data).toMatchObject({ kind: "footprint" });
    expect(hits.pick([50, 54.5], 0.1)?.data).toMatchObject({ kind: "footprint" });
    expect(hits.pick([50, 43], 0.1)).toBeUndefined();
  });
});

/*
 * Whose margin a pad takes: its own, else its footprint's, else the board's.
 * The same board was plotted with KiCad 9.0.7 (kicad-cli pcb export svg), and
 * the extents here are the ones measured in its F.Mask and F.Paste plots.
 */
describe("the mask and paste of pads, against KiCad's own plot", () => {
  const SMD = `(layers "F.Cu" "F.Paste" "F.Mask")`;
  const BAR = `(primitives (gr_poly (pts (xy 0 -0.5) (xy 2 -0.5) (xy 2 0.5) (xy 0 0.5)) (width 0) (fill yes)))`;
  const { list } = paintBoard(
    parseBoard(`(kicad_pcb (version 20240108) (generator "pcbnew") (generator_version "8.0")
      (general (thickness 1.6)) (paper "A4")
      (layers (0 "F.Cu" signal) (31 "B.Cu" signal) (35 "F.Paste" user) (39 "F.Mask" user) (44 "Edge.Cuts" user))
      (setup (pad_to_mask_clearance 0.05))
      (net 0 "")
      (footprint "T:RoundRect" (layer "F.Cu") (uuid "f1") (at 20 20)
        (pad "1" smd roundrect (at 0 0) (size 2 1) ${SMD} (roundrect_rratio 0.5) (solder_paste_margin_ratio 0.1) (uuid "a1")))
      (footprint "T:Custom" (layer "F.Cu") (uuid "f2") (at 40 20)
        (pad "1" smd custom (at 0 0) (size 1 1) ${SMD} (solder_mask_margin 0.2) (solder_paste_margin 0.1) (options (clearance outline) (anchor circle)) ${BAR} (uuid "a2")))
      (footprint "T:FpMargin" (layer "F.Cu") (uuid "f3") (at 60 20)
        (solder_mask_margin 0.3) (solder_paste_margin -0.1)
        (pad "1" smd rect (at 0 0) (size 1 1) ${SMD} (uuid "a3")))
      (footprint "T:PadOverFp" (layer "F.Cu") (uuid "f4") (at 80 20)
        (solder_mask_margin 0.3) (solder_paste_ratio -0.1)
        (pad "1" smd rect (at 0 0) (size 1 1) ${SMD} (solder_mask_margin 0.1) (uuid "a4"))))`),
  );
  /** The extent of what a layer draws within 8 mm of a footprint at (x, 20), about that point. */
  const around = (layer: string, x: number) => {
    const points: Vec2[] = [];
    for (const batch of list.layers.get(layer) ?? []) {
      const half = batch.width / 2;
      for (const shape of batch.shapes) {
        const own: Vec2[] = shape.kind === "circle" ? [[shape.center[0] - shape.radius, shape.center[1] - shape.radius], [shape.center[0] + shape.radius, shape.center[1] + shape.radius]] : shape.kind === "polygon" ? shape.rings.flat() : shape.points;
        for (const [px, py] of own) if (Math.abs(px - x) < 8) points.push([px - half - x, py - half - 20], [px + half - x, py + half - 20]);
      }
    }
    const b = pointsBounds(points)!;
    return [b.minX, b.minY, b.maxX, b.maxY].map((v) => Math.round(v * 1e6) / 1e6);
  };

  it("draws the copper of all four as the file gives it", () => {
    expect(around("pad:F.Cu", 20)).toEqual([-1, -0.5, 1, 0.5]);
    expect(around("pad:F.Cu", 40)).toEqual([-0.5, -0.5, 2, 0.5]);
    expect(around("pad:F.Cu", 60)).toEqual([-0.5, -0.5, 0.5, 0.5]);
  });

  it("takes the board's mask clearance for a pad and a footprint that give none", () => {
    expect(around("F.Mask", 20)).toEqual([-1.05, -0.55, 1.05, 0.55]);
  });

  it("takes the footprint's margins for a pad that gives none", () => {
    expect(around("F.Mask", 60)).toEqual([-0.8, -0.8, 0.8, 0.8]);
    expect(around("F.Paste", 60)).toEqual([-0.4, -0.4, 0.4, 0.4]);
  });

  it("takes the pad's own margin before its footprint's, and the footprint's paste ratio under its older name", () => {
    expect(around("F.Mask", 80)).toEqual([-0.6, -0.6, 0.6, 0.6]);
    expect(around("F.Paste", 80)).toEqual([-0.4, -0.4, 0.4, 0.4]);
  });

  it("grows a custom pad on the mask and the paste layer", () => {
    expect(around("F.Mask", 40)).toEqual([-0.7, -0.7, 2.2, 0.7]);
    expect(around("F.Paste", 40)).toEqual([-0.6, -0.6, 2.1, 0.6]);
  });

  it("grows a round rectangle by its paste ratio to 2.4 x 1.2 mm, and no taller", () => {
    expect(around("F.Paste", 20)).toEqual([-1.2, -0.6, 1.2, 0.6]);
  });
});
