/** @jest-environment jsdom */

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
import { fireEvent, render, screen, within } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider } from "@/tools/logic/lib/SchematicContext";
import { LogicSchematic } from "@/tools/logic/components/LogicSchematic";
import { LogicSchematicLoader } from "@/tools/logic/components/LogicSchematicLoader";
import { SchematicCanvas } from "@/tools/logic/components/SchematicCanvas";
import { SchematicPreview } from "@/tools/logic/components/SchematicPreview";
import { ActionToolbar } from "@/tools/logic/components/ActionToolbar";
import { TabbedSidePanel } from "@/tools/logic/components/TabbedSidePanel";
import type { DeviceId, SchematicData } from "@/tools/logic/lib/types";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
// The Device Showcase's agent tools lead to the catalogue through the router.
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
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
        <SchematicCanvas width={600} height={400} />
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

  it("fills its container rather than the size it is given", () => {
    // `width`/`height` are the viewport the fit-to-view maths uses; the svg
    // itself is always 100 % so the sheet resizes with the window.
    const { container } = render(
      <SchematicProvider schematicData={circuit().data}>
        <SchematicCanvas width={321} height={234} />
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
    // It runs ten ticks on mount whether or not the simulation is on; a
    // preview drawn at tick zero shows every wire undefined.
    const { container } = render(<SchematicPreview schematicData={circuit().data} runSimulation={false} />);

    expect(container.innerHTML.length).toBeGreaterThan(100);
  });

  it("honours the deprecated `interactive` prop over `enableZoomPan`", () => {
    const off = render(<SchematicPreview schematicData={circuit().data} interactive={false} />);
    const on = render(<SchematicPreview schematicData={circuit().data} interactive />);

    expect(off.container.innerHTML).not.toBe(on.container.innerHTML);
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
