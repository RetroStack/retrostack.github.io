/** @jest-environment node */
import { pointsBounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { DisplayBatch } from "@/tools/schematics/lib/render/core/displayList";
import { HitIndex } from "@/tools/schematics/lib/render/core/hitIndex";
import { hierLabelShape, paintLabels } from "@/tools/schematics/lib/render/schematic/paintLabels";
import { createSchPaintContext, type SchPaintOptions } from "@/tools/schematics/lib/render/schematic/schPaintContext";
import { schematicStyle } from "@/tools/schematics/lib/render/schematic/schematicStyle";

function paint(items: string, options?: SchPaintOptions) {
  const sheet = parseSchematic(`(kicad_sch (version 20231120) (generator "eeschema") (paper "A4") ${items})`, "t.kicad_sch");
  const ctx = createSchPaintContext(schematicStyle(), options);
  paintLabels(ctx, sheet);
  return { ctx, list: ctx.builder.build() };
}

const points = (batches: DisplayBatch[], width?: number) =>
  batches.filter((b) => width === undefined || Math.abs(b.width - width) < 1e-9).flatMap((b) => b.shapes.flatMap((s) => (s.kind === "polyline" ? s.points : [])));

function expectBox(pts: Vec2[], expected: [number, number, number, number]) {
  const b = pointsBounds(pts)!;
  [b.minX, b.minY, b.maxX, b.maxY].forEach((v, i) => expect(Math.abs(v - expected[i]!)).toBeLessThan(0.001));
}

const effects = (justify: string) => `(effects (font (size 1.27 1.27)) (justify ${justify}))`;

// Expected text extents come from kicad-cli 9.0's SVG export of the TRS-80 Model I E1 schematic.
describe("paintLabels against KiCad's SVG export", () => {
  it("lifts local label text above the wire by the text offset plus pen", () => {
    const { list } = paint(`(label "ZA9" (at 142.875 116.205 0) ${effects("left bottom")} (uuid "l1"))
      (label "ZCLK" (at 103.505 131.445 270) ${effects("right bottom")} (uuid "l2"))`);
    const [horizontal, vertical] = [points(list.layers.get("label_local")!).filter(([x]) => x > 120), points(list.layers.get("label_local")!).filter(([x]) => x < 120)];
    expectBox(horizontal, [143.1566, 114.4222, 146.2409, 115.6922]);
    expectBox(vertical, [101.7222, 131.7871, 102.9922, 136.1413]);
  });

  it("places hierarchical label text beyond the flag and draws KiCad's flag outline", () => {
    const { list } = paint(`(hierarchical_label "~{ZRD}" (shape input) (at 132.08 73.66 180) ${effects("right")} (uuid "h1"))
      (hierarchical_label "~{RD}" (shape output) (at 147.32 73.66 0) ${effects("left")} (uuid "h2"))`);
    const text = points(list.layers.get("label_hier")!, 0.1524);
    expectBox(text.filter(([x]) => x < 140), [126.8968, 72.617, 130.3923, 74.2395]);
    expectBox(text.filter(([x]) => x > 140), [149.0077, 72.617, 151.2937, 74.2395]);
    expect(hierLabelShape("input", "left", [87.63, 74.295], 1.27).map((p) => p.map((v) => Number(v.toFixed(4))))).toEqual([
      [87.63, 74.295],
      [86.995, 73.66],
      [86.36, 73.66],
      [86.36, 74.93],
      [86.995, 74.93],
      [87.63, 74.295],
    ]);
  });
});

describe("paintLabels rules", () => {
  it("wraps global labels in a flag sized to the text with KiCad's margins", () => {
    const { list } = paint(`(global_label "X" (shape passive) (at 50 50 0) ${effects("left")} (uuid "g1"))
      (global_label "X" (shape input) (at 50 60 0) ${effects("left")} (uuid "g2"))`);
    const outlines = list.layers.get("label_global")!.filter((b) => Math.abs(b.width - 0.15875) < 1e-9);
    const [passive, input] = outlines[0]!.shapes.map((s) => (s.kind === "polyline" ? s.points : []));
    // Passive: a closed box behind the anchor (spin RIGHT rotates the template by 180°).
    const box = pointsBounds(passive!)!;
    expect(box.minX).toBeCloseTo(50, 9);
    expect(box.maxY - box.minY).toBeCloseTo(2 * (0.635 + 0.47625 + 0.15875 + 0.0003), 9);
    expect(passive![0]).toEqual(passive!.at(-1));
    // Input: the arrow tip moves the flag half its height away from the anchor.
    expect(pointsBounds(input!)!.minX).toBeCloseTo(50, 9);
    expect(input![0]![0]).toBeCloseTo(50, 9);
    expect(input![1]![0]).toBeCloseTo(50 + 0.635 + 0.47625, 9);
  });

  it("draws netclass flags as a stem with an end shape", () => {
    const { list } = paint(`(netclass_flag "" (length 2.54) (shape dot) (at 10 10 0) ${effects("left bottom")} (uuid "d1"))`);
    const [flag] = list.layers.get("netclass_refs")!;
    expect(flag!.role).toBe("netclass_flag");
    const stem = flag!.shapes.find((s) => s.kind === "polyline");
    const fixed = (v: number) => Number(v.toFixed(6));
    // Angle 0 points up; the dot is 0.7 × 20 mil.
    expect(stem?.kind === "polyline" && stem.points.map((p) => p.map(fixed))).toEqual([[10, 10], [10, 7.8156]]);
    const [dot] = list.layers.get("netclass_refs")!.filter((b) => b.mode === "fill").flatMap((b) => b.shapes);
    expect(dot?.kind === "circle" && [...dot.center.map(fixed), fixed(dot.radius)]).toEqual([10, 7.46, 0.3556]);
  });

  it("colours text on buses like buses but keeps the flag in the label colour", () => {
    const { list } = paint(`(hierarchical_label "D[0..7]" (shape bidirectional) (at 10 10 0) ${effects("left")} (uuid "h1"))`, { isBus: () => true });
    const roles = new Set(list.layers.get("label_hier")!.map((b) => `${b.role}:${Math.abs(b.width - 0.15875) < 1e-9 ? "outline" : "text"}`));
    expect(roles).toEqual(new Set(["label_hier:outline", "bus:text"]));
  });

  it("makes labels pickable anywhere on their text", () => {
    const { ctx } = paint(`(label "CLK" (at 10 10 0) ${effects("left bottom")} (uuid "l1"))`, { netOf: () => 4 });
    expect(new HitIndex(ctx.hits).pick([11.5, 9.2], 0.01)?.data).toEqual({ kind: "label", key: "l:l1", net: 4 });
  });
});

/*
 * A global label carries a field that says which pages its name is on. The
 * project's settings were read and the field was never filled in: with the
 * references switched on in KiCad, they were missing here without a word.
 */
describe("a global label's intersheet references", () => {
  const field = (value: string, hidden = false, name = "Intersheetrefs") => `(property "${name}" "${value}" (at 110 50 0) (effects (font (size 1.27 1.27))${hidden ? " (hide yes)" : ""}))`;
  const label = (...fields: string[]) => `(global_label "CLK" (shape input) (at 100 50 180) ${effects("right")} (uuid "g1") ${fields.join(" ")})`;
  const fieldStrokes = (items: string, options?: SchPaintOptions) => (paint(items, options).list.layers.get("fields") ?? []).flatMap((batch) => batch.shapes);
  const refs = (show: boolean, asked: string[] = []) => ({
    show,
    text: (shown: string) => {
      asked.push(shown);
      return "[2,3]";
    },
  });

  it("are written where the project shows them, for the text the label shows, even where the file hides the field", () => {
    const asked: string[] = [];
    const written = fieldStrokes(label(field("[2,3]", false, "Note")));
    expect(written.length).toBeGreaterThan(0);

    expect(fieldStrokes(label(field("${INTERSHEET_REFS}")), { intersheetRefs: refs(true, asked) })).toEqual(written);
    expect(fieldStrokes(label(field("${INTERSHEET_REFS}", true)), { intersheetRefs: refs(true) })).toEqual(written);
    expect(asked).toEqual(["CLK"]);
  });

  it("are not written where the project does not show them, whatever the file's field says", () => {
    expect(fieldStrokes(label(field("${INTERSHEET_REFS}")), { intersheetRefs: refs(false) })).toEqual([]);
    expect(fieldStrokes(label(field("${INTERSHEET_REFS}", true)), { intersheetRefs: refs(false) })).toEqual([]);
  });

  it("fill in the same reference in the label's other fields, which keep their own visibility", () => {
    const written = fieldStrokes(label(field("x", true), field("see [2,3]", false, "Note")));
    expect(written.length).toBeGreaterThan(0);

    expect(fieldStrokes(label(field("${INTERSHEET_REFS}", true), field("see ${INTERSHEET_REFS}", false, "Note")), { intersheetRefs: refs(false) })).toEqual(written);
    expect(fieldStrokes(label(field("${INTERSHEET_REFS}", true), field("see ${INTERSHEET_REFS}", true, "Note")), { intersheetRefs: refs(false) })).toEqual([]);
  });

  it("are a global label's alone: another label's first field is drawn by its own flag", () => {
    const hier = (value: string) => `(hierarchical_label "CLK" (shape input) (at 100 50 180) ${effects("right")} (uuid "h1") ${field(value, false, "Note")})`;

    expect(fieldStrokes(hier("page 2"), { intersheetRefs: refs(false) }).length).toBeGreaterThan(0);
    // And no reference is made up for it.
    expect(fieldStrokes(hier("${INTERSHEET_REFS}"), { intersheetRefs: refs(true) })).toEqual([]);
  });

  /*
   * The reference holds a project's prefix and suffix, and the field is a
   * file's. Neither may make the other longer than a text may grow.
   */
  it("are written as they are: a prefix is no pattern for what stands around the reference", () => {
    const odd = "[$'$`$&$$]";
    const written = fieldStrokes(label(field("x", true), field(`${odd}!`, false, "Note")));
    expect(written.length).toBeGreaterThan(0);

    expect(fieldStrokes(label(field("x", true), field("${INTERSHEET_REFS}!", false, "Note")), { intersheetRefs: { show: false, text: () => odd } })).toEqual(written);
  });

  it("are not written into a field that names them so often that the text would grow past what a text may", () => {
    const long = { show: true, text: () => "x".repeat(1024) };

    // Three fit in a text's growth, and are drawn.
    expect(fieldStrokes(label(field("${INTERSHEET_REFS}".repeat(3))), { intersheetRefs: long }).length).toBeGreaterThan(0);
    // Ten do not: the field keeps a reference it could not fill in, and such a field is not drawn.
    expect(fieldStrokes(label(field("${INTERSHEET_REFS}".repeat(10))), { intersheetRefs: long })).toEqual([]);
  });

  it("stay as they were for a painter that is told nothing of them: the field's own flag, and no reference", () => {
    expect(fieldStrokes(label(field("${INTERSHEET_REFS}")))).toEqual([]);
    expect(fieldStrokes(label(field("page 2"))).length).toBeGreaterThan(0);
  });
});

