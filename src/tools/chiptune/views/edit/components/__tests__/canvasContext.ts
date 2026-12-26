/**
 * A recording 2D context, for the three components that draw rather than
 * render.
 *
 * jsdom has no canvas, so `getContext("2d")` returns null and every drawing
 * function short-circuits — the component renders an empty element and nothing
 * about what it draws is testable. This records the calls instead, so a test
 * can assert that the notes, the trace or the envelope were actually painted.
 */
export interface RecordedCall {
  method: string;
  args: unknown[];
  /** The fill style at the time of the call. */
  fill: string;
}

export interface FakeCanvasContext {
  calls: RecordedCall[];
  /** Every `fillRect` drawn, as `[x, y, width, height]`. */
  rects(): number[][];
  /** Every string passed to `fillText`. */
  texts(): string[];
}

const METHODS = [
  "clearRect",
  "fillRect",
  "strokeRect",
  "beginPath",
  "closePath",
  "moveTo",
  "lineTo",
  "arc",
  "stroke",
  "fill",
  "fillText",
  "strokeText",
  "save",
  "restore",
  "translate",
  "scale",
  "setLineDash",
  "quadraticCurveTo",
  "bezierCurveTo",
  "rect",
  "drawImage",
  "createLinearGradient",
  "setTransform",
  "resetTransform",
  "transform",
  "rotate",
  "clip",
  "ellipse",
  "arcTo",
  "measureText",
] as const;

/**
 * Install the fake for the duration of a suite.
 *
 * Returns the recorder, which is cleared between renders by `reset()`.
 */
export function installFakeCanvas(): FakeCanvasContext & { reset: () => void } {
  const calls: RecordedCall[] = [];

  const context: Record<string, unknown> = {
    canvas: null,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "start",
    textBaseline: "alphabetic",
    globalAlpha: 1,
    lineJoin: "miter",
    lineCap: "butt",
  };

  for (const method of METHODS) {
    context[method] = (...args: unknown[]) => {
      calls.push({ method, args, fill: String(context.fillStyle) });
      // A gradient is used as a fillStyle and a measurement is read back, so
      // both have to be object-shaped rather than undefined.
      if (method === "createLinearGradient") return { addColorStop: () => {} };
      if (method === "measureText") return { width: 10 };
      return undefined;
    };
  }

  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: function getContext(this: HTMLCanvasElement, kind: string) {
      if (kind !== "2d") return null;
      context.canvas = this;
      return context;
    },
  });

  return {
    calls,
    reset: () => {
      calls.length = 0;
    },
    rects: () =>
      calls.filter((call) => call.method === "fillRect").map((call) => call.args as number[]),
    texts: () =>
      calls.filter((call) => call.method === "fillText").map((call) => String(call.args[0])),
  };
}
