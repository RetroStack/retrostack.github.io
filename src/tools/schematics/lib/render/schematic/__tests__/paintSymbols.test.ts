/** @jest-environment node */
import { pointsBounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { DisplayList } from "@/tools/schematics/lib/render/core/displayList";
import { hierLabelShape } from "@/tools/schematics/lib/render/schematic/paintLabels";
import { paintSchematicPage } from "@/tools/schematics/lib/render/schematic/paintSchematicPage";
import { symbolVariables } from "@/tools/schematics/lib/render/schematic/paintSymbols";
import type { PlacedSymbol } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { schematicStyle } from "@/tools/schematics/lib/render/schematic/schematicStyle";

const font = `(effects (font (size 1.27 1.27)))`;
const SHEET = parseSchematic(
  `(kicad_sch (version 20231120) (generator "eeschema") (uuid "root") (paper "A4")
  (lib_symbols
    (symbol "T:G" (pin_names (offset 0.254)) (in_bom yes) (on_board yes)
      (property "Reference" "U" (at 0 0 0) ${font})
      (symbol "G_0_1" (rectangle (start -2.54 2.54) (end 2.54 -2.54) (stroke (width 0.254) (type default)) (fill (type background))))
      (symbol "G_1_1" (pin input inverted (at -5.08 0 0) (length 2.54) (name "A" ${font}) (number "1" ${font})))
      (symbol "G_2_1" (pin output line (at 5.08 0 180) (length 2.54) (name "Y" ${font}) (number "2" ${font})))))
  (symbol (lib_id "T:G") (at 100 50 0) (unit 2) (in_bom yes) (on_board yes) (dnp no) (uuid "s2")
    (property "Reference" "U7" (at 100 45 0) ${font})
    (property "Value" "G" (at 100 55 0) ${font})
    (pin "2" (uuid "p2"))
    (instances (project "p" (path "/root" (reference "U7") (unit 2)))))
  (symbol (lib_id "T:G") (at 100 80 0) (unit 1) (in_bom yes) (on_board yes) (dnp no) (uuid "s1")
    (property "Reference" "U7" (at 100 75 0) ${font})
    (property "Value" "G" (at 100 85 0) ${font})
    (pin "1" (uuid "p1"))
    (instances (project "p" (path "/root" (reference "U7") (unit 1)))))
  (sheet (at 150 20) (size 20 10) (stroke (width 0.1524) (type solid)) (fill (color 255 255 194 1)) (uuid "sh1")
    (property "Sheetname" "CPU" (at 150 19.3 0) (effects (font (size 1.27 1.27)) (justify left bottom)))
    (property "Sheetfile" "cpu.kicad_sch" (at 150 30.6 0) (effects (font (size 1.27 1.27)) (justify left top)))
    (pin "CLK" input (at 150 25 180) (effects (font (size 1.27 1.27)) (justify left)) (uuid "sp1"))))`,
  "t.kicad_sch",
);

const page = () =>
  paintSchematicPage(SHEET, { style: schematicStyle(), sheetPath: "/root", netOf: (key) => (key === "p:s2/2" ? 9 : -1) });
const layerPoints = (list: DisplayList, layer: string): Vec2[] =>
  (list.layers.get(layer) ?? []).flatMap((b) => b.shapes.flatMap((s) => (s.kind === "polyline" ? s.points : [])));

describe("paintSchematicPage symbols", () => {
  const { list, hits } = page();

  it("draws only the placed unit's pins and makes them pickable with their net", () => {
    expect(hits.pick([103.8, 50], 0.1)?.data).toEqual({ kind: "pin", key: "p:s2/2", net: 9 });
    expect(hits.pick([98.5, 48], 0.1)?.data.kind).toBe("symbol");
  });

  it("puts inside pin names past the root and numbers above the pin line", () => {
    const names = pointsBounds(layerPoints(list, "pin_name").filter(([, y]) => y < 60))!;
    // Output pin at (105.08, 50) pointing left; body edge at 102.54, name offset 0.254.
    expect(names.maxX).toBeLessThan(102.54 - 0.254);
    expect(names.minY).toBeLessThan(50);
    expect(names.maxY).toBeGreaterThan(50);
    const numbers = pointsBounds(layerPoints(list, "pin_number").filter(([, y]) => y < 60))!;
    expect(numbers.maxY).toBeLessThan(50 - 0.1016);
    expect((numbers.minX + numbers.maxX) / 2).toBeCloseTo(103.81, 1);
  });

  it("draws the inversion bubble of an inverted pin with the pin symbol size", () => {
    const circles = (list.layers.get("device") ?? []).flatMap((b) => b.shapes.filter((s) => s.kind === "circle"));
    expect(circles).toEqual([{ kind: "circle", center: [97.46 - 0.635, 80], radius: 0.635 }].map((c) => ({ ...c, center: expect.anything() })));
    const bubble = circles[0]!;
    expect(bubble.kind === "circle" && bubble.center[0]).toBeCloseTo(97.46 - 0.635, 9);
  });

  it("adds the unit letter to references of multi-unit symbols", () => {
    const refs = (list.layers.get("reference") ?? []).flatMap((b) => b.shapes);
    // "U7B" and "U7A" have three glyphs each, more strokes than a bare "U7" would give.
    expect(refs.length).toBeGreaterThan(4);
  });
});

describe("paintSchematicPage sheets", () => {
  const { list, hits } = page();

  it("draws sheet pins with the opposite hierarchical flag, pointing into the sheet, in the sheet-label colour", () => {
    const batches = list.layers.get("sheet_label") ?? [];
    expect(new Set(batches.map((b) => b.role))).toEqual(new Set(["sheet_label"]));
    const outline = batches.flatMap((b) => b.shapes).find((s) => s.kind === "polyline" && s.points.length === 6)!;
    expect(outline.kind === "polyline" && outline.points).toEqual(hierLabelShape("output", "right", [150, 25], 1.27));
    expect(hits.pick([151, 25], 0.05)?.data).toEqual({ kind: "sheetPin", key: "sp:sp1", net: -1 });
  });

  it("colours a bus sheet pin's name like a bus but keeps its shape in the sheet-label colour", () => {
    const bus = paintSchematicPage(SHEET, { style: schematicStyle(), sheetPath: "/root", isBus: (key) => key === "sp:sp1" }).list;
    const roles = (bus.layers.get("sheet_label") ?? []).map((b) => [b.role, b.shapes.some((s) => s.kind === "polyline" && s.points.length === 6)]);
    expect(roles).toContainEqual(["sheet_label", true]);
    expect(roles).toContainEqual(["bus", false]);
  });

  it("fills the sheet with its colour and labels the file name", () => {
    expect((list.layers.get("sheet_background") ?? []).map((b) => b.role)).toEqual(["rgba:255,255,194,1"]);
    expect(layerPoints(list, "sheet_filename").length).toBeGreaterThan(layerPoints(list, "sheet_name").length);
    expect(hits.pick([160, 27], 0.05)?.data).toEqual({ kind: "sheet", key: "sh1", net: -1 });
  });
});

/*
 * A symbol is picked by the box around its body, and the same box carries
 * the cross of a part that is not populated. The box took an arc for its
 * three points, start, middle and end, so an arc that turns through three
 * quarters of a circle reached well past it: half the body could not be
 * clicked, and the cross was drawn over the other half alone.
 */
describe("the pick box of a symbol whose body is an arc", () => {
  // A circle of radius 5 about the symbol's origin, less one quarter: from 0 degrees round through 180 to 90.
  const sheet = parseSchematic(
    `(kicad_sch (version 20231120) (generator "eeschema") (uuid "root") (paper "A4")
    (lib_symbols
      (symbol "T:C" (in_bom yes) (on_board yes)
        (property "Reference" "X" (at 0 0 0) ${font})
        (symbol "C_0_1" (arc (start 5 0) (mid -5 0) (end 0 5) (stroke (width 0.254) (type default)) (fill (type none))))))
    (symbol (lib_id "T:C") (at 100 50 0) (unit 1) (in_bom yes) (on_board yes) (dnp no) (uuid "c1")
      (property "Reference" "X1" (at 100 40 0) ${font})
      (instances (project "p" (path "/root" (reference "X1") (unit 1))))))`,
    "t.kicad_sch",
  );
  const { hits } = paintSchematicPage(sheet, { style: schematicStyle(), sheetPath: "/root", netOf: () => -1 });

  it("reaches as far as the arc does, on the side its three points do not", () => {
    // Above and below the origin, just inside the circle: one of the two is the side the arc bulges to.
    expect(hits.pick([100, 45.5], 0.1)?.data.kind).toBe("symbol");
    expect(hits.pick([100, 54.5], 0.1)?.data.kind).toBe("symbol");
    expect(hits.pick([95.5, 50], 0.1)?.data.kind).toBe("symbol");
  });

  it("reaches no further", () => {
    expect(hits.pick([100, 43], 0.1)).toBeUndefined();
    expect(hits.pick([100, 57], 0.1)).toBeUndefined();
  });
});

/*
 * A text box inside a library symbol (KiCad 7 on). It was read into the
 * symbol and painted by nothing, so the symbol lost the box's frame, its fill
 * and its text, and no report said so: the token was one the reader knows.
 */
describe("a text box inside a library symbol", () => {
  const stroke = `(stroke (width 0.2) (type default))`;
  /** A symbol with one text box in the part every unit shares, and one that belongs to unit 2 alone. */
  const sheetWith = (text: string, placing = `(at 100 50 0)`, dnp = "no") =>
    parseSchematic(
      `(kicad_sch (version 20231120) (generator "eeschema") (uuid "root") (paper "A4")
      (lib_symbols
        (symbol "T:B" (in_bom yes) (on_board yes)
          (property "Reference" "N" (at 0 20 0) ${font})
          (symbol "B_0_1" (text_box "${text}" (at 2 2 0) (size 10 4) ${stroke} (fill (type background)) ${font}))
          (symbol "B_2_1" (text_box "TWO" (at 30 30 0) (size 10 4) ${stroke} (fill (type none)) ${font}))))
      (symbol (lib_id "T:B") ${placing} (unit 1) (in_bom yes) (on_board yes) (dnp ${dnp}) (uuid "b1")
        (property "Reference" "N1" (at 100 20 0) (effects (font (size 1.27 1.27)) (hide yes)))
        (instances (project "p" (path "/root" (reference "N1") (unit 1))))))`,
      "t.kicad_sch",
    );
  const painted = (sheet: ReturnType<typeof parseSchematic>) => paintSchematicPage(sheet, { style: schematicStyle(), sheetPath: "/root", netOf: () => -1 }).list;
  const batches = (list: DisplayList, layer: string) => list.layers.get(layer) ?? [];
  const lines = (list: DisplayList, layer: string): Vec2[][] => batches(list, layer).flatMap((b) => b.shapes.flatMap((s) => (s.kind === "polyline" ? [s.points] : [])));
  /** The strokes one drawing has and the other has not: the text's glyphs. */
  const glyphs = (withText: DisplayList, without: DisplayList): Vec2[] => {
    const known = new Set(lines(without, "device").map((points) => JSON.stringify(points)));
    return lines(withText, "device").filter((points) => !known.has(JSON.stringify(points))).flat();
  };
  const round = (bounds: ReturnType<typeof pointsBounds>) => bounds && [bounds.minX, bounds.minY, bounds.maxX, bounds.maxY].map((value) => Math.round(value * 1000) / 1000);

  // In the library the box is 10 by 4 from (2, 2), y upwards: on the sheet, at (100, 50), it lies from (102, 44) to (112, 48).
  const FRAME = [102, 44, 112, 48];
  const list = painted(sheetWith("HELLO"));
  const empty = painted(sheetWith(""));

  it("has its frame drawn, where the symbol puts it", () => {
    expect(lines(list, "device").map((points) => round(pointsBounds(points)))).toContainEqual(FRAME);
  });

  it("has its fill drawn, as a symbol's body is", () => {
    const fills = batches(list, "device_background").filter((b) => b.role === "component_body").flatMap((b) => b.shapes.flatMap((s) => (s.kind === "polygon" ? s.rings : [])));

    expect(fills.map((ring) => round(pointsBounds(ring)))).toContainEqual(FRAME);
  });

  it("has its text drawn inside the frame, from the top left as a text box's is", () => {
    const text = pointsBounds(glyphs(list, empty))!;
    // The margin of a text box: half its stroke and three quarters of the text's height.
    const margin = 0.1 + 1.27 * 0.75;

    expect(text).toBeDefined();
    expect([text.minX > FRAME[0]!, text.maxX < FRAME[2]!, text.minY > FRAME[1]!, text.maxY < FRAME[3]!]).toEqual([true, true, true, true]);
    expect(text.minX).toBeCloseTo(FRAME[0]! + margin, 0);
    expect(text.minY).toBeCloseTo(FRAME[1]! + margin, 0);
  });

  it("is drawn in the symbol's colours", () => {
    const roles = batches(list, "device").filter((b) => b.shapes.some((s) => s.kind === "polyline" && JSON.stringify(round(pointsBounds(s.points))) === JSON.stringify(FRAME))).map((b) => b.role);

    expect(roles).toEqual(["component_outline"]);
  });

  it("is left out where it belongs to another unit", () => {
    // Unit 2's box would lie about (130, 20).
    expect(lines(list, "device").flat().filter(([x]) => x > 120)).toEqual([]);
  });

  it("wraps its text to the box", () => {
    const wrapped = pointsBounds(glyphs(painted(sheetWith("AAAA BBBB CCCC")), empty))!;
    const oneLine = pointsBounds(glyphs(list, empty))!;

    expect(wrapped.maxX).toBeLessThan(FRAME[2]!);
    expect(wrapped.maxY - wrapped.minY).toBeGreaterThan(1.5 * (oneLine.maxY - oneLine.minY));
  });

  it("turns with the symbol: on a symbol on its side the frame is upright and the text runs up it", () => {
    const turned = painted(sheetWith("HELLO", `(at 100 50 90)`));
    const frame = lines(turned, "device").map((points) => pointsBounds(points)!).find((b) => Math.abs(b.maxX - b.minX - 4) < 1e-6 && Math.abs(b.maxY - b.minY - 10) < 1e-6);
    const text = pointsBounds(glyphs(turned, painted(sheetWith("", `(at 100 50 90)`))))!;

    expect(frame).toBeDefined();
    expect([text.minX > frame!.minX, text.maxX < frame!.maxX, text.minY > frame!.minY, text.maxY < frame!.maxY]).toEqual([true, true, true, true]);
    expect(text.maxY - text.minY).toBeGreaterThan(text.maxX - text.minX);
  });

  it("is dimmed on a symbol that is not populated, frame and text", () => {
    const dnp = painted(sheetWith("HELLO", `(at 100 50 0)`, "yes"));
    const dimmed = batches(dnp, "device").filter((b) => b.role === "dim:component_outline").flatMap((b) => b.shapes.flatMap((s) => (s.kind === "polyline" ? [s.points] : [])));

    expect(dimmed.map((points) => round(pointsBounds(points)))).toContainEqual(FRAME);
    expect(batches(dnp, "device").filter((b) => b.role === "component_outline")).toEqual([]);
  });
});

/*
 * A pin's alternates. A library pin may list other definitions of itself,
 * each a name, an electrical type and a graphic style; a placed symbol
 * chooses one by name. The name was drawn and the connectivity went by the
 * type, but the pin itself was drawn as the library's first definition: one
 * whose chosen alternate is inverted had no bubble.
 */
describe("a pin with an alternate chosen", () => {
  /** A pin at the left of the symbol, a plain input, with two alternates; the placed symbol chooses `chosen`, or none. */
  const sheetWith = (chosen?: string) =>
    parseSchematic(
      `(kicad_sch (version 20231120) (generator "eeschema") (uuid "root") (paper "A4")
      (lib_symbols
        (symbol "T:A" (in_bom yes) (on_board yes)
          (property "Reference" "U" (at 0 20 0) ${font})
          (symbol "A_1_1" (pin input line (at -5.08 0 0) (length 2.54) (name "IO" ${font}) (number "1" ${font})
            (alternate "~{CS}" output inverted) (alternate "SPARE" no_connect line)))))
      (symbol (lib_id "T:A") (at 100 50 0) (unit 1) (in_bom yes) (on_board yes) (dnp no) (uuid "a1")
        (property "Reference" "U1" (at 100 20 0) (effects (font (size 1.27 1.27)) (hide yes)))
        (pin "1" (uuid "p1")${chosen ? ` (alternate "${chosen}")` : ""})
        (instances (project "p" (path "/root" (reference "U1") (unit 1))))))`,
      "t.kicad_sch",
    );
  const device = (chosen?: string) => (paintSchematicPage(sheetWith(chosen), { style: schematicStyle(), sheetPath: "/root", netOf: () => -1 }).list.layers.get("device") ?? []).flatMap((b) => b.shapes);
  const bubbles = (chosen?: string) => device(chosen).filter((shape) => shape.kind === "circle");
  /** Strokes of two points that run on a slant: the arms of a no-connect cross. */
  const slants = (chosen?: string) => device(chosen).filter((shape) => shape.kind === "polyline" && shape.points.length === 2 && shape.points[0]![0] !== shape.points[1]![0] && shape.points[0]![1] !== shape.points[1]![1]);

  it("is drawn as the library's own definition where the symbol chose none", () => {
    expect(bubbles()).toEqual([]);
    expect(slants()).toEqual([]);
  });

  it("has the bubble of an inverted alternate, at the root of the pin", () => {
    const [bubble, ...more] = bubbles("~{CS}");

    expect(more).toEqual([]);
    // The pin runs from (94.92, 50) to its root at (97.46, 50); the bubble is the size of the pin's number text halved.
    expect(bubble).toMatchObject({ kind: "circle", radius: 0.635 });
    expect(bubble!.kind === "circle" && bubble!.center[0]).toBeCloseTo(97.46 - 0.635, 9);
  });

  it("has the cross of an alternate that is not connected, at the end of the pin", () => {
    const arms = slants("SPARE");

    expect(arms).toHaveLength(2);
    expect(bubbles("SPARE")).toEqual([]);
    for (const arm of arms) {
      const [[x0, y0], [x1, y1]] = arm.kind === "polyline" ? (arm.points as [Vec2, Vec2]) : [[0, 0], [0, 0]];
      expect([(x0 + x1) / 2, (y0 + y1) / 2]).toEqual([expect.closeTo(94.92, 6), expect.closeTo(50, 6)]);
    }
  });

  it("is drawn as the library's own definition where the alternate chosen is one the library does not have", () => {
    expect(bubbles("GONE")).toEqual([]);
    expect(slants("GONE")).toEqual([]);
  });
});

/*
 * A text on a symbol that names the symbol: ${REFERENCE}, ${VALUE},
 * ${FOOTPRINT}, ${DATASHEET}, ${UNIT}, or one of its fields by name. A
 * symbol's fields and its library's texts went through the sheet's variables
 * alone, so these were drawn as they are written.
 */
describe("a text on a symbol that names the symbol", () => {
  const hidden = `(effects (font (size 1.27 1.27)) (hide yes))`;
  /** Unit 2 of a two-unit part, U7, with a field "Note" that says `note`, and `inLibrary` in the symbol's library. */
  const sheetWith = (note: string, inLibrary = "") =>
    parseSchematic(
      `(kicad_sch (version 20231120) (generator "eeschema") (uuid "root") (paper "A4")
      (lib_symbols
        (symbol "T:G" (in_bom yes) (on_board yes)
          (property "Reference" "U" (at 0 0 0) ${font})
          (symbol "G_0_1" (rectangle (start -2.54 2.54) (end 2.54 -2.54) (stroke (width 0.254) (type default)) (fill (type none))) ${inLibrary})
          (symbol "G_1_1" (pin input line (at -5.08 0 0) (length 2.54) (name "A" ${font}) (number "1" ${font})))
          (symbol "G_2_1" (pin output line (at 5.08 0 180) (length 2.54) (name "Y" ${font}) (number "2" ${font})))))
      (symbol (lib_id "T:G") (at 100 50 0) (unit 2) (in_bom yes) (on_board yes) (dnp no) (uuid "s2")
        (property "Reference" "U7" (at 100 45 0) ${hidden})
        (property "Value" "74LS00" (at 100 55 0) ${hidden})
        (property "Footprint" "DIP-14" (at 100 60 0) ${hidden})
        (property "Datasheet" "ls00.pdf" (at 100 60 0) ${hidden})
        (property "Vendor" "ACME" (at 100 62 0) ${hidden})
        (property "Note" "${note}" (at 100 65 0) ${font})
        (pin "2" (uuid "p2"))
        (instances (project "p" (path "/root" (reference "U7") (unit 2))))))`,
      "t.kicad_sch",
    );
  const painted = (sheet: ReturnType<typeof parseSchematic>, layer: string) =>
    (paintSchematicPage(sheet, { style: schematicStyle(), sheetPath: "/root", netOf: () => -1, expandText: (text) => text.replaceAll("${SHEETNAME}", "CPU") }).list.layers.get(layer) ?? []).flatMap((b) => b.shapes);
  const noteOf = (note: string) => painted(sheetWith(note), "fields");

  it.each([
    ["${REFERENCE}", "U7B"],
    ["${VALUE}", "74LS00"],
    ["${FOOTPRINT}", "DIP-14"],
    ["${DATASHEET}", "ls00.pdf"],
    ["${UNIT}", "B"],
    ["${Vendor}", "ACME"],
    ["${VALUE} from ${Vendor}", "74LS00 from ACME"],
  ])("writes %s on a field as %s", (written, shown) => {
    expect(noteOf(written)).toEqual(noteOf(shown));
    expect(noteOf(written)).not.toEqual(noteOf("${NOPE}"));
  });

  it("still knows the sheet's variables, beside the symbol's", () => {
    expect(noteOf("${VALUE} on ${SHEETNAME}")).toEqual(noteOf("74LS00 on CPU"));
  });

  it("leaves what neither knows as it is written", () => {
    expect(noteOf("${NOPE}").length).toBeGreaterThan(0);
    expect(noteOf("${NOPE} ${VALUE}")).toEqual(noteOf("${NOPE} 74LS00"));
  });

  it("ends on a field that names itself", () => {
    expect(noteOf("${Note}").length).toBeGreaterThan(0);
  });

  it("writes them in a text of the symbol's library", () => {
    const text = (value: string) => painted(sheetWith("-", `(text "${value}" (at 0 8 0) ${font})`), "device");

    expect(text("${REFERENCE} ${VALUE}")).toEqual(text("U7B 74LS00"));
  });

  it("writes them in a text box of the symbol's library", () => {
    const box = (value: string) => painted(sheetWith("-", `(text_box "${value}" (at 4 8 0) (size 20 4) (stroke (width 0.2) (type default)) (fill (type none)) ${font})`), "device");

    expect(box("${VALUE}")).toEqual(box("74LS00"));
  });
});

/*
 * What answering a name costs. A text comes from a file as it is: it may name
 * one field ten thousand times, the field may be a megabyte, and a symbol may
 * have a thousand fields. The resolver went through every field for every
 * name and unescaped the field's whole value each time, before the limit on
 * how far a text may grow could refuse it: the work was the two multiplied.
 */
describe("what a symbol's variables cost to answer", () => {
  /** A symbol of `count` fields that counts how often a field's name and its value are read. */
  function counted(count: number) {
    const reads = { names: 0, values: 0 };
    const fields = Array.from({ length: count }, (_, i) => ({
      get name() {
        reads.names++;
        return `F${i}`;
      },
      get value() {
        reads.values++;
        return `value {slash} ${i}`;
      },
    }));
    return { reads, symbol: { fields } as unknown as PlacedSymbol };
  }

  it("reads a field's value once, however often a text names it", () => {
    const { reads, symbol } = counted(3);
    const resolve = symbolVariables(symbol, "U1", "A");

    const answers = new Set(Array.from({ length: 1000 }, () => resolve("F1")));

    expect([...answers]).toEqual(["value / 1"]);
    expect(reads.values).toBeLessThanOrEqual(3);
  });

  it("goes through its fields once, and not again for every name", () => {
    const { reads, symbol } = counted(1000);
    const resolve = symbolVariables(symbol, "U1", "A");

    for (let i = 0; i < 1000; i++) resolve(`F${i}`);
    for (let i = 0; i < 1000; i++) resolve("NOPE");

    expect(resolve("F999")).toBe("value / 999");
    expect(reads.names).toBeLessThanOrEqual(4 * 1000);
  });

  it("answers with the first field of a name, as it did", () => {
    const symbol = { fields: [{ name: "Note", value: "first" }, { name: "Note", value: "second" }, { name: "Value", value: "74LS00" }] } as unknown as PlacedSymbol;
    const resolve = symbolVariables(symbol, "U1", "A");

    expect([resolve("Note"), resolve("VALUE"), resolve("Value"), resolve("REFERENCE"), resolve("UNIT"), resolve("NOPE"), resolve("constructor")]).toEqual(["first", "74LS00", "74LS00", "U1", "A", undefined, undefined]);
  });
});
