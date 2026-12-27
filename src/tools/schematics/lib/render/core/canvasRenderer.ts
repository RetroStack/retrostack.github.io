import type { Bounds } from "@/tools/schematics/lib/kicad/common/geometry";
import type { Rgba, Vec2 } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import { boundsIntersect } from "@/tools/schematics/lib/kicad/common/geometry";
import { pictureBudget, pngHeader } from "@/tools/schematics/lib/kicad/common/pngHeader";
import { deviceTransform, pictureTransform, viewBounds, type Camera } from "@/tools/schematics/lib/render/core/camera";
import { toCss } from "@/tools/schematics/lib/render/core/color";
import { tracePath, type DisplayBatch, type DisplayImage, type DisplayList } from "@/tools/schematics/lib/render/core/displayList";
import { base64ToBytes } from "@/core/lib/encoding/base64";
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
/** The outline of a picture that is not decoded yet, or cannot be: where it lies is still seen. */
const PICTURE_OUTLINE: Rgba = [128, 128, 128, 1];

/** Frees a decoded picture now, without waiting for it to be collected. */
function closePicture(picture: CanvasImageSource | "pending" | "failed"): void {
  if (typeof picture !== "string" && "close" in picture && typeof picture.close === "function") picture.close();
}

/** A picture's base64 PNG as something a canvas draws. */
async function decodePicture(data: string): Promise<CanvasImageSource> {
  return createImageBitmap(new Blob([new Uint8Array(base64ToBytes(data))], { type: "image/png" }));
}

/** Paints display lists onto a canvas; Path2D objects are built once per batch. */
export class CanvasRenderer {
  private readonly paths = new WeakMap<DisplayBatch, Path2D>();
  /**
   * The pictures of the sheet being drawn: each decoded, on its way ("pending"), or not one a
   * canvas may draw ("failed"). They are a file's bytes, so each is held to what a picture and a
   * sheet may declare before it is decoded, here as well as where the file is read: a project
   * file's bundle did not come through the parser.
   */
  private pictures = new Map<DisplayImage, CanvasImageSource | "pending" | "failed">();
  private pictureList: DisplayList | undefined;
  private budget = pictureBudget();
  /** The decode under way: the next waits for it, so that one picture is decoded at a time. */
  private decoding: Promise<unknown> = Promise.resolve();
  /** Called when a picture has been decoded: what is on the canvas has only its outline. */
  onImage: (() => void) | undefined;
  private dpr = 1;
  /** A copy of a full picture and the camera it was drawn with, shown moved and scaled by `preview`. */
  private held: { copy: HTMLCanvasElement; camera: Camera } | undefined;
  private copy: HTMLCanvasElement | undefined;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly createPath: () => Path2D = () => new Path2D(),
    private readonly createCanvas: () => HTMLCanvasElement = () => document.createElement("canvas"),
    private readonly decode: (data: string) => Promise<CanvasImageSource> = decodePicture,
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
    // Another sheet's pictures are let go of before this one's are decoded.
    if (list !== this.pictureList) {
      this.releasePictures();
      this.pictureList = list;
    }
    // The sheet's pictures lie under everything drawn. One out of view is neither drawn nor decoded.
    const view = list.images ? viewBounds(camera) : undefined;
    for (const image of list.images ?? []) {
      if (!boundsIntersect(image.bounds, view!)) continue;
      const { minX, minY, maxX, maxY } = image.bounds;
      const picture = this.pictureFor(image);
      if (typeof picture !== "string") {
        ctx.drawImage(picture, minX, minY, maxX - minX, maxY - minY);
      } else {
        ctx.strokeStyle = toCss(PICTURE_OUTLINE);
        ctx.lineWidth = 1 / camera.scale;
        ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
      }
    }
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

  /** Lets go of everything the renderer holds for the sheet it drew: its decoded pictures. */
  dispose(): void {
    this.releasePictures();
    this.pictureList = undefined;
  }

  private releasePictures(): void {
    for (const picture of this.pictures.values()) closePicture(picture);
    this.pictures = new Map();
    this.budget = pictureBudget();
  }

  /** A picture as the canvas draws it; decoding is asked for the first time it is drawn. */
  private pictureFor(image: DisplayImage): CanvasImageSource | "pending" | "failed" {
    const known = this.pictures.get(image);
    if (known) return known;
    // Its declared size, before anything is decoded.
    if (!this.budget.take(pngHeader(image.data))) {
      this.pictures.set(image, "failed");
      return "failed";
    }
    const pictures = this.pictures;
    pictures.set(image, "pending");
    const decoded = this.decoding.then(() => this.decode(image.data));
    // Whether this one works or not, the next has its turn.
    this.decoding = decoded.catch(() => undefined);
    decoded.then(
      (picture) => {
        // Its sheet may have gone while it was decoded.
        if (this.pictures !== pictures) return closePicture(picture);
        pictures.set(image, picture);
        this.onImage?.();
      },
      () => pictures.set(image, "failed"),
    );
    return "pending";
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
