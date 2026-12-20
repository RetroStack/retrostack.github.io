/** @jest-environment node */
import {
  arcCenter,
  parseColor,
  parseEffects,
  parseFill,
  parsePaper,
  parsePlacement,
  parsePts,
  parseStroke,
  parseTitleBlock,
  tessellateArc,
} from "@/tools/schematics/lib/kicad/common/parseCommon";
import { parseSexpr } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

const node = (text: string) => parseSexpr(text);

describe("placements and points", () => {
  it("reads (at x y angle) and defaults the angle to 0", () => {
    expect(parsePlacement(node("(at 139.7 76.2 90)"))).toEqual({ at: [139.7, 76.2], angle: 90 });
    expect(parsePlacement(node("(at 1 2)"))).toEqual({ at: [1, 2], angle: 0 });
  });

  it("reads point lists and splices tessellated arcs without duplicating the joint", () => {
    const pts = parsePts(node("(pts (xy 0 0) (xy 10 0) (arc (start 10 0) (mid 15 5) (end 10 10)) (xy 0 10))"));
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[1]).toEqual([10, 0]);
    expect(pts[2]).not.toEqual([10, 0]);
    expect(pts[pts.length - 2]).toEqual([10, 10]);
    expect(pts[pts.length - 1]).toEqual([0, 10]);
  });
});

describe("arcs", () => {
  it("finds the centre of a three-point arc", () => {
    const center = arcCenter([0, 1], [1, 0], [0, -1])!;
    expect(center[0]).toBeCloseTo(0, 12);
    expect(center[1]).toBeCloseTo(0, 12);
    expect(arcCenter([0, 0], [1, 1], [2, 2])).toBeUndefined();
  });

  it("tessellates through the mid point with exact end points and bounded error", () => {
    const points = tessellateArc([10, 0], [0, 10], [-10, 0], 0.01);
    expect(points[0]).toEqual([10, 0]);
    expect(points[points.length - 1]).toEqual([-10, 0]);
    for (const [x, y] of points) expect(Math.hypot(x, y)).toBeCloseTo(10, 9);
    // the arc passes through +y (the mid point), never through -y
    expect(Math.max(...points.map((p) => p[1]))).toBeGreaterThan(9.9);
    expect(Math.min(...points.map((p) => p[1]))).toBeGreaterThanOrEqual(-1e-9);
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1]!;
      const [bx, by] = points[i]!;
      const midR = Math.hypot((ax + bx) / 2, (ay + by) / 2);
      expect(10 - midR).toBeLessThanOrEqual(0.01 + 1e-9);
    }
  });

  it("follows the short way when the mid point says so and the long way otherwise", () => {
    const short = tessellateArc([1, 0], [Math.SQRT1_2, Math.SQRT1_2], [0, 1]);
    const long = tessellateArc([1, 0], [-1, 0], [0, 1]);
    expect(short.every(([x, y]) => x >= -1e-9 && y >= -1e-9)).toBe(true);
    expect(long.some(([x]) => x < -0.9)).toBe(true);
  });
});

describe("stroke, fill and colour", () => {
  it("treats (color 0 0 0 0) as unspecified", () => {
    expect(parseColor(node("(color 0 0 0 0)"))).toBeUndefined();
    expect(parseColor(node("(color 132 0 0 1)"))).toEqual([132, 0, 0, 1]);
  });

  it("defaults strokes to width 0 and type default", () => {
    expect(parseStroke(undefined)).toEqual({ width: 0, type: "default", color: undefined });
    expect(parseStroke(node("(stroke (width 0.1524) (type dash))"))).toEqual({ width: 0.1524, type: "dash", color: undefined });
  });

  it("reads fill types, and sheet fills that only carry a colour", () => {
    expect(parseFill(node("(fill (type background))"))).toEqual({ type: "background" });
    expect(parseFill(node("(fill (type none))"))).toEqual({ type: "none" });
    expect(parseFill(node("(fill (color 255 255 225 1))"))).toEqual({ type: "color", color: [255, 255, 225, 1] });
    expect(parseFill(undefined)).toEqual({ type: "none" });
  });
});

describe("text effects", () => {
  it("reads size as height then width and centres text without justify", () => {
    const e = parseEffects(node("(effects (font (size 2 1.5)))"));
    expect(e).toMatchObject({ height: 2, width: 1.5, hJustify: "center", vJustify: "center" });
    expect(e.hidden).toBeUndefined();
  });

  it("reads justification, mirror, style flags in both KiCad 7 and 8 forms, and hide", () => {
    const k8 = parseEffects(node('(effects (font (face "Arial") (size 1.27 1.27) (thickness 0.254) (bold yes) (italic yes)) (justify left bottom mirror) (hide yes))'));
    expect(k8).toMatchObject({ face: "Arial", thickness: 0.254, bold: true, italic: true, hJustify: "left", vJustify: "bottom", mirror: true, hidden: true });
    const k7 = parseEffects(node("(effects (font (size 1.27 1.27) bold) (justify right) hide)"));
    expect(k7).toMatchObject({ bold: true, hJustify: "right", vJustify: "center", hidden: true });
  });

  it("uses the caller's default size when none is given", () => {
    expect(parseEffects(node("(effects (font))"), 1.524)).toMatchObject({ height: 1.524, width: 1.524 });
  });
});

describe("paper and title block", () => {
  it("returns KiCad's paper sizes in mm and swaps for portrait", () => {
    expect(parsePaper(node('(paper "USLetter")'))).toEqual({ name: "USLetter", width: 279.4, height: 215.9, portrait: false });
    const a4 = parsePaper(node('(paper "A4" portrait)'));
    expect(a4.portrait).toBe(true);
    expect(a4.width).toBeCloseTo(210.0072, 4);
    expect(a4.height).toBeCloseTo(297.0022, 4);
    expect(parsePaper(node('(paper "User" 100 50)'))).toEqual({ name: "User", width: 100, height: 50, portrait: false });
  });

  it("reads the title block including numbered comments", () => {
    const block = parseTitleBlock(
      node('(title_block (title "TRS-80 Model I Rev G") (date "2024-11-29") (rev "E1C") (company "RetroStack - Marcel Erz") (comment 2 "Full overview") (comment 4 "System Overview"))'),
    );
    expect(block).toEqual({
      title: "TRS-80 Model I Rev G",
      date: "2024-11-29",
      rev: "E1C",
      company: "RetroStack - Marcel Erz",
      comments: { 2: "Full overview", 4: "System Overview" },
    });
  });
});

describe("an arc of a radius no drawing has", () => {
  it("is drawn in ten thousand steps at most, coarser than asked", () => {
    // Steps follow the radius: ten thousand kilometres across was 218,000 points, and a larger one any number.
    const radius = 1e7;
    const points = tessellateArc([radius, 0], [-radius, 0], [radius * Math.cos(-0.1), radius * Math.sin(-0.1)], 0.001);

    expect(points.length).toBe(10_000 + 1);
    expect(points[0]).toEqual([radius, 0]);
  });

  it("ends when the radius is too large for the step to be told from none", () => {
    const radius = 1e18;
    const points = tessellateArc([radius, 0], [-radius, 0], [radius * Math.cos(-0.1), radius * Math.sin(-0.1)], 0.001);

    expect(points.length).toBeLessThanOrEqual(10_000 + 1);
  });
});
