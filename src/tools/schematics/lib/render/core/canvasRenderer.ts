import type { Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Rgba, Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { deviceTransform, pictureTransform, type Camera } from "@/tools/schematics/lib/render/core/camera";
import { toCss } from "@/tools/schematics/lib/render/core/color";
import { tracePath, type DisplayBatch, type DisplayList } from "@/tools/schematics/lib/render/core/displayList";
import { planFrame, type RenderPolicy } from "@/tools/schematics/lib/render/core/frame";

/**
 * Drawn above the scene: a box around a selected or marked part, or a marker of fixed screen size on a
 * probed pin. A box's `lineWidth` is its outline in CSS pixels, {@link OVERLAY_LINE_PX} when not given.
 */
export type Overlay = { kind: "box"; bounds: Bounds; stroke: Rgba; fill: Rgba; lineWidth?: number } | { kind: "marker"; at: Vec2; stroke: Rgba; fill: Rgba };

/** Outline width of overlay boxes, and marker radius and outline, in CSS pixels. */
const OVERLAY_LINE_PX = 2;
const MARKER_RADIUS_PX = 5;
const MARKER_LINE_PX = 1.5;

/** Paints display lists onto a canvas; Path2D objects are built once per batch. */
export class CanvasRenderer {
  private readonly paths = new WeakMap<DisplayBatch, Path2D>();
  private dpr = 1;
  /** A copy of a full picture and the camera it was drawn with, shown moved and scaled by `preview`. */
  private held: { copy: HTMLCanvasElement; camera: Camera } | undefined;
  private copy: HTMLCanvasElement | undefined;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly createPath: () => Path2D = () => new Path2D(),
    private readonly createCanvas: () => HTMLCanvasElement = () => document.createElement("canvas"),
  ) {}

  /** Keeps what the canvas shows, a full picture drawn with `camera`, for `preview`. */
  hold(camera: Camera): void {
    const copy = (this.copy ??= this.createCanvas());
    copy.width = this.canvas.width;
    copy.height = this.canvas.height;
    copy.getContext("2d")?.drawImage(this.canvas, 0, 0);
    this.held = { copy, camera };
  }

  release(): void {
    this.held = undefined;
  }

  /** Shows the held picture where `camera` would draw it, over the background; false when nothing is held. */
  preview(camera: Camera, background: Rgba): boolean {
    const ctx = this.canvas.getContext("2d");
    if (!ctx || !this.held) return false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = toCss(background);
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(...pictureTransform(this.held.camera, camera, this.dpr));
    ctx.drawImage(this.held.copy, 0, 0);
    return true;
  }

  /** Sizes the backing store to the CSS size times the device pixel ratio. */
  resize(width: number, height: number, dpr: number): void {
    this.dpr = dpr;
    const deviceWidth = Math.max(1, Math.round(width * dpr));
    const deviceHeight = Math.max(1, Math.round(height * dpr));
    if (this.canvas.width !== deviceWidth) this.canvas.width = deviceWidth;
    if (this.canvas.height !== deviceHeight) this.canvas.height = deviceHeight;
  }

  render(list: DisplayList, camera: Camera, policy: RenderPolicy, highlight: ReadonlySet<number>, overlays: readonly Overlay[] = []): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = toCss(policy.background);
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(...deviceTransform(camera, this.dpr));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const op of planFrame(list, camera, this.dpr, policy, highlight)) {
      const path = this.pathFor(op.batch);
      if (op.mode === "fill") {
        ctx.fillStyle = toCss(op.color);
        // Every shape of the batch is in this one path: see woundForFill
        ctx.fill(path, "nonzero");
      } else {
        ctx.strokeStyle = toCss(op.color);
        ctx.lineWidth = op.lineWidth;
        ctx.stroke(path);
      }
    }
    for (const overlay of overlays) {
      ctx.fillStyle = toCss(overlay.fill);
      ctx.strokeStyle = toCss(overlay.stroke);
      if (overlay.kind === "box") {
        const { bounds } = overlay;
        const [x, y, w, h] = [bounds.minX, bounds.minY, bounds.maxX - bounds.minX, bounds.maxY - bounds.minY];
        ctx.lineWidth = (overlay.lineWidth ?? OVERLAY_LINE_PX) / camera.scale;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
      } else {
        const marker = this.createPath();
        marker.arc(overlay.at[0], overlay.at[1], MARKER_RADIUS_PX / camera.scale, 0, 2 * Math.PI);
        ctx.lineWidth = MARKER_LINE_PX / camera.scale;
        ctx.fill(marker);
        ctx.stroke(marker);
      }
    }
  }

  private pathFor(batch: DisplayBatch): Path2D {
    let path = this.paths.get(batch);
    if (!path) {
      path = this.createPath();
      tracePath(batch, path);
      this.paths.set(batch, path);
    }
    return path;
  }
}
