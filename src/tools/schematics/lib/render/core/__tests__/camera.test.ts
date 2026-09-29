/** @jest-environment node */
import type { Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import {
  deviceTransform,
  fitBounds,
  MAX_SCALE,
  panBy,
  pictureTransform,
  screenToWorld,
  viewBounds,
  worldToScreen,
  zoomAt,
  type Camera,
} from "@/tools/schematics/lib/render/core/camera";

const CAMERA: Camera = { center: [100, 50], scale: 4, flipX: false, width: 800, height: 600 };

const close = (a: Vec2, b: Vec2) => {
  expect(a[0]).toBeCloseTo(b[0], 9);
  expect(a[1]).toBeCloseTo(b[1], 9);
};

describe("camera", () => {
  it("puts the centre in the middle of the viewport and round-trips points", () => {
    expect(worldToScreen(CAMERA, [100, 50])).toEqual([400, 300]);
    expect(worldToScreen(CAMERA, [110, 55])).toEqual([440, 320]);
    for (const camera of [CAMERA, { ...CAMERA, flipX: true }]) close(screenToWorld(camera, worldToScreen(camera, [12.5, -7])), [12.5, -7]);
  });

  it("mirrors x when the board is viewed from the bottom", () => {
    expect(worldToScreen({ ...CAMERA, flipX: true }, [110, 55])).toEqual([360, 320]);
  });

  it("zooms about the cursor, keeping the point under it fixed", () => {
    for (const camera of [CAMERA, { ...CAMERA, flipX: true }]) {
      const cursor: Vec2 = [650, 120];
      const before = screenToWorld(camera, cursor);
      const zoomed = zoomAt(camera, cursor, 2.5);
      expect(zoomed.scale).toBe(10);
      close(screenToWorld(zoomed, cursor), before);
    }
    expect(zoomAt(CAMERA, [0, 0], 1e9).scale).toBe(MAX_SCALE);
  });

  it("pans so content follows the drag, also when mirrored", () => {
    for (const camera of [CAMERA, { ...CAMERA, flipX: true }]) {
      const before = worldToScreen(camera, [120, 60]);
      const after = worldToScreen(panBy(camera, 30, -10), [120, 60]);
      close(after, [before[0] + 30, before[1] - 10]);
    }
  });

  it("fits a board's bounding box with a margin", () => {
    // A 407 × 184 mm board that starts left of the origin, like the TRS-80's.
    const fitted = fitBounds(CAMERA, { minX: -16, minY: 20, maxX: 391, maxY: 204 });
    expect(fitted.center).toEqual([187.5, 112]);
    expect(fitted.scale).toBeCloseTo((800 / 407) * 0.92, 9);
    const view = viewBounds(fitted);
    expect(view.minX).toBeLessThan(-16);
    expect(view.maxX).toBeGreaterThan(391);
  });

  it("maps world points to device pixels for the canvas transform", () => {
    for (const camera of [CAMERA, { ...CAMERA, flipX: true }]) {
      const [a, b, c, d, e, f] = deviceTransform(camera, 2);
      const [x, y] = [37, 81];
      const screen = worldToScreen(camera, [x, y]);
      close([a * x + c * y + e, b * x + d * y + f], [screen[0] * 2, screen[1] * 2]);
    }
  });
});

describe("pictureTransform", () => {
  it("moves each device pixel of a picture to where the new camera shows the same point, mirrored views too", () => {
    for (const flipX of [false, true]) {
      const from: Camera = { ...CAMERA, flipX };
      const to: Camera = { ...CAMERA, flipX, center: [112, 47], scale: 9.5 };
      const [a, b, c, d, e, f] = pictureTransform(from, to, 2);
      expect([b, c]).toEqual([0, 0]);
      for (const point of [[100, 50], [0, 0], [130, 20]] as Vec2[]) {
        const [x0, y0] = worldToScreen(from, point);
        const [x1, y1] = worldToScreen(to, point);
        close([a * x0 * 2 + e, d * y0 * 2 + f], [x1 * 2, y1 * 2]);
      }
    }
  });

  it("leaves a picture in place for the camera it was drawn with", () => {
    expect(pictureTransform(CAMERA, CAMERA, 2)).toEqual([1, 0, 0, 1, 0, 0]);
  });
});
