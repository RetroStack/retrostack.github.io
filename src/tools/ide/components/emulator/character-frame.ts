/**
 * Frame buffers for the character-cell screens (TRS-80, Apple-1).
 *
 * Each screen keeps one ImageData for its canvas and redraws into it every frame. Reading
 * the canvas back with getImageData after clearing it allocated a full frame of garbage
 * per render; reuse plus an in-memory clear leaves the per-frame cost at the glyph writes.
 */

/** The frame for a canvas of the given size, reusing `current` while the size matches. */
export function acquireFrame(
  ctx: Pick<CanvasRenderingContext2D, "createImageData">,
  current: ImageData | null,
  width: number,
  height: number,
): ImageData {
  if (current && current.width === width && current.height === height) return current;
  return ctx.createImageData(width, height);
}

const LITTLE_ENDIAN = new Uint8Array(new Uint32Array([0x000000ff]).buffer)[0] === 0xff;
/** RGBA (0, 0, 0, 255) as one 32-bit word in this platform's byte order. */
const OPAQUE_BLACK = LITTLE_ENDIAN ? 0xff000000 : 0x000000ff;

/** Clear a frame to opaque black without touching the canvas. */
export function clearFrame(pixels: Uint8ClampedArray): void {
  new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length >> 2).fill(OPAQUE_BLACK);
}
