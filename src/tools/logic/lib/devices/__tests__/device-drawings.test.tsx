/**
 * What a device draws, where the drawing is geometry a test can measure.
 *
 * `device-render.test.tsx` renders every device and asks only that it draws
 * something. These are the drawings that drew the wrong thing.
 */
import { render } from "@testing-library/react";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import type { ComponentMode, DeviceContext } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

function contextOf(definition: DeviceDefinition, config: Record<string, unknown> = {}): DeviceContext {
  return {
    input: new Map(),
    output: new Map(),
    state: new Map(Object.entries(definition.getInitialState?.() ?? {})),
    config: new Map(Object.entries({ ...definition.getInitialConfig?.(), ...config })),
    pinConfig: new Map(),
  };
}

function draw(definition: DeviceDefinition, context: DeviceContext, mode: ComponentMode = "run") {
  const Component = definition.Component;
  return render(
    <svg>
      <Component x={0} y={0} mode={mode} deviceId="D0" context={context} onConfigChange={() => {}} onClick={() => {}} />
    </svg>,
  ).container;
}

type Point = readonly [number, number];
const pointsOf = (polygon: Element): Point[] =>
  polygon
    .getAttribute("points")!
    .trim()
    .split(/\s+/)
    .map((pair) => pair.split(",").map(Number) as unknown as Point);

/** The shoelace area: nothing for a shape whose outline crosses itself into two equal halves. */
const area = (points: Point[]) => Math.abs(points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length]![1] - points[(i + 1) % points.length]![0] * y, 0)) / 2;

/** Whether the outline turns one way all the way round: a bar, a wedge, and no bow-tie. */
function convex(points: Point[]): boolean {
  const turns = points.map(([x, y], i) => {
    const [bx, by] = points[(i + 1) % points.length]!;
    const [cx, cy] = points[(i + 2) % points.length]!;
    return Math.sign((bx - x) * (cy - by) - (by - y) * (cx - bx));
  });
  return turns.every((turn) => turn === turns[0] && turn !== 0);
}

describe("the seven-segment display", () => {
  const definition = getDeviceDefinition("SEVEN_SEGMENT_DISPLAY")!;

  /*
   * The middle segment's six points were listed left end, left end, left
   * end, right end: its outline crossed itself, and it drew as two wedges
   * meeting in a point where every digit with a middle bar has a bar.
   */
  it("draws each of its seven segments as a bar: an outline that does not cross itself", () => {
    const segments = [...draw(definition, contextOf(definition)).querySelectorAll("polygon")].map(pointsOf);

    expect(segments).toHaveLength(7);
    for (const segment of segments) {
      expect(convex(segment)).toBe(true);
      expect(area(segment)).toBeGreaterThan(40);
    }
  });

  it("draws the middle segment across the digit, as thick as the others and pointed at both ends", () => {
    const g = [...draw(definition, contextOf(definition)).querySelectorAll("polygon")].map(pointsOf)[6]!;
    const xs = g.map(([x]) => x);
    const ys = g.map(([, y]) => y);

    expect(g).toHaveLength(6);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([-10, 10]);
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([-2.5, 2.5]);
    // The two points are on the middle line.
    expect(g.filter(([x]) => Math.abs(x) === 10).map(([, y]) => y)).toEqual([0, 0]);
  });

  // The decimal point's pin was at 42 on a body that ended at 40: it hung below the box.
  it("holds every pin inside its body, the decimal point's too", () => {
    const layout = definition.getLayout(contextOf(definition).config);
    const body = draw(definition, contextOf(definition)).querySelector("rect")!;
    const top = Number(body.getAttribute("y"));
    const bottom = top + Number(body.getAttribute("height"));

    expect(Object.keys(layout.pins)).toEqual(["a", "b", "c", "d", "e", "f", "g", "dp"]);
    for (const pin of Object.values(layout.pins)) {
      expect(pin.y).toBeGreaterThan(top + 4);
      expect(pin.y).toBeLessThan(bottom - 4);
    }
    // What is drawn is what the layout says, about the device's middle line.
    expect([top, bottom]).toEqual([-layout.height / 2, layout.height / 2]);
  });

  it("leaves every pin where a saved wire ends on it", () => {
    const layout = definition.getLayout(contextOf(definition).config);

    expect(Object.fromEntries(Object.entries(layout.pins).map(([name, pin]) => [name, [pin.x, pin.y]]))).toEqual({
      a: [-20, -28],
      b: [-20, -18],
      c: [-20, -8],
      d: [-20, 2],
      e: [-20, 12],
      f: [-20, 22],
      g: [-20, 32],
      dp: [-20, 42],
    });
    expect(Object.keys(definition.getLayout(contextOf(definition, { hasDecimalPoint: false }).config).pins)).not.toContain("dp");
  });
});
