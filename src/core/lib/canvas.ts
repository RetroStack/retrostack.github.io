/**
 * Canvas helpers
 *
 * The steps between a drawing and an image file: load an image, draw an SVG
 * onto a canvas, take the canvas as a file. Each rejects where the browser
 * gives nothing, so that a caller's failure is one it hears about.
 *
 * @module core/lib/canvas
 */

/** An image from a URL, once it has loaded. Rejects when it does not. */
export function loadImage(src: string, failure = "Failed to load image"): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(failure));
    image.src = src;
  });
}

/**
 * A canvas's content as a file. Rejects where the browser gives none, which
 * it does for a canvas too large to encode.
 */
export function canvasToBlob(canvas: HTMLCanvasElement, type = "image/png", failure = "Failed to create PNG blob"): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(failure))), type);
  });
}

/**
 * An SVG element drawn onto a new canvas at `scale` device pixels per unit,
 * over `background` where one is given. The object URL made for the drawing
 * is let go of whether or not it succeeds.
 */
export async function rasteriseSvg(svg: SVGSVGElement, width: number, height: number, scale: number, background?: string): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = await loadImage(url, "Failed to load SVG image");

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not get canvas context");
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.scale(scale, scale);
    ctx.drawImage(image, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
