/** @jest-environment jsdom */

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

function mountWith(type: string) {
  const seed = new LogicRuntime();
  const deviceId = seed.addDevice(type);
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
