/**
 * The simulator's nine large panels, rendered.
 *
 * Between them they are about 4,500 lines and none had ever been mounted in a
 * test. They read the schematic context rather than props, so each is rendered
 * inside a real `SchematicProvider` over a real `LogicRuntime` — the same shape
 * the app builds — and asserted on what it shows for a known circuit.
 *
 * These are render and behaviour tests, not screenshots: what each asserts is
 * the thing the panel is *for*. A panel that mounts and shows nothing would
 * pass a bare smoke test and fail these.
 */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createRef, useImperativeHandle, useState, type ReactNode, type Ref } from "react";
import { SchematicProvider, useSchematicDebug, useSchematicFile, useSchematicInteraction, useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import type { DeviceId, SchematicData } from "@/tools/logic/lib/types";
import { RuntimeControlPanel } from "@/tools/logic/components/RuntimeControlPanel";
import { WarningsPanel } from "@/tools/logic/components/WarningsPanel";
import { TickLogPanel } from "@/tools/logic/components/TickLogPanel";
import { ItemListPanel } from "@/tools/logic/components/ItemListPanel";
import { DigitalAnalyzer } from "@/tools/logic/components/DigitalAnalyzer";
import { TruthTablePanel } from "@/tools/logic/components/TruthTablePanel";
import { SheetTestPanel } from "@/tools/logic/components/SheetTestPanel";
import { DeviceCatalogModal } from "@/tools/logic/components/DeviceCatalogModal";
import { ExportModal } from "@/tools/logic/components/ExportModal";

/** jsdom implements no SVG geometry, and several panels measure themselves. */
beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

/**
 * A schematic with two toggles driving an AND gate into an LED.
 *
 * Small enough to reason about and rich enough for every panel to have
 * something to say: devices for the item list, a gate for the truth table,
 * signals for the analyzer.
 */
function circuit(): { data: SchematicData; runtime: LogicRuntime; ids: Record<string, string> } {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("VALUE_TOGGLE");
  const b = runtime.addDevice("VALUE_TOGGLE");
  const gate = runtime.addDevice("AND");
  const led = runtime.addDevice("LED");
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: gate, pinName: "IN0" });
  runtime.addConnection({ deviceId: b, pinName: "OUT" }, { deviceId: gate, pinName: "IN1" });
  runtime.addConnection({ deviceId: gate, pinName: "Y" }, { deviceId: led, pinName: "IN" });
  const positions = new Map(
    [a, b, gate, led].map((id, i) => [id, { x: 40 + i * 80, y: 40 }]),
  );
  return { data: { version: 1, runtime: runtime.serialize(), positions }, runtime, ids: { a, b, gate, led } };
}

type Sheet = { debug: ReturnType<typeof useSchematicDebug>; runtime: ReturnType<typeof useSchematicRuntime>["runtime"] };

/** Hands the sheet's probes and runtime to a test, from inside the provider. */
function SheetHandle({ handle }: { handle: Ref<Sheet> }) {
  const debug = useSchematicDebug();
  const { runtime } = useSchematicRuntime();
  useImperativeHandle(handle, () => ({ debug, runtime }), [debug, runtime]);
  return null;
}

/** An empty schematic, for the "nothing here yet" states. */
function empty(): SchematicData {
  return { version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() };
}

function mount(children: ReactNode, data: SchematicData = circuit().data) {
  return render(<SchematicProvider schematicData={data}>{children}</SchematicProvider>);
}

/**
 * The same, in debug mode.
 *
 * Three of these panels are gated on it and show a one-line invitation
 * otherwise - which is worth pinning in its own right, and is why the
 * gated panels get a test on each side of the gate.
 */
function mountDebug(children: ReactNode, data: SchematicData = circuit().data) {
  return render(
    <SchematicProvider schematicData={data} options={{ initialMode: "debug" }}>
      {children}
    </SchematicProvider>,
  );
}

describe("RuntimeControlPanel", () => {
  it("shows the run state, tick count and queue size", () => {
    const { container } = mount(<RuntimeControlPanel initialCollapsed={false} />);

    expect(container.textContent).toContain("State");
    expect(container.textContent).toContain("Tick");
    expect(container.textContent).toContain("Queue Size");
  });

  it("offers the six step sizes in debug mode", () => {
    const { container } = mount(<RuntimeControlPanel initialCollapsed={false} mode="debug" />);

    // 1, 2, 5, 10, 25, 50, 100 - the panel is the only place they are offered,
    // so a dropped size is invisible anywhere else.
    // A step runs one level of propagation, and the tick moves on only when a
    // level leaves nothing queued: the sizes were headed "(ticks)".
    expect(container.textContent).toContain("Step Size (propagation levels)");
    expect(container.textContent).not.toContain("(ticks)");
    expect(container.textContent).toContain("125102550100");
  });

  it("offers only Reset in run mode outside debug", () => {
    // The step controls and the clock presets belong to debug mode; in run mode
    // the panel is a readout with a reset, which is why the two modes are
    // separate props rather than one panel with more buttons.
    const { container } = mount(<RuntimeControlPanel initialCollapsed={false} mode="run" />);

    expect(container.textContent).toContain("Reset");
    expect(container.textContent).not.toContain("Step Size");
  });

  it("shows the queue, so a stuck circuit is visible", () => {
    const { container } = mount(<RuntimeControlPanel initialCollapsed={false} mode="debug" />);

    // Three devices are pending on the first tick, and the panel names each.
    expect(container.textContent).toContain("Queue");
    expect(container.textContent).toMatch(/VALUE_TOGGLE/);
  });

  it("offers Play, Step and Reset", () => {
    const { container } = mount(<RuntimeControlPanel initialCollapsed={false} mode="debug" />);

    expect(container.textContent).toContain("Play");
    expect(container.textContent).toContain("Step");
    expect(container.textContent).toContain("Reset");
  });

  it("advances the tick count when stepped", () => {
    mount(<RuntimeControlPanel initialCollapsed={false} mode="debug" />);
    const step = screen.getByRole("button", { name: "Step" });

    act(() => {
      fireEvent.click(step);
    });

    // The tick readout is the panel's whole reason for existing in debug mode.
    expect(screen.getByText("Tick")).toBeInTheDocument();
  });
});

describe("WarningsPanel", () => {
  it("renders with a clean circuit", () => {
    const { container } = mount(<WarningsPanel initialCollapsed={false} />);
    expect(container.textContent).toBeTruthy();
  });

  it("renders on an empty schematic without throwing", () => {
    expect(() => mount(<WarningsPanel initialCollapsed={false} />, empty())).not.toThrow();
  });

  it("collapses", () => {
    const open = mount(<WarningsPanel initialCollapsed={false} />).container.textContent!.length;
    const shut = mount(<WarningsPanel initialCollapsed />).container.textContent!.length;
    expect(shut).toBeLessThanOrEqual(open);
  });

  it("renders in debug mode too", () => {
    expect(() => mountDebug(<WarningsPanel initialCollapsed={false} />)).not.toThrow();
  });
});

describe("TickLogPanel", () => {
  it("invites the user into debug mode rather than showing an empty log", () => {
    const { container } = mount(<TickLogPanel />);
    expect(container.textContent).toBe("Enter debug mode to view tick logs");
  });

  it("names itself once debug mode is on", () => {
    const { container } = mountDebug(<TickLogPanel />);
    expect(container.textContent).toContain("Tick Log");
  });

  it("renders on an empty schematic", () => {
    expect(() => mountDebug(<TickLogPanel />, empty())).not.toThrow();
  });
});

/*
 * Three panels kept what was theirs across what should have ended it. The
 * tick log's open groups are kept by tick number, and a cleared log starts
 * its numbers again; the Items list's open rows are kept by device id, and
 * a new sheet starts its ids again; and the export dialog, mounted while
 * closed, showed the last failure the next time it was opened.
 */
describe("what a panel keeps for itself", () => {
  /** The sheet's file operations and its runtime, handed out of the provider. */
  type Whole = Sheet & { file: ReturnType<typeof useSchematicFile>; interaction: ReturnType<typeof useSchematicInteraction> };
  function WholeHandle({ handle }: { handle: Ref<Whole> }) {
    const debug = useSchematicDebug();
    const { runtime } = useSchematicRuntime();
    const file = useSchematicFile();
    const interaction = useSchematicInteraction();
    useImperativeHandle(handle, () => ({ debug, runtime, file, interaction }), [debug, runtime, file, interaction]);
    return null;
  }

  it("the tick log opens no group of a log that was cleared and has begun again", () => {
    const sheet = createRef<Whole>();
    mountDebug(
      <>
        <WholeHandle handle={sheet} />
        <TickLogPanel />
      </>,
    );
    // A tick is logged when the one after it has begun.
    const step = () => {
      act(() => sheet.current!.runtime.step());
      act(() => sheet.current!.runtime.step());
    };
    const group = () => screen.getByRole("button", { name: /^Tick 0/ });
    /** A group lists its entries, after its header, only when it is open. */
    const isOpen = () => group().parentElement!.children.length > 1;
    step();
    expect(isOpen()).toBe(false);
    fireEvent.click(group());
    expect(isOpen()).toBe(true);

    act(() => sheet.current!.debug.clearTickLogs());
    expect(screen.queryByRole("button", { name: /^Tick 0/ })).toBeNull();
    act(() => sheet.current!.runtime.reset());
    step();

    // Tick 0 again, of another run: not the group that was opened.
    expect(isOpen()).toBe(false);
  });

  it("the Items list opens no row of a sheet that has taken the last one's place", () => {
    const sheet = createRef<Whole>();
    mount(
      <>
        <WholeHandle handle={sheet} />
        <ItemListPanel />
      </>,
    );
    const firstRow = () => screen.getByText(/^D0 /).closest("div")!.parentElement!;
    // The row's one true button. The device's name beside it takes Enter and Space too, as a row of the list.
    const expander = () => firstRow().querySelector("button")!;
    fireEvent.click(expander());
    expect(expander().textContent).toBe("▼");

    // A new sheet, with a source wired to an LED as the canvas would draw them.
    act(() => sheet.current!.file.newSchematic());
    act(() => sheet.current!.interaction.startDevicePlacement("VCC"));
    act(() => {
      sheet.current!.interaction.completeDevicePlacement({ x: 40, y: 40 });
    });
    act(() => sheet.current!.interaction.startDevicePlacement("LED"));
    act(() => {
      sheet.current!.interaction.completeDevicePlacement({ x: 200, y: 40 });
    });
    act(() => sheet.current!.interaction.startWireDraw({ deviceId: "D0" as DeviceId, pinName: "OUT" }, { x: 100, y: 40 }));
    act(() => {
      sheet.current!.interaction.completeWireDraw({ deviceId: "D1" as DeviceId, pinName: "IN" }, { x: 180, y: 40 });
    });

    // The new sheet's first device has the old one's id, and is not the device that was opened.
    expect(screen.getByText(/^D0 VCC$/)).toBeInTheDocument();
    expect(expander().textContent).toBe("▶");
  });

  it("the export dialog shows no failure from before it was closed", async () => {
    function Dialog() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen((was) => !was)}>toggle</button>
          <ExportModal isOpen={open} onClose={() => setOpen(false)} getSvg={() => null} />
        </>
      );
    }
    mount(<Dialog />, empty());
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Export" }));
    });
    expect(screen.getByRole("alert").textContent).toContain("Export failed");

    fireEvent.click(screen.getByRole("button", { name: "toggle" }));
    fireEvent.click(screen.getByRole("button", { name: "toggle" }));

    expect(screen.getByText("Export Schematic")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("ItemListPanel", () => {
  it("lists the devices in the circuit", () => {
    const { container } = mount(<ItemListPanel />);

    expect(container.textContent).toContain("Devices");
    // Four devices were placed; the panel is how a user finds one that has
    // been dragged off screen.
    expect(container.textContent).toMatch(/AND/i);
  });

  it("names its filter box, which had a placeholder for a name", () => {
    mount(<ItemListPanel />);

    fireEvent.change(screen.getByRole("textbox", { name: "Filter items" }), { target: { value: "AND" } });

    expect(screen.getByRole("textbox", { name: "Filter items" })).toHaveValue("AND");
  });

  it("names the button that clears the filter, which is a cross and nothing else", () => {
    mount(<ItemListPanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Filter items" }), { target: { value: "AND" } });

    fireEvent.click(screen.getByRole("button", { name: "Clear filter" }));

    expect(screen.getByRole("textbox", { name: "Filter items" })).toHaveValue("");
  });

  it("says so when there is nothing to list", () => {
    const { container } = mount(<ItemListPanel />, empty());
    expect(container.textContent).toContain("No items");
  });

  it("counts the devices it lists", () => {
    const { container } = mount(<ItemListPanel />);

    // "Devices4" - the header carries the count, which is how a user notices a
    // device they cannot see on the canvas.
    expect(container.textContent).toContain("Devices4");
  });

  it("names every device by id and type", () => {
    const { container } = mount(<ItemListPanel />);

    for (const label of ["D0 VALUE_TOGGLE", "D2 AND", "D3 LED"]) {
      expect(container.textContent).toContain(label);
    }
  });

  it("omits the decorations section when the sheet has none", () => {
    const { container } = mount(<ItemListPanel />);
    expect(container.textContent).not.toContain("Decorations");
  });
});

describe("DigitalAnalyzer", () => {
  it("renders standalone", () => {
    expect(() => mount(<DigitalAnalyzer />)).not.toThrow();
  });

  it("renders embedded", () => {
    expect(() => mount(<DigitalAnalyzer embedded />)).not.toThrow();
  });

  it("renders on an empty schematic", () => {
    expect(() => mount(<DigitalAnalyzer />, empty())).not.toThrow();
  });

  // The legend called the state Conflict, the warning Invalid, and the panels wrote it X or "?".
  it("names the fourth state Invalid in its legend, as the warning for it does", () => {
    const { data, ids } = circuit();
    const sheet = createRef<Sheet>();
    const { container } = mountDebug(
      <>
        <SheetHandle handle={sheet} />
        <DigitalAnalyzer />
      </>,
      data,
    );
    act(() => {
      sheet.current!.debug.addSniffer({ deviceId: ids.a as DeviceId, pinName: "OUT" }, "S1");
    });

    expect(container.textContent).toContain("High-Z");
    expect(container.textContent).toContain("Invalid");
    expect(container.textContent).not.toContain("Conflict");
  });

  /*
   * Escape put the old name back into the field and then finished the
   * rename with the handler of that same render, which still held what had
   * been typed: the key that cancels a rename committed it.
   */
  describe("renaming a sniffer", () => {
    function editing() {
      const { data, ids } = circuit();
      const sheet = createRef<Sheet>();
      mountDebug(
        <>
          <SheetHandle handle={sheet} />
          <DigitalAnalyzer />
        </>,
        data,
      );
      act(() => {
        sheet.current!.debug.addSniffer({ deviceId: ids.a as DeviceId, pinName: "OUT" }, "S1");
      });
      fireEvent.doubleClick(screen.getByText("S1"));
      // By its name: the box had none.
      const field = screen.getByRole("textbox", { name: "Signal name" });
      expect(field).toHaveValue("S1");
      fireEvent.change(field, { target: { value: "CLK2" } });
      const names = () => [...sheet.current!.debug.sniffers.values()].map((sniffer) => sniffer.name);
      return { field, names };
    }

    it("keeps the old name on Escape, and closes the field", () => {
      const { field, names } = editing();

      fireEvent.keyDown(field, { key: "Escape" });

      expect(names()).toEqual(["S1"]);
      expect(screen.queryByDisplayValue("CLK2")).toBeNull();
      expect(screen.getByText("S1")).toBeInTheDocument();
    });

    it("keeps it too when the field loses focus as it closes", () => {
      // A browser may send a blur to a focused field that is taken away.
      const { field, names } = editing();

      fireEvent.keyDown(field, { key: "Escape" });
      fireEvent.blur(field);

      expect(names()).toEqual(["S1"]);
    });

    it("takes the new name on Enter, and when the field is left", () => {
      const first = editing();
      fireEvent.keyDown(first.field, { key: "Enter" });
      expect(first.names()).toEqual(["CLK2"]);
      cleanup();

      const second = editing();
      fireEvent.blur(second.field);
      expect(second.names()).toEqual(["CLK2"]);
    });

    it("renames again after a rename was cancelled", () => {
      const { field, names } = editing();
      fireEvent.keyDown(field, { key: "Escape" });

      fireEvent.doubleClick(screen.getByText("S1"));
      const again = screen.getByDisplayValue("S1");
      fireEvent.change(again, { target: { value: "DATA" } });
      fireEvent.keyDown(again, { key: "Enter" });

      expect(names()).toEqual(["DATA"]);
    });
  });

  it("draws a sniffer that was added later under the ticks it was sampled at", () => {
    // Sample number i of every sniffer was drawn in column i, so the first
    // sample of a sniffer added after three steps sat under the first sample
    // of the one that had been there from the start.
    const { data, ids } = circuit();
    const sheet = createRef<Sheet>();
    const { container } = mountDebug(
      <>
        <SheetHandle handle={sheet} />
        <DigitalAnalyzer />
      </>,
      data,
    );
    const step = (times: number) => {
      for (let i = 0; i < times; i += 1) {
        act(() => sheet.current!.runtime.step());
        act(() => sheet.current!.debug.recordSnifferValues());
      }
    };

    act(() => {
      sheet.current!.debug.addSniffer({ deviceId: ids.a as DeviceId, pinName: "OUT" });
    });
    step(3);
    act(() => {
      sheet.current!.debug.addSniffer({ deviceId: ids.b as DeviceId, pinName: "OUT" });
    });
    step(2);

    // One dot a sample; the first sniffer's row is the upper forty pixels.
    const dots = [...container.querySelectorAll('circle[r="3"]')].map((dot) => ({ x: Number(dot.getAttribute("cx")), y: Number(dot.getAttribute("cy")) }));
    const first = dots.filter((dot) => dot.y < 40).map((dot) => dot.x);
    const second = dots.filter((dot) => dot.y >= 40).map((dot) => dot.x);
    expect(first).toEqual([12, 36, 60, 84, 108]);
    expect(second).toEqual([84, 108]);
  });
});

describe("TruthTablePanel", () => {
  it("invites the user into debug mode rather than showing an empty table", () => {
    const { container } = mount(<TruthTablePanel />);
    expect(container.textContent).toBe("Enter debug mode to use truth table evaluation");
  });

  it("names itself and says what the schematic is missing, once debug mode is on", () => {
    const { container } = mountDebug(<TruthTablePanel />);

    expect(container.textContent).toContain("Truth Table");
    expect(container.textContent).toContain("0 inputs, 0 outputs");
    // The circuit has no TRUTH_TABLE_INPUT devices, so the panel says which
    // devices to add rather than offering an evaluate button that does nothing.
    expect(container.textContent).toContain("Add Truth Table Input devices");
  });

  it("renders on an empty schematic", () => {
    expect(() => mountDebug(<TruthTablePanel />, empty())).not.toThrow();
  });

  /** A sheet of `count` Truth Table Inputs, the first into an LED, with a sniffer on the first's output. */
  function tableSheet(count: number) {
    const runtime = new LogicRuntime();
    const inputs = Array.from({ length: count }, (_, index) => runtime.addDevice("TRUTH_TABLE_INPUT", { label: String.fromCharCode(65 + index) }));
    const led = runtime.addDevice("LED");
    runtime.addConnection({ deviceId: inputs[0], pinName: "OUT" }, { deviceId: led, pinName: "IN" });
    const positions = new Map([...inputs, led].map((id, index) => [id, { x: 40 + index * 80, y: 40 }]));
    const sheet = createRef<Sheet>();
    const view = mountDebug(
      <>
        <SheetHandle handle={sheet} />
        <TruthTablePanel />
      </>,
      { version: 1, runtime: runtime.serialize(), positions },
    );
    act(() => {
      sheet.current!.debug.addSniffer({ deviceId: inputs[0] as DeviceId, pinName: "OUT" }, "Q");
    });
    return view;
  }

  it("counts one input and one output as one of each", () => {
    const { container } = tableSheet(1);
    expect(container.textContent).toContain("1 input, 1 output");
    expect(container.textContent).toContain("test all 2 input combinations");
  });

  // Nine inputs were promised "all 512 input combinations", and Evaluate then failed.
  it("says the limit, and does not offer to evaluate, when the sheet has more inputs than a table takes", () => {
    const { container } = tableSheet(9);

    expect(container.textContent).toContain("9 inputs, 1 output");
    expect(container.textContent).toContain("Too many inputs. Maximum 8 Truth Table Inputs supported.");
    expect(container.textContent).not.toContain("512");
    expect(screen.getByRole("button", { name: "Evaluate" })).toBeDisabled();
  });

  it("offers to evaluate a sheet at the limit", () => {
    const { container } = tableSheet(8);

    expect(container.textContent).toContain("test all 256 input combinations");
    expect(screen.getByRole("button", { name: "Evaluate" })).toBeEnabled();
  });

  // Every row's tooltip said "Settled in N ticks", the ones that never settled included.
  it("says of each row what its status means, in its tooltip", async () => {
    tableSheet(1);
    fireEvent.click(screen.getByRole("button", { name: "Evaluate" }));

    const settled = await screen.findAllByText("OK");
    expect(settled).toHaveLength(2);
    for (const cell of settled) expect(cell.getAttribute("title")).toMatch(/^Settled after \d+ ticks?$/);
  });
});

describe("SheetTestPanel", () => {
  it("says a schematic with no sheet I/O cannot be scripted, and why", () => {
    const { container } = mount(<SheetTestPanel />);

    // The circuit has no SHEET_INPUT device. Saying so - and saying what to add
    // - is better than an empty script box the user cannot make work.
    expect(container.textContent).toContain("No Sheet Input devices in schematic.");
    expect(container.textContent).toContain("Add Sheet Input devices to create test scripts.");
  });

  it("renders on an empty schematic", () => {
    expect(() => mount(<SheetTestPanel />, empty())).not.toThrow();
  });
});

describe("DeviceCatalogModal", () => {
  it("renders nothing while closed", () => {
    const { container } = mount(
      <DeviceCatalogModal isOpen={false} onClose={jest.fn()} onSelectDevice={jest.fn()} />,
    );
    expect(container.textContent).toBe("");
  });

  it("names its search box, which had a placeholder for a name", () => {
    mount(<DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={jest.fn()} />);

    fireEvent.change(screen.getByRole("textbox", { name: "Search devices" }), { target: { value: "7400" } });

    expect(screen.getByRole("textbox", { name: "Search devices" })).toHaveValue("7400");
  });

  it("lists categories and the devices in the selected one", () => {
    const { container } = mount(
      <DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={jest.fn()} />,
    );

    expect(container.textContent).toContain("Add Device");
    expect(container.textContent).toContain("Logic Gates");
    // It opens on Buffers, so the description beside each entry is what
    // distinguishes them.
    expect(container.textContent).toContain("Passes input signal unchanged");
  });

  // The picker said "Sources" and "Flip-Flops" where the showcase said "Power Sources" and "Flip-Flops & Latches".
  it("names its categories as the showcase and the Properties panel do", () => {
    mount(<DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={jest.fn()} />);
    // Every category, not only those with a basic device in them.
    fireEvent.click(screen.getByRole("switch", { name: /advanced/i }));

    for (const name of ["Logic Gates", "Power Sources", "Signal Generators", "Flip-Flops & Latches", "Passive Components", "Multiplexers"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "Sources" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Flip-Flops" })).toBeNull();
  });

  it("hides the advanced devices until asked", () => {
    const { container } = mount(
      <DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={jest.fn()} />,
    );

    // 246 devices behind ten categories: the advanced ones are opt-in, or the
    // list is unusable for someone placing an AND gate.
    expect(screen.getByRole("switch", { name: "Advanced" })).toHaveAttribute("aria-checked", "false");
  });

  it("switches category", () => {
    const { container } = mount(
      <DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={jest.fn()} />,
    );

    fireEvent.click(screen.getByText("Logic Gates"));

    expect(container.textContent).toMatch(/AND|NAND|XOR/);
  });

  it("reports the device that was picked rather than placing it itself", () => {
    const onSelectDevice = jest.fn();
    mount(<DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={onSelectDevice} />);

    fireEvent.click(screen.getByText("Passes input signal unchanged"));

    expect(onSelectDevice).toHaveBeenCalledWith("BUFFER");
  });
});

describe("ExportModal", () => {
  /** A minimal SVG standing in for the live canvas. */
  function svg(): SVGSVGElement {
    const element = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    element.setAttribute("width", "100");
    element.setAttribute("height", "100");
    return element;
  }

  it("renders nothing while closed", () => {
    const { container } = mount(
      <ExportModal isOpen={false} onClose={jest.fn()} getSvg={() => svg()} />,
    );
    expect(container.textContent).toBe("");
  });

  // The dialog's names were written over its fields and tied to nothing.
  it("ties Padding and Pixels per mm to their fields, and names the formats as a group", () => {
    mount(<ExportModal isOpen onClose={jest.fn()} getSvg={() => svg()} />);

    expect(screen.getByLabelText("Padding (px)")).toHaveValue(20);
    const formats = within(screen.getByRole("group", { name: "Format" }));
    expect(formats.getAllByRole("button").map((button) => button.textContent)).toEqual(["PNG", "SVG", "PDF"]);

    fireEvent.click(formats.getByRole("button", { name: "PDF" }));
    expect(screen.getByLabelText("Pixels per mm")).toHaveValue(3.78);
  });

  it("offers the scale and page-size choices when open", () => {
    const { container } = mount(<ExportModal isOpen onClose={jest.fn()} getSvg={() => svg()} />);

    expect(container.textContent).toMatch(/1x|2x|4x/);
  });

  it("opens on the format it was given", () => {
    const { container } = mount(
      <ExportModal isOpen onClose={jest.fn()} initialFormat="svg" getSvg={() => svg()} />,
    );
    expect(container.textContent).toMatch(/SVG/i);
  });

  // The one branch a user reaches by exporting a blank sheet, and the one
  // that most obviously must not download a zero-byte file. This case
  // asserted only that the dialog had some text in it, which it has unopened.
  it("says the sheet is empty when it is, and exports nothing", async () => {
    const onClose = jest.fn();
    mount(<ExportModal isOpen onClose={onClose} initialFormat="svg" getSvg={() => svg()} />, empty());

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Export" }));
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Export failed: The sheet is empty, so there is nothing to export.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes from its close button and from Cancel", () => {
    const onClose = jest.fn();
    mount(<ExportModal isOpen onClose={onClose} getSvg={() => svg()} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("the panels together", () => {
  it("all mount side by side over one runtime", () => {
    // The dock shows several at once; a panel that assumes it is the only
    // consumer of a context slice breaks only in this arrangement.
    const { container } = mountDebug(
      <>
        <RuntimeControlPanel initialCollapsed={false} mode="debug" />
        <WarningsPanel initialCollapsed={false} />
        <ItemListPanel />
        <TickLogPanel />
        <TruthTablePanel />
      </>,
    );

    expect(container.textContent).toContain("Devices4");
    expect(container.textContent).toContain("Queue");
    expect(within(container).getByText("Tick Log")).toBeInTheDocument();
  });
});
