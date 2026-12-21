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
import { SchematicProvider, useSchematicRuntime, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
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
