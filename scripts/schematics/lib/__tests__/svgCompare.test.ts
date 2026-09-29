/** @jest-environment node */
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { DisplayListBuilder } from "@/tools/schematics/lib/render/core/displayList";
import { compareColors, displayListPrimitives, estimateOffset, parseSvgPrimitives, pathRings } from "../svgCompare";

const round = (points: Vec2[]) => points.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]);

describe("pathRings", () => {
  it("reads KiCad's M/L/Z paths as open and closed rings", () => {
    expect(pathRings("M1 2\nL3 4\nL5 6 Z M7 8 L9 10")).toEqual([
      { points: [[1, 2], [3, 4], [5, 6]], closed: true },
      { points: [[7, 8], [9, 10]], closed: false },
    ]);
  });

  it("flattens arcs around the right centre for both sweep directions", () => {
    const [cw] = pathRings("M0 1 A1 1 0 0 1 1 0");
    const [ccw] = pathRings("M0 1 A1 1 0 0 0 1 0");
    // A quarter circle around the origin one way, around (1, 1) the other.
    for (const p of cw!.points.slice(1)) expect(Math.hypot(p[0] - 1, p[1] - 1)).toBeCloseTo(1, 9);
    for (const p of ccw!.points.slice(1)) expect(Math.hypot(p[0], p[1])).toBeCloseTo(1, 9);
    expect(round(cw!.points.slice(-1))).toEqual([[1, 0]]);
  });
});

describe("parseSvgPrimitives", () => {
  const svg = `<g style="fill:none; stroke:#009600; stroke-width:0.2;">
<path d="M0 0 L10 0" />
</g>
<g style="fill:#009600; fill-opacity:1.0000; stroke:#009600; stroke-width:0.2;">
<circle cx="5" cy="5" r="1" />
</g>
<g style="fill:none; stroke:#0000C2; stroke-width:0.1; stroke-dasharray:1,1;">
<path d="M0 10 L4 10" />
<rect x="0" y="20" width="2" height="2" rx="0" />
</g>`;
  const primitives = parseSvgPrimitives(svg);

  it("groups strokes and fills by colour, widening stroked filled circles", () => {
    expect(primitives.get("#009600")).toEqual([
      { kind: "capsule", a: [0, 0], b: [10, 0], r: 0.1 },
      { kind: "disc", c: [5, 5], r: 1.1 },
    ]);
  });

  it("splits dashed strokes into their dashes", () => {
    const dashes = primitives.get("#0000C2")!.filter((p) => p.kind === "capsule" && p.a[1] === 10);
    expect(dashes.map((p) => (p.kind === "capsule" ? [p.a[0], p.b[0]] : []))).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });
});

describe("compareColors", () => {
  const ours = () => {
    const builder = new DisplayListBuilder();
    builder.stroke({ layer: "wire", role: "wire" }, 0.2, { kind: "polyline", points: [[0, 0], [10, 0]] });
    builder.fill({ layer: "junction", role: "wire" }, { kind: "circle", center: [5, 5], radius: 1 });
    return displayListPrimitives(builder.build(), () => "#009600");
  };

  it("reports full coverage both ways for the same drawing", () => {
    const [report] = compareColors(ours(), parseSvgPrimitives('<g style="fill:none; stroke:#009600; stroke-width:0.2;"><path d="M0 0 L10 0" /></g><g style="fill:#009600; stroke:none;"><circle cx="5" cy="5" r="1" /></g>'), 0.02);
    expect(report!.ours.covered).toBe(report!.ours.total);
    expect(report!.kicad.covered).toBe(report!.kicad.total);
  });

  it("finds what only one side draws", () => {
    const [report] = compareColors(ours(), parseSvgPrimitives('<g style="fill:none; stroke:#009600; stroke-width:0.2;"><path d="M0 0 L10 0" /></g>'), 0.02);
    expect(report!.ours.covered).toBeLessThan(report!.ours.total);
    expect(report!.kicad.covered).toBe(report!.kicad.total);
    expect(report!.ours.misses[0]).toEqual([5, 5]);
  });

  it("recovers the page offset of board-area exports from matching discs", () => {
    const discs = [
      { kind: "disc" as const, c: [1, 1] as Vec2, r: 0.4 },
      { kind: "disc" as const, c: [3, 7] as Vec2, r: 0.4 },
    ];
    expect(estimateOffset(discs, discs.map((d) => ({ ...d, c: [d.c[0] + 12.5, d.c[1] - 3] as Vec2 })))).toEqual([12.5, -3]);
  });
});
