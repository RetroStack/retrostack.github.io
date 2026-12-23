/** @jest-environment node */
import { copperLayers, expandLayers, parseLayerTable } from "@/tools/schematics/lib/kicad/board/boardLayers";
import { createBoardNets } from "@/tools/schematics/lib/kicad/board/parseBoard";
import { parseBoardShape, parseBoardText } from "@/tools/schematics/lib/kicad/board/parseBoardShapes";
import { parseFootprint, parsePad, type FootprintContext } from "@/tools/schematics/lib/kicad/board/parseFootprint";
import { parseSexpr } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

// The resolver a board gets, built the way the board parser builds it: from the
// file's own net table.
const { nets: netTable, resolver: nets } = createBoardNets(
  parseSexpr('(kicad_pcb (net 0 "") (net 1 "GND") (net 48 "/Address Decoder/~{RAS}") (net 85 "Net-(Q1-B)"))'),
);
const ctx: FootprintContext = { nets, copper: ["F.Cu", "B.Cu"] };

// Verbatim (reflowed) from the TRS-80 board: R27 in the Video Mixer sheet.
const R27 = `(footprint "RetroStackLibrary:TRS80_Model_I_R_0.25W" (layer "F.Cu") (uuid "0312a27a") (at 38.481 87.61)
  (property "Reference" "R27" (at 12.394 -0.06 0) (unlocked yes) (layer "F.SilkS") (uuid "5365e7f8")
    (effects (font (size 1.5 1.7) (thickness 0.35) (bold yes)) (justify right)))
  (property "Value" "330" (at 0.079 0.06 0) (unlocked yes) (layer "F.Fab") (uuid "1dd8d42b") (effects (font (size 1 1) (thickness 0.15))))
  (property "Footprint" "" (at 0 0 0) (layer "F.Fab") (hide yes) (uuid "4663df42") (effects (font (size 1.27 1.27) (thickness 0.15))))
  (property ki_fp_filters "R_*")
  (path "/1877028c-ddc2-43ad-b4b6-3d47d856cb44/f23b5b44-0891-4bfb-8cc7-603f3d6a25b8/d20319aa-9784-4164-9cda-f3cb2406ea6e")
  (sheetname "Video Mixer") (sheetfile "VideoMixer.kicad_sch")
  (attr through_hole)
  (fp_line (start -3 0) (end -4.953 0) (stroke (width 0.5) (type default)) (layer "F.SilkS") (uuid "3fe974bd"))
  (fp_rect (start -6.9 -1.173) (end 6.9 1.173) (stroke (width 0.05) (type default)) (fill none) (layer "F.CrtYd") (uuid "17de8646"))
  (fp_text user "\${REFERENCE}" (at 8.199 0.06 0) (unlocked yes) (layer "F.Fab") (uuid "f1c8bc0c") (effects (font (size 1 1) (thickness 0.15))))
  (pad "1" thru_hole circle (at -6 0) (size 1.524 1.524) (drill 0.762) (layers "*.Cu" "*.Mask") (remove_unused_layers yes)
    (keep_end_layers no) (zone_layer_connections) (net 85 "Net-(Q1-B)") (pintype "passive") (uuid "2d006b4d"))
  (pad "2" thru_hole circle (at 6 0) (size 1.524 1.524) (drill 0.762) (layers "*.Cu" "*.Mask") (net 1 "GND") (pintype "passive") (uuid "7d73d53b")))`;

describe("board layers", () => {
  it("reads the layer table by name and orders the copper stack", () => {
    const layers = parseLayerTable(parseSexpr('(layers (0 "F.Cu" signal) (31 "B.Cu" signal) (37 "F.SilkS" user "F.Silkscreen") (44 "Edge.Cuts" user))'));
    expect(layers[2]).toEqual({ id: 37, name: "F.SilkS", type: "user", userName: "F.Silkscreen" });
    const nine = parseLayerTable(parseSexpr('(layers (0 "F.Cu" signal) (4 "In1.Cu" signal) (6 "In2.Cu" signal) (2 "B.Cu" signal))'));
    expect(copperLayers(nine)).toEqual(["F.Cu", "In1.Cu", "In2.Cu", "B.Cu"]);
  });

  it("expands wildcards against the board's copper layers", () => {
    expect(expandLayers(["*.Cu", "*.Mask"], ["F.Cu", "B.Cu"])).toEqual(["F.Cu", "B.Cu", "F.Mask", "B.Mask"]);
    expect(expandLayers(["*In.Cu", "F&B.Cu"], ["F.Cu", "In1.Cu", "B.Cu"])).toEqual(["In1.Cu", "F.Cu", "B.Cu"]);
  });
});

describe("net resolver", () => {
  it("resolves by name first, then by code, and supports name-only KiCad 10 nets", () => {
    expect(nets.resolve(parseSexpr('(net 85 "Net-(Q1-B)")'))).toBe(3);
    expect(nets.resolve(parseSexpr("(net 48)"))).toBe(2);
    expect(nets.resolve(parseSexpr('(net "GND")'))).toBe(1);
    expect(nets.resolve(undefined)).toBe(0);
  });

  it("gives a name first seen on an item a net of its own, once", () => {
    // KiCad 10 writes no net table at all, so the items are where names appear.
    const before = netTable.length;

    const first = nets.resolve(parseSexpr('(net "Net-(U7-Pad3)")'));
    expect(first).toBe(before);
    expect(netTable[first]).toEqual({ name: "Net-(U7-Pad3)" });
    expect(nets.resolve(parseSexpr('(net "Net-(U7-Pad3)")'))).toBe(first);
    expect(netTable).toHaveLength(before + 1);
  });
});

describe("parseFootprint", () => {
  const fp = parseFootprint(parseSexpr(R27), ctx)!;

  it("reads identity, sheet link and attributes", () => {
    expect(fp).toMatchObject({
      libId: "RetroStackLibrary:TRS80_Model_I_R_0.25W",
      at: [38.481, 87.61],
      angle: 0,
      layer: "F.Cu",
      reference: "R27",
      value: "330",
      sheetName: "Video Mixer",
      sheetFile: "VideoMixer.kicad_sch",
      attributes: ["through_hole"],
    });
    expect(fp.path).toMatch(/^\/1877028c.*\/d20319aa-9784-4164-9cda-f3cb2406ea6e$/);
    expect(fp.properties.ki_fp_filters).toBe("R_*");
  });

  it("keeps field and fp_text positions relative, marks unlocked texts and hidden fields", () => {
    const ref = fp.texts.find((t) => t.kind === "Reference")!;
    expect(ref).toMatchObject({ text: "R27", at: [12.394, -0.06], layer: "F.SilkS", keepUpright: false });
    expect(ref.effects).toMatchObject({ height: 1.5, width: 1.7, thickness: 0.35, bold: true, hJustify: "right" });
    expect(fp.texts.find((t) => t.kind === "Footprint")?.hidden).toBe(true);
    expect(fp.texts.find((t) => t.kind === "user")).toMatchObject({ text: "${REFERENCE}", layer: "F.Fab" });
    expect(fp.texts.some((t) => t.kind === "ki_fp_filters")).toBe(false);
  });

  it("reads graphics and pads with expanded layers, drills and nets", () => {
    expect(fp.graphics.map((g) => [g.kind, g.layer, g.fill])).toEqual([
      ["line", "F.SilkS", false],
      ["rect", "F.CrtYd", false],
    ]);
    expect(fp.pads).toEqual([
      {
        number: "1",
        type: "thru_hole",
        shape: "circle",
        at: [-6, 0],
        angle: 0,
        size: [1.524, 1.524],
        drill: { oval: false, size: [0.762, 0.762] },
        layers: ["F.Cu", "B.Cu", "F.Mask", "B.Mask"],
        net: 3,
        pinType: "passive",
        unusedLayers: { keepEndLayers: false, zoneLayers: [] },
        uuid: "2d006b4d",
      },
      expect.objectContaining({ number: "2", net: 1 }),
    ]);
  });
});

describe("parsePad", () => {
  it("turns a chamfered roundrect edge-connector pad into chamfered_rect", () => {
    const pad = parsePad(
      parseSexpr(
        '(pad "1" connect roundrect (at -24.13 2.54 180) (size 1.6 9) (layers "B.Cu" "B.Mask") (roundrect_rratio 0) (chamfer_ratio 0.1) (chamfer top_left top_right) (net 48 "/Address Decoder/~{RAS}") (pinfunction "Pin_1") (pintype "passive"))',
      ),
      ctx,
    )!;
    expect(pad).toMatchObject({
      type: "connect",
      shape: "chamfered_rect",
      angle: 180,
      roundrectRatio: 0,
      chamferRatio: 0.1,
      chamfer: ["top_left", "top_right"],
      net: 2,
      pinFunction: "Pin_1",
    });
    expect(pad.drill).toBeUndefined();
  });

  it("reads oval drills with offsets, trapezoid deltas and custom primitives", () => {
    const pad = parsePad(
      parseSexpr(
        '(pad "3" thru_hole custom (at 0 0 90) (size 1 1) (drill oval 1.2 0.8 (offset 0.1 0)) (layers "*.Cu") (options (clearance outline) (anchor rect)) (primitives (gr_poly (pts (xy 0 0) (xy 1 0) (xy 1 1)) (width 0) (fill yes)) (gr_bbox (start 0 0) (end 1 1))))',
      ),
      ctx,
    )!;
    expect(pad.drill).toEqual({ oval: true, size: [1.2, 0.8], offset: [0.1, 0] });
    expect(pad.customAnchor).toBe("rect");
    expect(pad.primitives).toHaveLength(1);
    expect(pad.primitives![0]).toMatchObject({ kind: "poly", fill: true });
    const trapezoid = parsePad(parseSexpr('(pad "4" smd trapezoid (at 0 0) (size 2 1) (rect_delta 0.2 0) (layers "F.Cu"))'), ctx)!;
    expect(trapezoid.rectDelta).toEqual([0.2, 0]);
  });

  it("reads the margins a footprint gives all its pads, the paste ratio under either of its names", () => {
    // 259 footprints of KiCad 9's own libraries carry these; two still use the older solder_paste_ratio.
    const withMargins = (extra: string) => parseFootprint(parseSexpr(`(footprint "T:M" (layer "F.Cu") (at 0 0) ${extra} (pad "1" smd rect (at 0 0) (size 1 1) (layers "F.Cu" "F.Mask")))`), ctx)!;

    expect(withMargins("(solder_mask_margin 0.3) (solder_paste_margin -0.1) (solder_paste_margin_ratio -0.05)")).toMatchObject({
      solderMaskMargin: 0.3,
      solderPasteMargin: -0.1,
      solderPasteMarginRatio: -0.05,
    });
    expect(withMargins("(solder_paste_ratio -0.1)").solderPasteMarginRatio).toBe(-0.1);
    // A pad's own margin stays the pad's, and a footprint that gives none says nothing.
    expect(withMargins("").solderMaskMargin).toBeUndefined();
    expect(parseFootprint(parseSexpr('(footprint "T:M" (layer "F.Cu") (at 0 0) (pad "1" smd rect (at 0 0) (size 1 1) (layers "F.Cu") (solder_mask_margin 0.1)))'), ctx)!).toMatchObject({
      pads: [{ solderMaskMargin: 0.1 }],
    });
    expect("solderMaskMargin" in parseFootprint(parseSexpr('(footprint "T:M" (layer "F.Cu") (at 0 0) (pad "1" smd rect (at 0 0) (size 1 1) (layers "F.Cu") (solder_mask_margin 0.1)))'), ctx)!).toBe(false);
  });

  it("reads which copper layers a through-hole pad may drop, in KiCad 8 and 7 syntax", () => {
    const k8 = parsePad(parseSexpr('(pad "1" thru_hole roundrect (at 0 0) (size 1.6 3) (drill 1) (layers "*.Cu") (remove_unused_layers yes) (keep_end_layers no) (zone_layer_connections "B.Cu"))'), ctx)!;
    expect(k8.unusedLayers).toEqual({ keepEndLayers: false, zoneLayers: ["B.Cu"] });
    const k7 = parsePad(parseSexpr('(pad "1" thru_hole circle (at 0 0) (size 1.6 1.6) (drill 1) (layers "*.Cu") (remove_unused_layers) (keep_end_layers))'), ctx)!;
    expect(k7.unusedLayers).toEqual({ keepEndLayers: true, zoneLayers: [] });
    const kept = parsePad(parseSexpr('(pad "1" thru_hole circle (at 0 0) (size 1.6 1.6) (drill 1) (layers "*.Cu") (remove_unused_layers no))'), ctx)!;
    expect(kept.unusedLayers).toBeUndefined();
  });
});

describe("board shapes and text", () => {
  it("applies KiCad's legacy fill rules and minimum widths", () => {
    const rect = parseBoardShape(parseSexpr('(gr_rect (start 0 0) (end 1 1) (layer "F.SilkS"))'))!;
    const poly = parseBoardShape(parseSexpr('(gr_poly (pts (xy 0 0) (xy 1 0) (xy 1 1)) (layer "Edge.Cuts"))'))!;
    const circle = parseBoardShape(parseSexpr('(gr_circle (center 0 0) (end 3 4) (stroke (width 0.1) (type solid)) (fill no) (layer "Edge.Cuts"))'))!;
    expect(rect.fill).toBe(true);
    expect(poly).toMatchObject({ fill: false, width: 0.1 });
    expect(circle).toMatchObject({ kind: "circle", radius: 5, fill: false });
  });

  it("reads mirrored board text on the back copper", () => {
    const text = parseBoardText(
      parseSexpr('(gr_text "1700069" (at 176.075 66.925 0) (layer "B.Cu") (uuid "04205e04") (effects (font (size 3.4 3.8) (thickness 0.5)) (justify mirror)))'),
      false,
    )!;
    expect(text).toMatchObject({ kind: "text", text: "1700069", layer: "B.Cu", angle: 0 });
    expect(text.effects).toMatchObject({ height: 3.4, width: 3.8, mirror: true, hJustify: "center" });
    expect(text.keepUpright).toBeUndefined();
  });

  it("keeps knockout flags and outline-font render caches", () => {
    const text = parseBoardText(
      parseSexpr('(gr_text "X" (at 0 0) (layer "F.SilkS" knockout) (effects (font (face "Arial") (size 1 1))) (render_cache "X" 0 (polygon (pts (xy 0 0) (xy 1 0) (xy 1 1)))))'),
      false,
    )!;
    expect(text.knockout).toBe(true);
    expect(text.renderCache).toEqual([[[0, 0], [1, 0], [1, 1]]]);
  });
});
