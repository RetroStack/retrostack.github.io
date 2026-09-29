/** @jest-environment node */
import type { Rgba } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import type { Camera } from "@/tools/schematics/lib/render/core/camera";
import { DisplayListBuilder, type DisplayBatch } from "@/tools/schematics/lib/render/core/displayList";
import { planFrame, type HighlightState, type RenderPolicy } from "@/tools/schematics/lib/render/core/frame";

const CAMERA: Camera = { center: [50, 50], scale: 4, flipX: false, width: 400, height: 400 };
const GREEN: Rgba = [0, 150, 0, 1];
const MAGENTA: Rgba = [255, 0, 255, 1];

function policy(overrides: Partial<RenderPolicy> = {}): RenderPolicy {
  return {
    background: [245, 244, 239, 1],
    layerOrder: ["background", "wire", "junction"],
    color: (_batch: DisplayBatch, state: HighlightState) => (state === "highlighted" ? MAGENTA : GREEN),
    ...overrides,
  };
}

function scene() {
  const builder = new DisplayListBuilder();
  builder.fill({ layer: "junction", role: "junction", net: 1 }, { kind: "circle", center: [10, 10], radius: 0.5 });
  builder.stroke({ layer: "wire", role: "wire", net: 1 }, 0.1524, { kind: "polyline", points: [[0, 10], [10, 10]] });
  builder.stroke({ layer: "wire", role: "wire", net: 2 }, 0.1524, { kind: "polyline", points: [[0, 20], [10, 20]] });
  builder.stroke({ layer: "hidden", role: "wire" }, 0.1524, { kind: "polyline", points: [[0, 30], [10, 30]] });
  builder.fill({ layer: "background", role: "fill" }, { kind: "polygon", rings: [[[0, 0], [5, 0], [5, 5]]] });
  return builder.build();
}

describe("planFrame", () => {
  it("draws layers bottom to top in policy order and skips unlisted layers", () => {
    const ops = planFrame(scene(), CAMERA, 1, policy(), new Set());
    expect(ops.map((op) => `${op.batch.layer}:${op.batch.net}`)).toEqual(["background:-1", "wire:1", "wire:2", "junction:1"]);
  });

  it("never draws a stroke thinner than one device pixel", () => {
    const wireWidth = (dpr: number) => planFrame(scene(), CAMERA, dpr, policy(), new Set()).find((op) => op.batch.layer === "wire")!.lineWidth;
    // At 4 px/mm a 6-mil wire is 0.61 CSS px: widened on a 1x screen, drawn as is on a 2x screen.
    expect(wireWidth(1)).toBe(0.25);
    expect(wireWidth(2)).toBe(0.1524);
  });

  it("marks highlighted nets and dims the rest, including items without a net", () => {
    const states: string[] = [];
    const record = policy({ color: (batch, state) => (states.push(`${batch.layer}:${batch.net}:${state}`), GREEN) });
    planFrame(scene(), CAMERA, 1, record, new Set([1]));
    expect(states).toEqual(["background:-1:dimmed", "wire:1:highlighted", "wire:2:dimmed", "junction:1:highlighted"]);
    states.length = 0;
    planFrame(scene(), CAMERA, 1, record, new Set());
    expect(states.every((s) => s.endsWith(":normal"))).toBe(true);
  });

  it("adds halos for highlighted batches after everything else", () => {
    const halo = { color: [255, 0, 255, 0.15] as Rgba, extraWidth: 0.0508, extraPixels: 2 };
    const ops = planFrame(scene(), CAMERA, 1, policy({ halo: () => halo }), new Set([1]));
    expect(ops.map((op) => `${op.batch.layer}:${op.mode}`)).toEqual([
      "background:fill",
      "wire:stroke",
      "wire:stroke",
      "junction:fill",
      "wire:stroke",
      "junction:stroke",
    ]);
    expect(ops[4]!.lineWidth).toBeCloseTo(0.25 + 0.0508 + 2 / 4, 12);
    expect(ops[5]!.lineWidth).toBeCloseTo(0.0508 + 2 / 4, 12);
    expect(ops[5]!.color).toEqual(halo.color);
  });

  it("culls batches outside the view and below their zoom threshold", () => {
    const builder = new DisplayListBuilder();
    builder.stroke({ layer: "wire", role: "wire" }, 0.2, { kind: "polyline", points: [[500, 500], [510, 500]] });
    builder.stroke({ layer: "wire", role: "pin-number", minScale: 8 }, 0.2, { kind: "polyline", points: [[50, 50], [51, 50]] });
    expect(planFrame(builder.build(), CAMERA, 1, policy(), new Set())).toEqual([]);
    expect(planFrame(builder.build(), { ...CAMERA, scale: 8 }, 1, policy(), new Set())).toHaveLength(1);
  });

  it("hides batches the policy gives no colour", () => {
    const ops = planFrame(scene(), CAMERA, 1, policy({ color: (batch) => (batch.layer === "wire" ? null : GREEN) }), new Set());
    expect(ops.map((op) => op.batch.layer)).toEqual(["background", "junction"]);
  });
});

describe("planFrame with tiles", () => {
  // Net 1 along y = 5, one dot in each 10 mm tile from x = 5 to 95.
  function tiled() {
    const builder = new DisplayListBuilder(10);
    for (let x = 5; x < 100; x += 10) builder.fill({ layer: "wire", role: "wire", net: 1 }, { kind: "circle", center: [x, 5], radius: 0.5 });
    return builder.build();
  }
  // 200 px at 10 px/mm: x from 0 to 20 mm.
  const closeUp: Camera = { center: [10, 5], scale: 10, flipX: false, width: 200, height: 200 };

  it("draws a batch mostly out of view by its tiles in view", () => {
    const ops = planFrame(tiled(), closeUp, 1, policy(), new Set());
    expect(ops.map((op) => op.batch.bounds.minX)).toEqual([4.5, 14.5]);
  });

  it("draws a batch mostly in view whole, in one call", () => {
    const list = tiled();
    const ops = planFrame(list, { ...closeUp, center: [50, 5], scale: 2 }, 1, policy(), new Set());
    expect(ops).toHaveLength(1);
    expect(ops[0]!.batch).toBe(list.layers.get("wire")![0]);
  });

  it("gives the tiles of a highlighted batch its highlight colour", () => {
    const ops = planFrame(tiled(), closeUp, 1, policy(), new Set([1]));
    expect(ops.map((op) => op.color)).toEqual([MAGENTA, MAGENTA]);
  });
});
