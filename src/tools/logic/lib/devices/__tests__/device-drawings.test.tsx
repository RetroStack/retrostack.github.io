/**
 * What a device draws, where the drawing is geometry a test can measure.
 *
 * `device-render.test.tsx` renders every device and asks only that it draws
 * something. These are the drawings that drew the wrong thing.
 */
import { render } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { getDeviceDefinition } from "@/tools/logic/lib/devices/index";
import type { DeviceDefinition } from "@/tools/logic/lib/devices/device-definition";
import type { ComponentMode, DeviceContext, PinConfigOptions } from "@/tools/logic/lib/types";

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

/*
 * A pin's stub is drawn on the wire's side of its inversion bubble, so its
 * color is the wire's value. The runtime stores an input after the pin's
 * inversion and an output after it too: an input's stub takes the stored
 * value with the inversion taken off again, and an output's the stored value.
 * Seven devices colored the stub from the other side of the bubble, so an
 * inverted pin's stub showed the opposite of the wire it joins.
 */
describe("a pin's stub, on a pin that inverts", () => {
  const HIGH = "#22c55e";
  const LOW = "#6b7280";
  const settle = (runtime: LogicRuntime) => {
    for (let i = 0; i < 4; i += 1) runtime.loop();
  };

  /** The stub that ends on a pin of the layout, and the dot drawn on that end, if the device draws one. */
  function stubOf(type: string, context: DeviceContext, pinName: string) {
    const definition = getDeviceDefinition(type)!;
    const pin = definition.getLayout(context.config).pins[pinName]!;
    const drawn = draw(definition, context);
    const at = (element: Element, x: string, y: string) => Number(element.getAttribute(x)) === pin.x && Number(element.getAttribute(y)) === pin.y;
    const line = [...drawn.querySelectorAll("line")].find((candidate) => at(candidate, "x1", "y1") || at(candidate, "x2", "y2"));
    const dot = [...drawn.querySelectorAll("circle")].find((candidate) => at(candidate, "cx", "cy") && candidate.getAttribute("r") === "3");
    return { stub: line?.getAttribute("stroke"), dot: dot?.getAttribute("fill") ?? null, drawn };
  }

  /** A device with VCC on its inverted input: the wire is HIGH, and the device reads LOW. */
  function fedHigh(type: string, config: Record<string, unknown> = {}) {
    const runtime = new LogicRuntime();
    const vcc = runtime.addDevice("VCC");
    const device = runtime.addDevice(type, config);
    runtime.setPinConfig(device, "IN", { inverted: true });
    runtime.addConnection({ deviceId: vcc, pinName: "OUT" }, { deviceId: device, pinName: "IN" });
    settle(runtime);
    const context = runtime.getDevice(device)!.context;
    expect(context.input.get("IN")).toBe(false);
    return context;
  }

  it.each(["LAMP", "LED", "VALUE_DISPLAY", "SHEET_OUTPUT"])("colors a %s's input stub as the wire, HIGH, while the device reads LOW", (type) => {
    const { stub, dot } = stubOf(type, fedHigh(type), "IN");

    expect(stub).toBe(HIGH);
    // A dot on the wire's end is the wire's color too.
    if (dot !== null) expect(dot).toBe(HIGH);
  });

  it("leaves what the device itself shows on the value it reads: the lamp is off", () => {
    const { drawn } = stubOf("LAMP", fedHigh("LAMP"), "IN");

    expect(drawn.querySelector('circle[r="12"]')).toHaveAttribute("fill", "#374151");
  });

  it("colors a Value Toggle's output stub as what it drives, LOW, while its face says H", () => {
    const runtime = new LogicRuntime();
    const toggle = runtime.addDevice("VALUE_TOGGLE");
    runtime.setPinConfig(toggle, "OUT", { inverted: true });
    settle(runtime);
    const context = runtime.getDevice(toggle)!.context;
    expect(context.output.get("OUT")).toBe(false);

    const { stub, dot, drawn } = stubOf("VALUE_TOGGLE", context, "OUT");

    expect([stub, dot]).toEqual([LOW, LOW]);
    expect(drawn).toHaveTextContent("H");
  });

  it("colors a Sheet Input's output stub as what it drives", () => {
    const runtime = new LogicRuntime();
    const input = runtime.addDevice("SHEET_INPUT", { label: "A" });
    runtime.setPinConfig(input, "OUT", { inverted: true });
    runtime.setSheetInputValue(input, true);
    settle(runtime);
    const context = runtime.getDevice(input)!.context;
    expect(context.output.get("OUT")).toBe(false);

    expect(stubOf("SHEET_INPUT", context, "OUT")).toMatchObject({ stub: LOW, dot: LOW });
  });

  /*
   * The bus pin of a Bus Maker and of a Bus Splitter was drawn with no
   * options at all and as High-Z, whatever was on it. The panel offers the
   * options on it and the runtime applies them, so a bus that was inverted
   * inverted with no bubble to say so.
   */
  describe("of a bus", () => {
    const MIXED = "#a855f7";

    /** A Bus Maker as it is placed, four signals wide, with `high` of them on VCC and the rest on GND. */
    function maker(options: PinConfigOptions, high = 2) {
      const runtime = new LogicRuntime();
      const vcc = runtime.addDevice("VCC");
      const gnd = runtime.addDevice("GND");
      const device = runtime.addDevice("BUS_MAKER");
      runtime.setPinConfig(device, "BUS", options);
      ["D0", "D1", "D2", "D3"].forEach((pinName, i) => {
        expect(runtime.addConnection({ deviceId: i < high ? vcc : gnd, pinName: "OUT" }, { deviceId: device, pinName })).toEqual({ ok: true });
      });
      settle(runtime);
      return { runtime, device, context: runtime.getDevice(device)!.context };
    }

    it("colors a Bus Maker's bus stub by the bus it drives", () => {
      expect(stubOf("BUS_MAKER", maker({}).context, "BUS").stub).toBe(MIXED);
    });

    it("draws the bubble, the open-collector mark and the terminator its bus pin is given", () => {
      const plain = stubOf("BUS_MAKER", maker({}).context, "BUS").drawn;
      const marked = stubOf("BUS_MAKER", maker({ inverted: true, openCollector: true, terminated: true }).context, "BUS").drawn;

      // The bubble is a circle, the open-collector mark a diamond with a line under it, the terminator two lines.
      expect(marked.querySelectorAll("circle").length).toBe(plain.querySelectorAll("circle").length + 1);
      expect(marked.querySelectorAll("polygon").length).toBe(plain.querySelectorAll("polygon").length + 1);
      expect(marked.querySelectorAll("line").length).toBeGreaterThan(plain.querySelectorAll("line").length + 1);
    });

    it("colors a Bus Splitter's bus stub by the bus on the wire, and draws its bubble", () => {
      const { runtime, device } = maker({});
      const splitter = runtime.addDevice("BUS_SPLITTER");
      runtime.setPinConfig(splitter, "BUS", { inverted: true });
      expect(runtime.addConnection({ deviceId: device, pinName: "BUS" }, { deviceId: splitter, pinName: "BUS" })).toEqual({ ok: true });
      settle(runtime);
      const context = runtime.getDevice(splitter)!.context;
      // Inverted on the way in: the splitter reads D0 LOW, and the wire has it HIGH.
      expect(context.output.get("D0")).toBe(false);

      const { stub, drawn } = stubOf("BUS_SPLITTER", context, "BUS");
      const plain = stubOf("BUS_SPLITTER", { ...context, pinConfig: new Map() }, "BUS").drawn;

      expect(stub).toBe(MIXED);
      expect(drawn.querySelectorAll("circle").length).toBe(plain.querySelectorAll("circle").length + 1);
    });

    it("colors a Bus Splitter's stub HIGH for a bus that is all HIGH on the wire, though it reads it LOW", () => {
      const { runtime, device } = maker({}, 4);
      const splitter = runtime.addDevice("BUS_SPLITTER");
      runtime.setPinConfig(splitter, "BUS", { inverted: true });
      expect(runtime.addConnection({ deviceId: device, pinName: "BUS" }, { deviceId: splitter, pinName: "BUS" })).toEqual({ ok: true });
      settle(runtime);
      const context = runtime.getDevice(splitter)!.context;
      expect(["D0", "D1", "D2", "D3"].map((pinName) => context.output.get(pinName))).toEqual([false, false, false, false]);

      expect(stubOf("BUS_SPLITTER", context, "BUS").stub).toBe(HIGH);
    });
  });
});

/*
 * A sub-sheet's pins were laid out on the edges of its body, and drawn at
 * the ends of stubs 15 px out from them. A wire ended on the edge, inside
 * the stub; the place to hover for a pin was off its dot, and the device's
 * bounds left its stubs out.
 */
describe("a sub-sheet's pins", () => {
  /** A sheet with one input and one output: the device has a pin on each side. */
  function subSheet(): string {
    const sub = new LogicRuntime();
    const a = sub.addDevice("SHEET_INPUT", { label: "A" });
    const y = sub.addDevice("SHEET_OUTPUT", { label: "Y" });
    sub.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: y, pinName: "IN" });
    return JSON.stringify(sub.serialize());
  }

  it("are laid out where their dots are drawn, at the ends of their stubs", () => {
    const definition = getDeviceDefinition("SCHEMATIC")!;
    const context = contextOf(definition, { schematicJson: subSheet(), name: "SUB" });
    const layout = definition.getLayout(context.config);
    const drawn = draw(definition, context);
    const dots = [...drawn.querySelectorAll('circle[r="3"]')].map((dot) => [Number(dot.getAttribute("cx")), Number(dot.getAttribute("cy"))]);

    expect(Object.keys(layout.pins)).toEqual(["A", "Y"]);
    expect(dots).toHaveLength(2);
    expect(dots).toEqual(expect.arrayContaining(Object.values(layout.pins).map((pin) => [pin.x, pin.y])));
    // A stub's length out from the body on each side.
    expect([layout.pins.A!.x, layout.pins.Y!.x]).toEqual([-15, layout.width + 15]);
  });
});
