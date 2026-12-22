/** @jest-environment jsdom */

/**
 * Pin options for several devices at once.
 *
 * Devices of one type need not have the same pins: an AND with four inputs
 * and an AND with two are both an AND. The rows listed the pins of whichever
 * device was selected first and wrote each toggle to every device. With the
 * wide gate first, inverting IN3 stored the option on the narrow gate too,
 * which has no IN3, where it waited for the gate to be widened. With the
 * narrow gate first, nothing was wrong. The pins offered are now the ones
 * every selected device has.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect } from "react";
import { TabbedSidePanel } from "@/tools/logic/components/TabbedSidePanel";
import { pinsOnEveryDevice } from "@/tools/logic/lib/common-pins";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicRuntime, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import type { DeviceId, PinConfigInfo, SchematicData } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
});

function Select({ deviceIds, onRuntime }: { deviceIds: DeviceId[]; onRuntime: (runtime: LogicRuntime) => void }) {
  const { setSelection } = useSchematicSelection();
  const { runtime } = useSchematicRuntime();
  useEffect(() => {
    setSelection({ type: "multi", deviceIds, wireIds: [] });
    onRuntime(runtime.runtime);
  }, [deviceIds, onRuntime, runtime, setSelection]);
  return null;
}

/** A sheet with an AND of four inputs and an AND of two, both selected, in the order asked for. */
function mount(order: "wide first" | "narrow first") {
  const seed = new LogicRuntime();
  const wide = seed.addDevice("AND", { inputCount: 4 });
  const narrow = seed.addDevice("AND", { inputCount: 2 });
  const data: SchematicData = { version: 1, runtime: seed.serialize(), positions: new Map([[wide, { x: 40, y: 40 }], [narrow, { x: 40, y: 200 }]]) };
  const deviceIds = order === "wide first" ? [wide, narrow] : [narrow, wide];
  let live!: LogicRuntime;
  render(
    <SchematicProvider schematicData={data}>
      <Select deviceIds={deviceIds} onRuntime={(runtime) => (live = runtime)} />
      <TabbedSidePanel />
    </SchematicProvider>,
  );
  const inverted = (deviceId: DeviceId, pinName: string) => live.getPinConfig(deviceId, pinName)?.inverted ?? false;
  /** The row of a pin: its name, and the switch beside it. */
  const row = (pinName: string) => screen.queryByText(pinName, { selector: "span" })?.parentElement?.parentElement ?? null;
  return { wide, narrow, inverted, row };
}

describe.each(["wide first", "narrow first"] as const)("pin options for two ANDs of different widths, the %s", (order) => {
  it("offers the pins both gates have, and no others", () => {
    const { row } = mount(order);

    expect(row("IN0")).not.toBeNull();
    expect(row("IN1")).not.toBeNull();
    expect(row("Y")).not.toBeNull();
    expect(row("IN2")).toBeNull();
    expect(row("IN3")).toBeNull();
  });

  it("sets an option on both gates", () => {
    const { wide, narrow, inverted, row } = mount(order);

    act(() => fireEvent.click(within(row("IN1")!).getByRole("button")));

    expect(inverted(wide, "IN1")).toBe(true);
    expect(inverted(narrow, "IN1")).toBe(true);
    // And on no pin that only one of them has.
    expect(inverted(wide, "IN3")).toBe(false);
    expect(inverted(narrow, "IN3")).toBe(false);
  });
});

describe("the pins every device has", () => {
  const pin = (pinName: string, direction: PinConfigInfo["direction"], inverted = false): PinConfigInfo => ({ pinName, direction, options: { inverted }, availableOptions: ["inverted"] });

  it("are matched by name and by direction, in the first device's order", () => {
    const first = [pin("B", "input"), pin("A", "input"), pin("IO", "bidirectional"), pin("Y", "output")];
    const second = [pin("A", "input", true), pin("B", "input"), pin("IO", "input"), pin("Y", "output"), pin("Z", "output")];

    const common = pinsOnEveryDevice([first, second]);

    expect(common.map((pins) => pins[0]!.pinName)).toEqual(["B", "A", "Y"]);
    // Each pin comes with itself on every device, in the devices' order.
    expect(common[1]!.map((each) => each.options.inverted)).toEqual([false, true]);
  });

  it("are all of one device's pins, and none where a device is gone", () => {
    const pins = [pin("A", "input"), pin("Y", "output")];

    expect(pinsOnEveryDevice([pins]).map((each) => each[0]!.pinName)).toEqual(["A", "Y"]);
    expect(pinsOnEveryDevice([pins, undefined])).toEqual([]);
    expect(pinsOnEveryDevice([])).toEqual([]);
  });
});
