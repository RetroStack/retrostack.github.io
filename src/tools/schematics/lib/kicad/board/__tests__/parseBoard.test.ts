/** @jest-environment node */
import { parseBoard } from "@/tools/schematics/lib/kicad/board/parseBoard";

const BOARD = `(kicad_pcb (version 20240108) (generator "pcbnew") (generator_version "8.0")
  (general (thickness 1.6) (legacy_teardrops no))
  (paper "USLetter")
  (title_block (title "TRS-80 Model I Rev G") (rev "E1C"))
  (layers (0 "F.Cu" signal) (31 "B.Cu" signal) (37 "F.SilkS" user "F.Silkscreen") (44 "Edge.Cuts" user) (52 "User.3" user))
  (setup (pad_to_mask_clearance 0.05) (pcbplotparams (layerselection 0x00010fc_ffffffff)))
  (net 0 "")
  (net 1 "GND")
  (net 45 "/D2")
  (footprint "Lib:R" (layer "F.Cu") (uuid "fp1") (at 10 20 90)
    (property "Reference" "R1" (at 0 -2 90) (layer "F.SilkS") (effects (font (size 1 1))))
    (zone (net 1) (net_name "GND") (layer "F.Cu") (hatch edge 0.5) (polygon (pts (xy 0 0) (xy 1 0) (xy 1 1))))
    (pad "1" thru_hole circle (at 0 0 90) (size 1.5 1.5) (drill 0.8) (layers "*.Cu" "*.Mask") (net 45 "/D2")))
  (gr_line (start -16 45) (end 391 45) (stroke (width 0.1) (type default)) (layer "Edge.Cuts") (uuid "e1"))
  (gr_arc (start 0 0) (mid 1 1) (end 2 0) (stroke (width 0.1) (type default)) (layer "Edge.Cuts"))
  (gr_text "Replicated By:" (at 10 10 0) (layer "B.Cu") (effects (font (size 1 1)) (justify mirror)))
  (segment (start 1 1) (end 2 2) (width 0.5) (layer "F.Cu") (net 45) (uuid "s1"))
  (arc (start 0 0) (mid 1 1) (end 2 0) (width 0.25) (layer "B.Cu") (net 1) (uuid "a1"))
  (segment (start 0 0) (end 1 1) (width 0.2) (layer "F.SilkS") (net 0))
  (via (at 5 5) (size 2) (drill 1) (layers "F.Cu" "B.Cu") (free yes) (net 1) (uuid "v1"))
  (via micro (at 6 6) (size 0.3) (drill 0.1) (layers "F.Cu" "In1.Cu") (net 45))
  (via (at 7 7) (size 0.6) (drill 0.3) (layers "F.Cu" "B.Cu") (remove_unused_layers yes) (keep_end_layers yes) (net 1))
  (zone (net 1) (net_name "GND") (layers "F&B.Cu") (uuid "z1") (name "GND pour") (hatch full 0.508) (priority 2)
    (connect_pads (clearance 0.5)) (min_thickness 0.25) (filled_areas_thickness no)
    (fill yes (thermal_gap 0.5) (thermal_bridge_width 0.5))
    (polygon (pts (xy 0 0) (xy 10 0) (xy 10 10) (xy 0 10)))
    (filled_polygon (layer "F.Cu") (pts (xy 1 1) (xy 9 1) (xy 9 9)))
    (filled_polygon (layer "B.Cu") (island) (pts (xy 2 2) (xy 8 2) (xy 8 8))))
  (zone (net 0) (net_name "") (layer "F.Cu") (name "GND Lock1") (hatch edge 0.5)
    (keepout (tracks not_allowed) (vias not_allowed) (pads allowed) (copperpour not_allowed) (footprints allowed))
    (polygon (pts (xy 0 0) (xy 1 0) (xy 1 1))))
  (dimension (type aligned) (layer "User.3") (uuid "d1") (pts (xy -16 40) (xy 391 40)) (height -3)
    (gr_text "407.0000 mm" (at 187.5 36 0) (layer "User.3") (effects (font (size 1 1))))
    (format (units 3) (units_format 1) (precision 4))
    (style (thickness 0.1) (arrow_length 1.27) (text_position_mode 0) (extension_height 0.58642) (extension_offset 0.5) keep_text_aligned))
  (dimension (type orthogonal) (layer "Dwgs.User") (pts (xy 0 0) (xy 10 3)) (height 5) (orientation 1)
    (style (thickness 0.1) (arrow_length 1.27) (text_position_mode 0) (extension_height 0.58642) (extension_offset 0.5)))
  (group "" (id "g1") (members "e1"))
  (target plus (at 0 0) (size 5) (width 0.1) (layer "Edge.Cuts"))
)`;

describe("parseBoard", () => {
  const board = parseBoard(BOARD);

  it("reads header, setup, paper, title block, layers and the net table", () => {
    expect(board).toMatchObject({ version: 20240108, generatorVersion: "8.0", thickness: 1.6 });
    expect(board.setup.padToMaskClearance).toBe(0.05);
    expect(board.paper.name).toBe("USLetter");
    expect(board.titleBlock.rev).toBe("E1C");
    expect(board.layers.map((l) => l.name)).toEqual(["F.Cu", "B.Cu", "F.SilkS", "Edge.Cuts", "User.3"]);
    expect(board.nets).toEqual([{ name: "" }, { code: 1, name: "GND" }, { code: 45, name: "/D2" }]);
  });

  it("reads tracks and arcs on copper and drops tracks on other layers", () => {
    expect(board.tracks).toEqual([
      { kind: "segment", start: [1, 1], end: [2, 2], width: 0.5, layer: "F.Cu", net: 2, uuid: "s1" },
      { kind: "arc", start: [0, 0], mid: [1, 1], end: [2, 0], width: 0.25, layer: "B.Cu", net: 1, uuid: "a1" },
    ]);
    expect(board.skipped).toEqual({ segment: 1, target: 1 });
  });

  it("reads through and micro vias with their span and net", () => {
    expect(board.vias).toEqual([
      { at: [5, 5], size: 2, drill: 1, layers: ["F.Cu", "B.Cu"], viaType: "through", net: 1, free: true, uuid: "v1" },
      { at: [6, 6], size: 0.3, drill: 0.1, layers: ["F.Cu", "In1.Cu"], viaType: "micro", net: 2 },
      expect.objectContaining({ at: [7, 7] }),
    ]);
  });

  it("reads zones with outlines, per-layer fills, hatch, priority and keepouts", () => {
    const [pour, keepout] = board.zones;
    expect(pour).toMatchObject({
      net: 1,
      netName: "GND",
      layers: ["F.Cu", "B.Cu"],
      name: "GND pour",
      priority: 2,
      hatch: { style: "full", pitch: 0.508 },
      keepout: false,
    });
    expect(pour!.outline).toEqual([[[0, 0], [10, 0], [10, 10], [0, 10]]]);
    expect(pour!.fills.map((f) => f.layer)).toEqual(["F.Cu", "B.Cu"]);
    expect(pour!.fillOutlineWidth).toBeUndefined();
    expect(keepout).toMatchObject({ keepout: true, net: 0, name: "GND Lock1" });
  });

  it("keeps footprint zones in board coordinates and resolves pad nets", () => {
    const [fp] = board.footprints;
    expect(fp!.zones[0]).toMatchObject({ net: 1, layers: ["F.Cu"] });
    expect(fp!.pads[0]!.net).toBe(2);
  });

  it("reads board graphics, mirrored text and dimensions", () => {
    expect(board.graphics.map((g) => `${g.kind}/${g.layer}`)).toEqual(["line/Edge.Cuts", "arc/Edge.Cuts"]);
    expect(board.texts[0]).toMatchObject({ text: "Replicated By:", layer: "B.Cu" });
    expect(board.texts[0]!.effects.mirror).toBe(true);
    expect(board.dimensions[0]).toMatchObject({
      kind: "aligned",
      layer: "User.3",
      points: [[-16, 40], [391, 40]],
      height: -3,
      width: 0.1,
      arrowLength: 1.27,
      extensionOffset: 0.5,
    });
    expect(board.dimensions[0]!.text?.text).toBe("407.0000 mm");
    expect(board.dimensions[0]!.orientation).toBeUndefined();
    expect(board.dimensions[1]).toMatchObject({ kind: "orthogonal", orientation: "vertical" });
  });

  it("reads vias that drop unused copper layers", () => {
    expect(board.vias[2]!.unusedLayers).toEqual({ keepEndLayers: true, zoneLayers: [] });
    expect(board.vias[0]!.unusedLayers).toBeUndefined();
  });

  it("registers nets that KiCad 10 names only on items", () => {
    const k10 = parseBoard(`(kicad_pcb (version 20260206) (layers (0 "F.Cu" signal) (2 "B.Cu" signal))
      (segment (start 0 0) (end 1 0) (width 0.2) (layer "F.Cu") (net "CLK"))
      (via (at 1 0) (size 0.6) (drill 0.3) (layers "F.Cu" "B.Cu") (net "CLK")))`);
    expect(k10.nets).toEqual([{ name: "" }, { name: "CLK" }]);
    expect(k10.tracks[0]!.net).toBe(1);
    expect(k10.vias[0]!.net).toBe(1);
  });

  it("marks pre-KiCad-6 fills that need the min-thickness outline", () => {
    const old = parseBoard(`(kicad_pcb (version 20171130) (layers (0 "F.Cu" signal))
      (zone (net 0) (net_name "") (layer "F.Cu") (min_thickness 0.254) (polygon (pts (xy 0 0) (xy 1 0) (xy 1 1)))
        (filled_polygon (pts (xy 0 0) (xy 1 0) (xy 1 1)))))`);
    expect(old.zones[0]!.fillOutlineWidth).toBe(0.254);
  });

  it("rejects non-board input", () => {
    expect(() => parseBoard("(kicad_sch (version 1))")).toThrow(/Not a KiCad board/);
  });
});
