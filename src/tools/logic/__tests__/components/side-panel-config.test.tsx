/**
 * The side panel's Properties tab and a config value that is a list.
 *
 * A bus maker's pins are named by `signalNames`, a list of strings. The tab
 * gave it the row made for a single text value, which shows the list joined
 * with commas and, when its field loses focus, commits what it shows: the
 * list became one string. Nothing needed to be typed. The device then took
 * each character for a pin name.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { TabbedSidePanel } from "@/tools/logic/components/TabbedSidePanel";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicFile, useSchematicRuntime, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import type { DeviceId, SchematicData } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
});

/** Selects `deviceId`, and hands the live runtime out. */
function Select({ deviceId, onRuntime }: { deviceId: DeviceId; onRuntime: (runtime: LogicRuntime) => void }) {
  const { setSelection } = useSchematicSelection();
  const { runtime } = useSchematicRuntime();
  useEffect(() => {
    setSelection({ type: "device", deviceId });
    onRuntime(runtime.runtime);
  }, [deviceId, onRuntime, runtime, setSelection]);
  return null;
}

function mountWith(type: string, config: Record<string, unknown> = {}) {
  const seed = new LogicRuntime();
  const deviceId = seed.addDevice(type);
  for (const [key, value] of Object.entries(config)) seed.setConfig(deviceId, key, value);
  const data: SchematicData = { version: 1, runtime: seed.serialize(), positions: new Map([[deviceId, { x: 40, y: 40 }]]) };
  let live!: LogicRuntime;
  render(
    <SchematicProvider schematicData={data}>
      <Select deviceId={deviceId} onRuntime={(runtime) => (live = runtime)} />
      <TabbedSidePanel />
    </SchematicProvider>,
  );
  return { deviceId, config: (key: string) => live.getConfig(deviceId, key), pins: () => Object.keys(live.getDeviceLayout(deviceId)!.pins) };
}

describe.each(["BUS_MAKER", "BUS_SPLITTER", "REFERENCE_POINT"])("the Properties tab with a %s selected", (type) => {
  it("leaves the signal names a list when one of their fields is only focused and left", () => {
    const { config, pins } = mountWith(type);
    const before = config("signalNames") as string[];
    const pinsBefore = pins();
    expect(Array.isArray(before)).toBe(true);

    const fields = screen.getAllByRole("textbox");
    for (const field of fields) {
      act(() => field.focus());
      fireEvent.blur(field);
    }

    expect(config("signalNames")).toEqual(before);
    expect(pins()).toEqual(pinsBefore);
  });

  it("gives each name a field of its own, and renames that one", () => {
    const { config } = mountWith(type);
    const before = config("signalNames") as string[];

    const field = screen.getByDisplayValue(before[0]!);
    fireEvent.change(field, { target: { value: "CLK" } });
    fireEvent.blur(field);

    expect(config("signalNames")).toEqual(["CLK", ...before.slice(1)]);
  });
});

/*
 * A field committed what it showed whenever it lost focus, typed in or not.
 * Every commit moves the config version, and the sheet is unsaved when that
 * differs from the saved one: tabbing through a device's fields marked the
 * sheet unsaved and turned the leave prompt on.
 */
describe("the side panel's tabs", () => {
  it("are tabs, one chosen, one stop for the Tab key, and move with the arrow keys", () => {
    // They were plain buttons: a tab stop each, and only colour said which was open.
    mountWith("BUS_MAKER");
    const properties = screen.getByRole("tab", { name: "Properties" });
    const items = screen.getByRole("tab", { name: "Items" });
    expect(screen.getByRole("tablist", { name: "Side panel" })).toBeTruthy();
    expect(properties.getAttribute("aria-selected")).toBe("true");
    expect([properties.tabIndex, items.tabIndex]).toEqual([0, -1]);
    expect(screen.getByRole("tabpanel", { name: "Properties" })).toBeTruthy();

    properties.focus();
    fireEvent.keyDown(properties, { key: "ArrowRight" });

    expect(document.activeElement).toBe(items);
    expect(items.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel", { name: "Items" })).toBeTruthy();
  });
});

describe("a field that is only focused and left", () => {
  /** Hands out whether the sheet is unsaved, and the config version. */
  function Probe({ onState }: { onState: (state: { isDirty: boolean; configVersion: number }) => void }) {
    const { isDirty } = useSchematicFile();
    const { configVersion } = useSchematicRuntime();
    useEffect(() => {
      onState({ isDirty, configVersion });
    }, [isDirty, configVersion, onState]);
    return null;
  }

  function mountProbed(type: string) {
    const seed = new LogicRuntime();
    const deviceId = seed.addDevice(type);
    const data: SchematicData = { version: 1, runtime: seed.serialize(), positions: new Map([[deviceId, { x: 40, y: 40 }]]) };
    let live!: LogicRuntime;
    let state!: { isDirty: boolean; configVersion: number };
    render(
      <SchematicProvider schematicData={data}>
        <Select deviceId={deviceId} onRuntime={(runtime) => (live = runtime)} />
        <Probe onState={(next) => (state = next)} />
        <TabbedSidePanel />
      </SchematicProvider>,
    );
    return { state: () => state, config: () => Object.fromEntries(live.getDevice(deviceId)!.context.config) };
  }

  const fields = () => [...screen.queryAllByRole("textbox"), ...screen.queryAllByRole("spinbutton"), ...screen.queryAllByRole("slider")];

  // Between them: the ref, whole numbers, a percentage, text, a text that is a net's name, and lists of names.
  it.each(["AND", "BUS_MAKER", "FREE_CLOCK", "REFERENCE_POINT", "RAM", "EDGE_DETECTOR", "ROM"])("leaves a %s as it was, and the sheet saved", (type) => {
    const { state, config } = mountProbed(type);
    const before = { ...state() };
    const configBefore = config();
    expect(before.isDirty).toBe(false);
    expect(fields().length).toBeGreaterThan(1);

    for (const field of fields()) {
      act(() => field.focus());
      fireEvent.blur(field);
    }

    expect(config()).toEqual(configBefore);
    expect(state()).toEqual(before);
  });

  it("still commits what was typed, and marks the sheet unsaved", () => {
    const { state, config } = mountProbed("AND");
    const [ref] = screen.getAllByRole("textbox");

    fireEvent.change(ref, { target: { value: "u7" } });
    fireEvent.blur(ref);

    expect(config().ref).toBe("U7");
    expect(state().isDirty).toBe(true);
  });

  it("takes a field cleared of its text as the value removed, once", () => {
    const { state, config } = mountProbed("AND");
    const [ref] = screen.getAllByRole("textbox");
    fireEvent.change(ref, { target: { value: "U7" } });
    fireEvent.blur(ref);
    const withRef = state().configVersion;

    fireEvent.change(ref, { target: { value: "" } });
    fireEvent.blur(ref);
    expect(config().ref).toBeUndefined();
    const cleared = state().configVersion;
    expect(cleared).toBeGreaterThan(withRef);

    act(() => ref.focus());
    fireEvent.blur(ref);
    expect(state().configVersion).toBe(cleared);
  });
});

/*
 * Every text field was styled upper case, and stored what was typed. Two
 * Reference Points that both read CLK in the panel could be on different
 * nets, "clk" and "CLK": names match by case. Only the ref is upper case, and
 * that one is: its value is upper-cased when it is committed.
 */
describe("what a text field shows", () => {
  it("is the text as it is stored", () => {
    const { config } = mountWith("REFERENCE_POINT");
    const name = screen.getByDisplayValue(config("name") as string);

    fireEvent.change(name, { target: { value: "clk" } });
    fireEvent.blur(name);

    expect(config("name")).toBe("clk");
    expect(screen.getByDisplayValue("clk")).not.toHaveStyle({ textTransform: "uppercase" });
  });

  it("is upper case for a ref because the ref is", () => {
    const { config } = mountWith("AND");
    const [ref] = screen.getAllByRole("textbox");

    fireEvent.change(ref, { target: { value: "u7" } });
    fireEvent.blur(ref);

    expect(config("ref")).toBe("U7");
    expect(ref).toHaveValue("U7");
    expect(ref).not.toHaveStyle({ textTransform: "uppercase" });
  });
});

/*
 * The names are the device's pins. The field checked how a name is spelled
 * and nothing else: renaming D1 to D0 made one pin of two, and a line named
 * BUS took the place of the device's own bus pin.
 */
describe("a signal name that is taken", () => {
  /** Whether a field is drawn as one that will not be taken: in the error colour. */
  const marked = (field: HTMLElement) => field.style.color === "var(--status-error)";

  it.each(["BUS_MAKER", "BUS_SPLITTER", "REFERENCE_POINT"])("is not given to a second line of a %s", (type) => {
    const { config, pins } = mountWith(type, { busWidth: 4, signalNames: ["D0", "D1", "D2", "D3"] });
    const before = config("signalNames") as string[];
    const pinsBefore = pins();
    const field = screen.getByDisplayValue(before[1]!);

    fireEvent.change(field, { target: { value: before[0] } });
    expect(marked(field)).toBe(true);
    fireEvent.blur(field);

    expect(config("signalNames")).toEqual(before);
    expect(pins()).toEqual(pinsBefore);
    expect(field).toHaveValue(before[1]);
    expect(marked(field)).toBe(false);
  });

  it.each(["BUS_MAKER", "BUS_SPLITTER"])("is not the bus pin's own name, on a %s", (type) => {
    const { config, pins } = mountWith(type);
    const before = config("signalNames") as string[];
    const field = screen.getByDisplayValue(before[0]!);

    fireEvent.change(field, { target: { value: "BUS" } });
    expect(marked(field)).toBe(true);
    fireEvent.blur(field);

    expect(config("signalNames")).toEqual(before);
    expect(pins()).toContain("BUS");
    expect(pins()).toHaveLength(before.length + 1);
  });

  it("may be BUS on a Reference Point, which has no pin of that name", () => {
    const { config } = mountWith("REFERENCE_POINT");
    const before = config("signalNames") as string[];
    const field = screen.getByDisplayValue(before[0]!);

    fireEvent.change(field, { target: { value: "BUS" } });
    fireEvent.blur(field);

    expect(config("signalNames")).toEqual(["BUS", ...before.slice(1)]);
  });

  it("is free again once the line that had it is renamed", () => {
    const { config } = mountWith("BUS_MAKER");
    const before = config("signalNames") as string[];

    const first = screen.getByDisplayValue(before[0]!);
    fireEvent.change(first, { target: { value: "CLK" } });
    fireEvent.blur(first);
    const second = screen.getByDisplayValue(before[1]!);
    fireEvent.change(second, { target: { value: before[0] } });
    fireEvent.blur(second);

    expect(config("signalNames")).toEqual(["CLK", before[0], ...before.slice(2)]);
  });
});
