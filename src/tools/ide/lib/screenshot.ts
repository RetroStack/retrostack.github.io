/**
 * A screenshot of the emulator's display, as the Emulator panel's camera
 * button takes it.
 *
 * A screenshot, and a recording, are of a screen that is drawn as a picture:
 * the TRS-80's, the C64's and the Apple I's are, each on a canvas. The
 * trainers' digits, the front panels' lamps and the terminals' text are
 * drawn in the page itself, and there is nothing of them to take.
 *
 * @module tools/ide/lib/screenshot
 */

/** What is said where a machine has no such screen. */
export const NO_SCREEN_TO_CAPTURE = "This machine has no screen to capture: its display is drawn as digits, lamps or text.";

/** The canvas the machine's screen is drawn on, or null where none is on the page. */
export function screenCanvas(): HTMLCanvasElement | null {
  return typeof document === "undefined" ? null : document.querySelector<HTMLCanvasElement>("canvas[data-emulator-display]");
}

/** The display as a PNG, or null when no display is on screen. */
export function captureScreen(): Promise<Blob | null> {
  const canvas = screenCanvas();
  if (!canvas) return Promise.resolve(null);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
