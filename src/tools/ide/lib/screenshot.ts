/**
 * A screenshot of the emulator's display, as the Emulator panel's camera
 * button takes it.
 *
 * @module tools/ide/lib/screenshot
 */

/** The display as a PNG, or null when no display is on screen. */
export function captureScreen(): Promise<Blob | null> {
  const canvas = document.querySelector("canvas[data-emulator-display]") as HTMLCanvasElement | null;
  if (!canvas) return Promise.resolve(null);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
