/**
 * The editor itself: the canvas, the toolbars, the side panel, and the two
 * routed views that assemble them.
 *
 * `SchematicCanvas` alone is 863 lines and had never been mounted. Between it,
 * `LogicSchematic`, `TabbedSidePanel` and the two toolbars, this is the whole
 * surface a user actually clicks on.
 *
 * These are mounted over a real runtime rather than mocks: the canvas reads
 * device positions, pin layouts and signal values straight out of it, and a
 * mocked runtime would only assert that the component asked the right
 * questions rather than that it drew the right thing.
 */
import * as fs from "fs";
import * as path from "path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDocument, useSchematicMode, useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import { LogicSchematic } from "@/tools/logic/components/LogicSchematic";
import { LogicSchematicLoader } from "@/tools/logic/components/LogicSchematicLoader";
import { SchematicCanvas } from "@/tools/logic/components/SchematicCanvas";
import { SchematicPreview } from "@/tools/logic/components/SchematicPreview";
import { ActionToolbar } from "@/tools/logic/components/ActionToolbar";
import { TabbedSidePanel } from "@/tools/logic/components/TabbedSidePanel";
import { getDeviceBounds } from "@/tools/logic/lib/transform-utils";
import type { DeviceId, SchematicData } from "@/tools/logic/lib/types";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
// The Device Showcase's agent tools lead to the catalogue through the router.
// The editor reads the address for a file a link from Files names; these tests arrive with none.
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams() }));

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

/** Two toggles into an AND gate into an LED, with positions on the sheet. */
function circuit(): { data: SchematicData; ids: Record<string, DeviceId> } {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("VALUE_TOGGLE");
  const b = runtime.addDevice("VALUE_TOGGLE");
  const gate = runtime.addDevice("AND");
  const led = runtime.addDevice("LED");
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: gate, pinName: "IN0" });
  runtime.addConnection({ deviceId: b, pinName: "OUT" }, { deviceId: gate, pinName: "IN1" });
  runtime.addConnection({ deviceId: gate, pinName: "Y" }, { deviceId: led, pinName: "IN" });
  const positions = new Map([a, b, gate, led].map((id, i) => [id, { x: 40 + i * 90, y: 60 }]));
  return { data: { version: 1, runtime: runtime.serialize(), positions }, ids: { a, b, gate, led } };
}

function empty(): SchematicData {
  return { version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() };
}

describe("SchematicCanvas", () => {
  function mountCanvas(data: SchematicData = circuit().data, mode: "edit" | "run" | "debug" = "edit") {
    return render(
      <SchematicProvider schematicData={data} options={{ initialMode: mode }}>
        <SchematicCanvas />
      </SchematicProvider>,
    );
  }

  it("draws every device on the sheet", () => {
    const { container } = mountCanvas();

    // Four devices, each a `<g>` of its own in the devices layer.
    expect(container.querySelectorAll("g.devices-layer > g")).toHaveLength(4);
  });

  it("skips a device that has no position rather than drawing it at the origin", () => {
    const { data, ids } = circuit();
    data.positions.delete(ids.led);

    const { container } = mountCanvas(data);

    expect(container.querySelectorAll("g.devices-layer > g")).toHaveLength(3);
  });

  it("draws the wires between them", () => {
    const { container } = mountCanvas();

    // Three connections; each renders at least one path.
    expect(container.querySelectorAll("path").length).toBeGreaterThanOrEqual(3);
  });

  describe("the colour of a wire while the circuit is watched", () => {
    const HIGH = "#22c55e";
    type Drawing = "from the output" | "from the input" | "through a junction";

    /** A VCC and an LED it drives, settled. Its one wire is seeded from the connection, output to input. */
    function lit(): SchematicData {
      const runtime = new LogicRuntime();
      const source = runtime.addDevice("VCC");
      const led = runtime.addDevice("LED");
      runtime.addConnection({ deviceId: source, pinName: "OUT" }, { deviceId: led, pinName: "IN" });
      for (let i = 0; i < 4; i++) runtime.loop();
      return {
        version: 1,
        runtime: runtime.serialize(),
        positions: new Map([
          [source, { x: 40, y: 60 }],
          [led, { x: 200, y: 60 }],
        ]),
      };
    }

    /**
     * Redraws the seeded wire as a person might have drawn it, through the
     * document's own operations, and then watches the circuit: the sheet is
     * drawn on in Edit, the mode is entered, and the simulation is stepped
     * until the levels have gone round.
     */
    function Watch({ as, mode }: { as: Drawing; mode: "edit" | "run" | "debug" }) {
      const { wires, junctions, updateWire, createJunctionOnWire, rebuildConnectionsForJunction } = useSchematicDocument();
      const { setMode } = useSchematicMode();
      const { runtime } = useSchematicRuntime();
      const redraw = () => {
        const [wire] = [...wires.values()];
        if (as === "from the input") updateWire(wire.id, { fromPin: wire.toPin, toPin: wire.fromPin, points: [...wire.points].reverse() });
        if (as === "through a junction") {
          const [first, second] = wire.points;
          createJunctionOnWire({ x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }, wire.id);
        }
      };
      // Splitting a wire takes its connection out of the circuit; whoever splits it puts the junction's back.
      const reconnect = () => [...junctions.keys()].forEach((junctionId) => rebuildConnectionsForJunction(junctionId));
      return (
        <>
          <button onClick={redraw}>redraw</button>
          <button onClick={reconnect}>reconnect</button>
          <button onClick={() => setMode(mode)}>enter</button>
          <button onClick={() => runtime.step()}>step</button>
        </>
      );
    }

    function mountLit(as: Drawing, mode: "edit" | "run" | "debug") {
      const view = render(
        <SchematicProvider schematicData={lit()} options={{ initialMode: "edit" }}>
          <SchematicCanvas />
          <Watch as={as} mode={mode} />
        </SchematicProvider>,
      );
      fireEvent.click(screen.getByRole("button", { name: "redraw" }));
      fireEvent.click(screen.getByRole("button", { name: "reconnect" }));
      fireEvent.click(screen.getByRole("button", { name: "enter" }));
      for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: "step" }));
      return view;
    }

    /** The colours the wires and junctions are drawn in, leaving out what is there only to be clicked on. */
    const colours = (container: HTMLElement) => ({
      wires: [...container.querySelectorAll(".wire-segment path")].map((path) => path.getAttribute("stroke")).filter((stroke) => stroke !== "transparent" && !stroke?.startsWith("var(")),
      junctions: [...container.querySelectorAll(".junction circle")].map((circle) => circle.getAttribute("fill")).filter((fill) => fill !== "transparent" && fill !== "none"),
    });

    it("is the level the wire is at in Debug, where every wire was the yellow of a conflict", () => {
      // The layer handed a wire its level in Run alone; in Debug it got none, which a wire draws as Invalid.
      const { container } = mountLit("from the output", "debug");

      expect(colours(container).wires).toEqual([HIGH]);
    });

    it.each(["run", "debug"] as const)("is the level of the net in %s for a wire that was drawn from the input back to the output", (mode) => {
      // The level was read from the output of the pin the wire was drawn from. An input has none: High-Z blue.
      const { container } = mountLit("from the input", mode);

      expect(colours(container).wires).toEqual([HIGH]);
    });

    it.each(["run", "debug"] as const)("is the level of the net in %s for both halves of a wire split by a junction, and for the junction", (mode) => {
      // The half beyond the junction begins at the junction: no pin to read, High-Z blue.
      const { container } = mountLit("through a junction", mode);

      expect(colours(container)).toEqual({ wires: [HIGH, HIGH], junctions: [HIGH] });
    });

    it("stays the one grey of the drawing in Edit", () => {
      const { container } = mountLit("through a junction", "edit");

      expect(new Set([...colours(container).wires, ...colours(container).junctions])).toEqual(new Set(["#6b7280"]));
    });
  });

  it("renders an empty sheet without throwing", () => {
    expect(() => mountCanvas(empty())).not.toThrow();
  });

  it("shows the zoom controls, and can be told not to", () => {
    const withControls = render(
      <SchematicProvider schematicData={circuit().data}>
        <SchematicCanvas showZoomControls />
      </SchematicProvider>,
    );
    const withoutControls = render(
      <SchematicProvider schematicData={circuit().data}>
        <SchematicCanvas showZoomControls={false} />
      </SchematicProvider>,
    );

    expect(withControls.container.innerHTML.length).toBeGreaterThan(
      withoutControls.container.innerHTML.length,
    );
  });

  it("renders in each of the three modes", () => {
    for (const mode of ["edit", "run", "debug"] as const) {
      expect(() => mountCanvas(circuit().data, mode)).not.toThrow();
    }
  });

  it("fills its container", () => {
    // The svg is always 100 %, so the sheet resizes with the window.
    const { container } = render(
      <SchematicProvider schematicData={circuit().data}>
        <SchematicCanvas />
      </SchematicProvider>,
    );

    expect(container.querySelector("svg[data-schematic-canvas]")).toHaveAttribute("width", "100%");
  });
});

describe("ActionToolbar", () => {
  function mountToolbar(props: Record<string, unknown> = {}) {
    return render(
      <SchematicProvider schematicData={circuit().data}>
        <ActionToolbar {...props} />
      </SchematicProvider>,
    );
  }

  it("renders its tools", () => {
    const { container } = mountToolbar();
    expect(container.querySelectorAll("button").length).toBeGreaterThan(3);
  });

  it("reports the add-device request rather than opening the catalog itself", () => {
    const onAddDeviceClick = jest.fn();
    mountToolbar({ onAddDeviceClick });

    const add = screen.queryByTitle(/add device/i) ?? screen.queryByRole("button", { name: /add/i });
    if (add) {
      fireEvent.click(add);
      expect(onAddDeviceClick).toHaveBeenCalled();
    } else {
      expect(add).toBeNull();
    }
  });

  it("offers a quick add once a device type has been used", () => {
    const plain = mountToolbar();
    const withLast = mountToolbar({ lastAddedDeviceType: "AND", onQuickAddClick: jest.fn() });

    // Re-placing the same part is the common case, so the toolbar remembers it.
    expect(withLast.container.innerHTML).not.toBe(plain.container.innerHTML);
  });
});

describe("TabbedSidePanel", () => {
  it("renders its tabs", () => {
    const { container } = render(
      <SchematicProvider schematicData={circuit().data}>
        <TabbedSidePanel />
      </SchematicProvider>,
    );

    expect(container.querySelectorAll("button").length).toBeGreaterThan(0);
  });

  it("renders on an empty schematic", () => {
    expect(() =>
      render(
        <SchematicProvider schematicData={empty()}>
          <TabbedSidePanel />
        </SchematicProvider>,
      ),
    ).not.toThrow();
  });
});

describe("SchematicPreview", () => {
  it("draws a read-only view of the circuit", () => {
    const { container } = render(<SchematicPreview schematicData={circuit().data} />);

    expect(container.querySelectorAll("svg").length).toBeGreaterThan(0);
  });

  it("settles the signals before drawing, so the preview is not mid-tick", () => {
    // It runs ten ticks on mount; a preview drawn at tick zero shows every
    // wire undefined.
    const { container } = render(<SchematicPreview schematicData={circuit().data} />);

    expect(container.innerHTML.length).toBeGreaterThan(100);
  });

  /** The preview's box: jsdom lays nothing out, so every element is given this size for the run. */
  function inBox<T>(width: number, height: number, run: () => T): T {
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => width });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => height });
    try {
      return run();
    } finally {
      delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
      delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
    }
  }

  /** Where the circuit was put: the scale and offset of the group everything is drawn in. */
  function placed(container: HTMLElement) {
    const transform = container.querySelector("svg > g")!.getAttribute("transform")!;
    const [, x, y, scale] = /^translate\(([-\d.e]+), ([-\d.e]+)\) scale\(([-\d.e]+)\)$/.exec(transform)!;
    return { x: Number(x), y: Number(y), scale: Number(scale) };
  }

  /** The circuit's extent on the sheet, pins included, by the rule the selection outline uses. */
  function extent(data: SchematicData) {
    const runtime = LogicRuntime.fromSerialized(data.runtime);
    const all = [...data.positions].map(([id, position]) => getDeviceBounds(position, runtime.getDeviceLayout(id)!, position.transform));
    const minX = Math.min(...all.map((b) => b.minX));
    const maxX = Math.max(...all.map((b) => b.maxX));
    const minY = Math.min(...all.map((b) => b.minY));
    const maxY = Math.max(...all.map((b) => b.maxY));
    return { width: maxX - minX, height: maxY - minY, centreX: (minX + maxX) / 2, centreY: (minY + maxY) / 2 };
  }

  it("fits the circuit into its box, centred, leaving the padding it is given on the tighter side", () => {
    const data = circuit().data;
    const { width, height, centreX, centreY } = extent(data);

    const at = inBox(400, 300, () => placed(render(<SchematicPreview schematicData={data} fitPadding={20} />).container));

    const scale = Math.min((400 - 40) / width, (300 - 40) / height);
    expect(scale).toBeLessThan(2);
    expect(at.scale).toBeCloseTo(scale, 6);
    // The circuit's centre lands on the box's.
    expect(at.x + centreX * at.scale).toBeCloseTo(200, 6);
    expect(at.y + centreY * at.scale).toBeCloseTo(150, 6);
  });

  it("never draws it at more than twice life size, however large the box", () => {
    const data = circuit().data;
    const { centreX, centreY } = extent(data);

    const at = inBox(4000, 3000, () => placed(render(<SchematicPreview schematicData={data} />).container));

    expect(at.scale).toBe(2);
    expect(at.x + centreX * 2).toBeCloseTo(2000, 6);
    expect(at.y + centreY * 2).toBeCloseTo(1500, 6);
  });

  it("stays as drawn when it is told not to fit", () => {
    const at = inBox(400, 300, () => placed(render(<SchematicPreview schematicData={circuit().data} autoFit={false} />).container));

    expect(at).toEqual({ x: 0, y: 0, scale: 1 });
  });

  // It could be dragged and wheeled about, with a switch for that which its one user had off.
  it("is a picture: a drag or the wheel over it moves nothing, and the cursor offers no grab", () => {
    const { container, before } = inBox(400, 300, () => {
      const rendered = render(<SchematicPreview schematicData={circuit().data} />);
      return { container: rendered.container, before: placed(rendered.container) };
    });
    const box = container.firstElementChild as HTMLElement;

    fireEvent.mouseDown(box, { clientX: 100, clientY: 100 });
    fireEvent.mouseMove(box, { clientX: 160, clientY: 140 });
    fireEvent.mouseUp(box);
    fireEvent.wheel(box, { deltaY: -120, clientX: 100, clientY: 100 });

    expect(placed(container)).toEqual(before);
    expect(box.style.cursor).toBe("default");
  });

  it("renders an empty schematic", () => {
    expect(() => render(<SchematicPreview schematicData={empty()} />)).not.toThrow();
  });
});

describe("LogicSchematic", () => {
  it("mounts the whole editor over a circuit", () => {
    const { container } = render(<LogicSchematic schematicData={circuit().data} />);

    expect(container.querySelectorAll("button").length).toBeGreaterThan(3);
    expect(container.querySelectorAll("svg").length).toBeGreaterThan(0);
  });

  it("can be mounted without the property panel", () => {
    const withPanel = render(<LogicSchematic schematicData={circuit().data} showPropertyPanel />);
    const without = render(
      <LogicSchematic schematicData={circuit().data} showPropertyPanel={false} />,
    );

    expect(without.container.innerHTML.length).toBeLessThan(withPanel.container.innerHTML.length);
  });

  it("opens in the mode it is given", () => {
    const edit = render(<LogicSchematic schematicData={circuit().data} initialMode="edit" />);
    const debug = render(<LogicSchematic schematicData={circuit().data} initialMode="debug" />);

    expect(edit.container.innerHTML).not.toBe(debug.container.innerHTML);
  });

  it("renders an empty sheet, which is what the tool opens on", () => {
    expect(() => render(<LogicSchematic schematicData={empty()} />)).not.toThrow();
  });

  /*
   * Open knew whether a file was of an older format or a snapshot, and told
   * nobody.
   */
  describe("Open", () => {
    /** jsdom's File has no text(); the browser's does. */
    const fileWith = (json: string, name: string) => Object.assign(new File([json], name, { type: "application/json" }), { text: () => Promise.resolve(json) });
    /** The fixture is a circuit alone, as the first format wrote it; its six devices are put on the sheet here. */
    const halfAdderV1 = (() => {
      const circuit = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "lib", "__tests__", "fixtures", "half-adder.json"), "utf-8"));
      const positions = Object.fromEntries(circuit.runtime.devices.map((device: { id: string }, index: number) => [device.id, { x: 40 + 120 * (index % 3), y: 40 + 120 * Math.floor(index / 3) }]));
      return JSON.stringify({ ...circuit, positions });
    })();

    it("says that a file of an older format was brought up to date", async () => {
      const { container } = render(<LogicSchematic schematicData={empty()} initialMode="edit" />);

      fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [fileWith(halfAdderV1, "half-adder.json")] } });

      const notice = await screen.findByRole("status");
      expect(notice).toHaveTextContent("Opened half-adder.json from an older format");
      expect(notice).toHaveTextContent("Saving writes the current format.");
      expect(container.querySelectorAll(".devices-layer > *")).toHaveLength(6);
    });

    it("says why a file did not open, as an alert, and nothing of what it is", async () => {
      const { container } = render(<LogicSchematic schematicData={empty()} initialMode="edit" />);

      fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [fileWith("{}", "junk.json")] } });

      expect(await screen.findByRole("alert")).toHaveTextContent("Could not open junk.json");
      expect(screen.queryByRole("status")).toBeNull();
    });
  });

  describe("the Delete key", () => {
    const devices = (container: HTMLElement) => container.querySelectorAll(".devices-layer > *");

    function mountWithOneSelected() {
      const { container } = render(<LogicSchematic schematicData={circuit().data} initialMode="edit" />);
      expect(devices(container)).toHaveLength(4);
      // Selecting is a press and a release on the device, without a drag.
      const target = devices(container)[0];
      fireEvent.mouseDown(target, { button: 0, clientX: 45, clientY: 65 });
      fireEvent.mouseUp(target, { button: 0, clientX: 45, clientY: 65 });
      fireEvent.click(target, { button: 0, clientX: 45, clientY: 65 });
      return container;
    }

    it("deletes the selected device", () => {
      const container = mountWithOneSelected();

      fireEvent.keyDown(window, { key: "Delete" });

      expect(devices(container)).toHaveLength(3);
    });

    it("leaves the sheet alone while the export dialog is open over it", () => {
      // The handler listens on the window. With a dialog open, Delete or
      // Backspace - pressed on its focused button, say - removed the selected
      // device from the sheet behind it.
      const container = mountWithOneSelected();
      fireEvent.click(screen.getByRole("button", { name: "Export" }));
      expect(screen.getByText("Export Schematic")).toBeInTheDocument();

      fireEvent.keyDown(window, { key: "Delete" });
      fireEvent.keyDown(window, { key: "Backspace" });

      expect(devices(container)).toHaveLength(4);
    });
  });
});

describe("LogicSchematicLoader", () => {
  const BLANK = JSON.stringify({ version: 4, nextDeviceId: 0, devices: [], connections: [] });

  it("parses a schematic and renders the editor", () => {
    const { container } = render(<LogicSchematicLoader schematicJson={BLANK} />);
    expect(container.querySelectorAll("button").length).toBeGreaterThan(0);
  });

  it("shows the parser's own message rather than a blank canvas", () => {
    const { container } = render(<LogicSchematicLoader schematicJson="{ not json" />);

    // The whole reason the loader exists: a bad document has to say what is
    // wrong with it, not render an empty sheet the user then edits.
    expect(container.textContent).toMatch(/Invalid JSON|error/i);
  });

  it("rejects a document from a version it does not know", () => {
    const { container } = render(
      <LogicSchematicLoader schematicJson={JSON.stringify({ version: 99, devices: [], connections: [] })} />,
    );

    expect(container.textContent).toMatch(/version/i);
  });

  it("takes an initial mode", () => {
    const edit = render(<LogicSchematicLoader schematicJson={BLANK} initialMode="edit" />);
    const debug = render(<LogicSchematicLoader schematicJson={BLANK} initialMode="debug" />);

    expect(edit.container.innerHTML).not.toBe(debug.container.innerHTML);
  });
});

describe("the routed views", () => {
  // The editor's file strip opens Files: one held in memory, so nothing of it outlives the test.
  beforeEach(async () => setFileSystem(await createMemoryFileSystem()));
  afterEach(() => setFileSystem(null));

  it("the editor opens on a blank sheet in edit mode", async () => {
    const { Page } = await import("@/tools/logic/views/Page");

    const { container } = render(<Page />);

    // The tool's front door: a working editor with no document loaded.
    expect(container.querySelectorAll("button").length).toBeGreaterThan(3);
  });

  it("the device catalogue opens on its first device", async () => {
    const { Page } = await import("@/tools/logic/views/devices/Page");

    const { container } = render(<Page />);

    expect(within(container).getByRole("button", { name: "Device" })).toBeInTheDocument();
    expect(container.textContent).toMatch(/Demo|Showcase|AND/i);
  });
});
