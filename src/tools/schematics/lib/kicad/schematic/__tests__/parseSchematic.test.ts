/** @jest-environment node */
import { pngBase64 } from "@/tools/schematics/testing/pngFixture";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";

const ROOT = "701a2cc1-ff66-476a-8e0a-77db17580c7f";

const DOC = `(kicad_sch (version 20231120) (generator "eeschema") (generator_version "8.0")
  (uuid "${ROOT}")
  (paper "USLetter")
  (title_block (title "TRS-80 Model I Rev G") (rev "E1C"))
  (lib_symbols
    (symbol "Device:R" (in_bom yes) (on_board yes)
      (symbol "R_1_1" (pin passive line (at 0 3.81 270) (length 1.27) (name "~") (number "1")))))
  (bus_alias "DATA" (members "D0" "D1"))
  (junction (at 137.795 74.93) (diameter 0) (color 0 0 0 0) (uuid "j1"))
  (no_connect (at 10 20) (uuid "nc1"))
  (bus_entry (at 262.255 100.33) (size 2.54 -2.54) (stroke (width 0) (type default)) (uuid "be1"))
  (wire (pts (xy 224.155 100.33) (xy 262.255 100.33)) (stroke (width 0) (type default)) (uuid "w1"))
  (bus (pts (xy 264.795 97.79) (xy 264.795 91.44)) (stroke (width 0) (type default)) (uuid "b1"))
  (polyline (pts (xy 0 0) (xy 10 0)) (stroke (width 0) (type dash)) (uuid "p2"))
  (polyline (pts (xy 0 0) (xy 10 0) (xy 10 10)) (stroke (width 0) (type default)) (fill (type none)) (uuid "p3"))
  (rectangle (start 1 2) (end 3 4) (stroke (width 0) (type default)) (fill (type none)) (uuid 5d2b-11))
  (text "System Overview" (exclude_from_sim no) (at 50 60 90) (effects (font (size 2 2) (bold yes)) (justify left bottom)) (uuid "t1"))
  (label "D2" (at 261.62 100.33 180) (fields_autoplaced yes) (effects (font (size 1.27 1.27)) (justify right bottom)) (uuid "l1"))
  (global_label "CLK" (shape input) (at 5 5 0) (effects (font (size 1.27 1.27)) (justify left))
    (uuid "g1") (property "Intersheetrefs" "\${INTERSHEET_REFS}" (at 0 0 0) (effects (font (size 1.27 1.27)) (hide yes))))
  (hierarchical_label "~{MEM}" (shape output) (at 27.305 42.545 180) (effects (font (size 1.27 1.27)) (justify right)) (uuid "h1"))
  (netclass_flag "" (length 2.54) (shape round) (at 1 1 0) (effects (font (size 1.27 1.27))) (uuid "n1")
    (property "Netclass" "HighSpeed" (at 1 2 0) (effects (font (size 1.27 1.27)))))
  (symbol (lib_name "R_1") (lib_id "Device:R") (at 100 50 90) (mirror x) (unit 1) (convert 2)
    (exclude_from_sim no) (in_bom yes) (on_board no) (dnp yes) (uuid "s1")
    (property "Reference" "R67" (at 101 48 0) (effects (font (size 1.27 1.27)) (justify left)))
    (property "Value" "4.7k" (at 101 52 90) (hide yes) (effects (font (size 1.27 1.27))))
    (pin "1" (uuid "p1") (alternate "ALT"))
    (instances
      (project "Replica" (path "/1de60626" (reference "Z24") (unit 5)))
      (project "TRS80_Model_I_G_E1" (path "/${ROOT}/0ab2fab6" (reference "Z53") (unit 1)))))
  (sheet (at 20 30) (size 25 15) (fields_autoplaced yes) (stroke (width 0.1524) (type solid)) (fill (color 255 255 225 1)) (uuid "sh1")
    (property "Sheetname" "CPU Gating" (at 20 29 0) (effects (font (size 1.27 1.27)) (justify left bottom)))
    (property "Sheetfile" "CPUGating.kicad_sch" (at 20 46 0) (effects (font (size 1.27 1.27)) (justify left top)))
    (pin "~{ZRD}" input (at 20 35 180) (uuid "sp1") (effects (font (size 1.27 1.27)) (justify left)))
    (instances (project "TRS80_Model_I_G_E1" (path "/${ROOT}" (page "4")))))
  (sheet_instances (path "/" (page "1")))
  (embedded_fonts no)
  (rule_area (polyline (pts (xy 0 0) (xy 1 0) (xy 1 1))))
)`;

describe("parseSchematic", () => {
  const sch = parseSchematic(DOC, "Root.kicad_sch");

  it("reads the header, paper and title block", () => {
    expect(sch).toMatchObject({ file: "Root.kicad_sch", version: 20231120, generatorVersion: "8.0", uuid: ROOT });
    expect(sch.paper).toMatchObject({ name: "USLetter", width: 279.4, height: 215.9 });
    expect(sch.titleBlock.title).toBe("TRS-80 Model I Rev G");
    expect(Object.keys(sch.libSymbols)).toEqual(["Device:R"]);
  });

  it("reads connectivity items with their uuids", () => {
    expect(sch.junctions).toEqual([{ uuid: "j1", at: [137.795, 74.93], diameter: 0 }]);
    expect(sch.noConnects).toEqual([{ uuid: "nc1", at: [10, 20] }]);
    expect(sch.busEntries[0]).toMatchObject({ uuid: "be1", at: [262.255, 100.33], size: [2.54, -2.54] });
    expect(sch.wires[0]).toMatchObject({ uuid: "w1", start: [224.155, 100.33], end: [262.255, 100.33] });
    expect(sch.buses[0]).toMatchObject({ uuid: "b1", start: [264.795, 97.79], end: [264.795, 91.44] });
    expect(sch.busAliases).toEqual([{ name: "DATA", members: ["D0", "D1"] }]);
  });

  it("splits 2-point graphic polylines into notes lines and keeps longer ones as shapes", () => {
    expect(sch.lines).toHaveLength(1);
    expect(sch.lines[0]!.stroke.type).toBe("dash");
    expect(sch.shapes.map((s) => s.kind)).toEqual(["polyline", "rectangle"]);
  });

  it("reads labels of every kind with shapes and fields", () => {
    const byText = Object.fromEntries(sch.labels.map((l) => [l.text || l.kind, l]));
    expect(byText.D2).toMatchObject({ kind: "local", at: [261.62, 100.33], angle: 180 });
    expect(byText.CLK).toMatchObject({ kind: "global", shape: "input" });
    expect(byText.CLK!.fields[0]).toMatchObject({ name: "Intersheetrefs", value: "${INTERSHEET_REFS}" });
    expect(byText["~{MEM}"]).toMatchObject({ kind: "hierarchical", shape: "output" });
    expect(byText.directive).toMatchObject({ kind: "directive", shape: "round", length: 2.54 });
  });

  it("reads placed symbols including mirror, body style, flags, pins and every instance", () => {
    const [symbol] = sch.symbols;
    expect(symbol).toMatchObject({
      uuid: "s1",
      libId: "Device:R",
      libKey: "R_1",
      at: [100, 50],
      rotation: 90,
      mirror: "x",
      unit: 1,
      bodyStyle: 2,
      onBoard: false,
      dnp: true,
      pins: [{ number: "1", uuid: "p1", alternate: "ALT" }],
    });
    expect(symbol!.instances).toEqual([
      { path: "/1de60626", project: "Replica", reference: "Z24", unit: 5 },
      { path: `/${ROOT}/0ab2fab6`, project: "TRS80_Model_I_G_E1", reference: "Z53", unit: 1 },
    ]);
    const value = symbol!.fields.find((f) => f.name === "Value")!;
    expect(value.effects.hidden).toBe(true);
    expect(value.angle).toBe(90);
  });

  it("reads sheet symbols with name, file, pins and page instances", () => {
    expect(sch.sheets[0]).toMatchObject({
      uuid: "sh1",
      at: [20, 30],
      size: [25, 15],
      name: "CPU Gating",
      file: "CPUGating.kicad_sch",
      fill: { type: "color", color: [255, 255, 225, 1] },
      pins: [{ name: "~{ZRD}", shape: "input", at: [20, 35], angle: 180 }],
      instances: [{ path: `/${ROOT}`, project: "TRS80_Model_I_G_E1", page: "4" }],
    });
    expect(sch.sheetInstances).toEqual([{ path: "/", page: "1" }]);
  });

  it("reads free text and counts tokens it does not model", () => {
    expect(sch.texts[0]).toMatchObject({ text: "System Overview", at: [50, 60], angle: 90 });
    expect(sch.texts[0]!.effects).toMatchObject({ bold: true, hJustify: "left", vJustify: "bottom" });
    expect(sch.skipped).toEqual({ rule_area: 1 });
  });

  it("accepts legacy sheet field names and rejects non-schematic input", () => {
    const legacy = parseSchematic(
      '(kicad_sch (version 20211123) (sheet (at 0 0) (size 1 1) (uuid "x") (property "Sheet name" "A" (at 0 0 0)) (property "Sheet file" "a.kicad_sch" (at 0 0 0))))',
      "old.kicad_sch",
    );
    expect(legacy.sheets[0]).toMatchObject({ name: "A", file: "a.kicad_sch" });
    expect(() => parseSchematic("(kicad_pcb (version 1))", "x")).toThrow(/not a KiCad schematic/);
  });
});

describe("tables", () => {
  const cell = (text: string, x: number, y: number, extra = "") =>
    `(table_cell "${text}" (exclude_from_sim no) (at ${x} ${y} 0) (size 10 2.54) (margins 0.95 0.95 0.95 0.95) ${extra} (fill (type none)) (effects (font (size 1.27 1.27))${text === "Mode" ? " (justify right)" : ""}) (uuid "${text || "blank"}"))`;
  const table = (border: string, separators: string) =>
    parseSchematic(
      `(kicad_sch (version 20250114) (generator "eeschema") (paper "A4")
        (table (column_count 2) ${border} ${separators} (column_widths 10 10) (row_heights 2.54 2.54)
          (cells ${cell("Mode", 100, 50, "(span 2 1)")} ${cell("", 110, 50, "(span 0 0)")} ${cell("PAL", 100, 52.54)} ${cell("C→2", 110, 52.54)})))`,
      "t.kicad_sch",
    );

  it("reads cells row by row with their spans, and which lines the table draws", () => {
    const sheet = table("(border (external yes) (header no) (stroke (width 0.3) (type solid) (color 0 0 0 1)))", "(separators (rows no) (stroke (width 0) (type solid)))");
    expect(sheet.skipped).toEqual({});
    const [parsed] = sheet.tables;
    expect(parsed).toMatchObject({
      columnCount: 2,
      border: { external: true, header: false, stroke: { width: 0.3, color: [0, 0, 0, 1] } },
      separators: { rows: false, columns: true, stroke: { width: 0 } },
    });
    expect(parsed!.cells.map((c) => [c.text, c.colSpan, c.rowSpan, c.at, c.size])).toEqual([
      ["Mode", 2, 1, [100, 50], [10, 2.54]],
      ["", 0, 0, [110, 50], [10, 2.54]],
      ["PAL", 1, 1, [100, 52.54], [10, 2.54]],
      ["C→2", 1, 1, [110, 52.54], [10, 2.54]],
    ]);
  });

  it("draws every line when the file does not say otherwise", () => {
    const [parsed] = table("", "").tables;
    expect([parsed!.border.external, parsed!.border.header, parsed!.separators.rows, parsed!.separators.columns]).toEqual([true, true, true, true]);
  });

  // A count of 1.5 divides three cells, which was all that was asked of it:
  // the table was taken, and drawing it read the cell at place 1.5.
  it("does not take a table whose column count is no whole number", () => {
    const cells = [cell("A", 100, 50), cell("B", 110, 50), cell("C", 100, 52.54)].join(" ");
    const read = (count: string) => parseSchematic(`(kicad_sch (version 20250114) (generator "eeschema") (paper "A4") (table (column_count ${count}) (cells ${cells})))`, "t.kicad_sch");

    expect(read("1.5").tables).toEqual([]);
    expect(read("0.5").tables).toEqual([]);
    expect(read("3").tables).toHaveLength(1);
    expect(read("1").tables).toHaveLength(1);
  });

  it("aligns cell text left and top unless justify names another side", () => {
    const [parsed] = table("", "").tables;
    expect(parsed!.cells.map((c) => [c.effects.hJustify, c.effects.vJustify])).toEqual([
      ["right", "top"],
      ["left", "top"],
      ["left", "top"],
      ["left", "top"],
    ]);
  });
});

/*
 * A picture was read and kept and never drawn, and since its token was one
 * the parser knows, the import report did not say so either.
 */
describe("an embedded picture", () => {
  const sheet = (image: string) => parseSchematic(`(kicad_sch (version 20231120) (generator "eeschema") (paper "A4") ${image})`, "t.kicad_sch");
  const png = pngBase64({ width: 300, height: 150 });

  it("is kept with its place and scale, and is not among what was skipped", () => {
    const parsed = sheet(`(image (at 100 50) (scale 2) (uuid "i1") (data "${png.slice(0, 40)}" "${png.slice(40)}"))`);

    expect(parsed.images).toEqual([{ uuid: "i1", at: [100, 50], scale: 2, data: png }]);
    expect(parsed.skipped).toEqual({});
  });

  it("is counted as skipped where it declares more pixels than a picture may have, and where the sheet's pictures together pass what a sheet may hold", () => {
    const huge = pngBase64({ width: 30_000, height: 30_000 });
    const large = pngBase64({ width: 4000, height: 4000 });
    const image = (data: string, x: number) => `(image (at ${x} 10) (data "${data}"))`;

    expect(sheet(image(huge, 10)).skipped).toEqual({ image: 1 });
    // Two of sixteen million pixels are a sheet's worth; the third is not kept.
    const three = sheet(image(large, 10) + image(large, 20) + image(large, 30));
    expect(three.images.map((kept) => kept.at[0])).toEqual([10, 20]);
    expect(three.skipped).toEqual({ image: 1 });
  });

  it("is counted as skipped where it is no PNG, has no data or no place: it cannot be drawn", () => {
    const parsed = sheet(`(image (at 10 10) (data "bm90IGEgcGljdHVyZSBhdCBhbGwsIG9ubHkgc29tZSB3b3Jkcw==")) (image (at 20 20)) (image (data "${png}"))`);

    expect(parsed.images).toEqual([]);
    expect(parsed.skipped).toEqual({ image: 3 });
  });
});
