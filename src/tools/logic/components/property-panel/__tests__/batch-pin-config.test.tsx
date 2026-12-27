/**
 * Configuring the pins of several devices at once.
 *
 * A documented capability with no test. The interesting part is the tri-state:
 * when the selected devices disagree about a pin option the toggle shows
 * "mixed", and clicking it has to set them **all** rather than toggling each
 * one from wherever it happened to be — which would leave the selection just as
 * inconsistent as it started.
 *
 * The panel is driven against a real `LogicRuntime` rather than a mock: pin
 * options are stored on the device context, and a mock would only assert the
 * shape of the calls rather than what happens to the circuit.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { createRuntimeStatusStore } from "@/tools/logic/lib/runtime-status-store";
import { MultiDeviceProperties } from "@/tools/logic/components/property-panel/MultiDeviceProperties";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import type { DeviceId } from "@/tools/logic/lib/types";

/**
 * The slice of the runtime hook this panel reads, doing what the hook does:
 * an option is set on the runtime, the device is run again under it, and the
 * change is said on the status store, which is what redraws the panel.
 */
function hookFor(runtime: LogicRuntime): UseLogicRuntimeReturn {
  const status = createRuntimeStatusStore({
    tickCount: 0,
    queueSize: 0,
    isRunning: false,
    isStepMode: false,
    tickInterval: 0,
    actualHz: 0,
    configVersion: 0,
    diagnosticsVersion: 0,
    stoppedAt: [],
  });
  return {
    runtime,
    status,
    getConfig: (deviceId: DeviceId, key: string) => runtime.getDevice(deviceId)?.context.config.get(key),
    setPinConfigOption: (deviceId: DeviceId, pinName: string, option: "inverted" | "openCollector" | "terminated", value: boolean) => {
      runtime.setPinConfigOption(deviceId, pinName, option, value);
      runtime.refreshDevice(deviceId);
      status.set({ configVersion: status.getSnapshot().configVersion + 1 });
    },
  } as unknown as UseLogicRuntimeReturn;
}

/** A runtime holding `count` devices of one type. */
function withDevices(type: string, count: number): { runtime: LogicRuntime; ids: DeviceId[] } {
  const runtime = new LogicRuntime();
  const ids = Array.from({ length: count }, () => runtime.addDevice(type));
  return { runtime, ids };
}

/** Every pin option's switch in the panel, in document order. */
function toggles(): HTMLElement[] {
  return screen.getAllByRole("switch");
}

/** Whether `deviceId`'s `pinName` has `option` set. */
function optionOf(runtime: LogicRuntime, deviceId: DeviceId, pinName: string, option: string): unknown {
  return runtime.getDevicePinConfigs(deviceId)?.find((c) => c.pinName === pinName)?.options[
    option as never
  ];
}

describe("with nothing selected", () => {
  it("says so rather than rendering an empty panel", () => {
    const runtime = new LogicRuntime();
    render(<MultiDeviceProperties deviceIds={["nope" as DeviceId]} mode="edit" runtime={hookFor(runtime)} />);

    expect(screen.getByText("No devices found")).toBeInTheDocument();
  });
});

describe("with several devices of the same type", () => {
  it("names the type and how many are selected", () => {
    const { runtime, ids } = withDevices("AND", 3);

    const { container } = render(
      <MultiDeviceProperties deviceIds={ids} mode="edit" runtime={hookFor(runtime)} />,
    );

    expect(container.textContent).toMatch(/3/);
    expect(container.textContent).toMatch(/AND/i);
  });

  it("offers a toggle per pin option", () => {
    const { runtime, ids } = withDevices("AND", 2);

    render(<MultiDeviceProperties deviceIds={ids} mode="edit" runtime={hookFor(runtime)} />);

    expect(toggles().length).toBeGreaterThan(0);
  });

  it("sets the option on every selected device at once", () => {
    const { runtime, ids } = withDevices("AND", 3);
    render(<MultiDeviceProperties deviceIds={ids} mode="edit" runtime={hookFor(runtime)} />);

    const first = toggles()[0];
    // The first switch is the first input's first option. (This used to press the first
    // button on the panel, which is a section's heading: the devices agreed afterwards
    // because nothing had been set.)
    expect(first).toHaveAccessibleName("IN0 Inverted");
    fireEvent.click(first);

    expect(ids.map((id) => optionOf(runtime, id, "IN0", "inverted"))).toEqual([true, true, true]);
  });
});

describe("the tri-state, when the devices disagree", () => {
  /** Two AND gates, one with an inverted first input and one without. */
  function mixedSelection() {
    const runtime = new LogicRuntime();
    const inverted = runtime.addDevice("AND");
    const plain = runtime.addDevice("AND");
    // The gate's inputs are IN0/IN1, not A/B - a wrong pin name here is a
    // silent no-op, because `setPinConfigOption` writes into a map keyed by it.
    runtime.setPinConfigOption(inverted, "IN0", "inverted", true);
    return { runtime, ids: [inverted, plain], inverted, plain };
  }

  it("shows the disagreement as mixed rather than picking one", () => {
    const { runtime, ids } = mixedSelection();

    render(<MultiDeviceProperties deviceIds={ids} mode="edit" runtime={hookFor(runtime)} />);

    // The mixed toggle is the one carrying the explanatory title; a two-state
    // toggle would have had to show either checked or unchecked and lie about
    // one of the two devices.
    expect(screen.getByTitle("Mixed values - click to set all")).toBeInTheDocument();
  });

  it("resolves the mix by setting every device, not by toggling each", () => {
    const { runtime, ids, inverted, plain } = mixedSelection();
    render(<MultiDeviceProperties deviceIds={ids} mode="edit" runtime={hookFor(runtime)} />);

    fireEvent.click(screen.getByTitle("Mixed values - click to set all"));

    // Toggling each from where it was would have swapped them and left the
    // selection exactly as inconsistent. Both must now read the same.
    expect(optionOf(runtime, inverted, "IN0", "inverted")).toBe(optionOf(runtime, plain, "IN0", "inverted"));
  });

  it("leaves the pins the devices already agreed about alone", () => {
    const { runtime, ids, inverted } = mixedSelection();
    const before = optionOf(runtime, inverted, "IN1", "inverted");
    render(<MultiDeviceProperties deviceIds={ids} mode="edit" runtime={hookFor(runtime)} />);

    fireEvent.click(screen.getByTitle("Mixed values - click to set all"));

    expect(optionOf(runtime, inverted, "IN1", "inverted")).toBe(before);
  });

  it("stops showing mixed once the devices agree", () => {
    const { runtime, ids } = mixedSelection();
    const { rerender } = render(
      <MultiDeviceProperties deviceIds={ids} mode="edit" runtime={hookFor(runtime)} />,
    );

    fireEvent.click(screen.getByTitle("Mixed values - click to set all"));
    rerender(<MultiDeviceProperties deviceIds={ids} mode="edit" runtime={hookFor(runtime)} />);

    expect(screen.queryByTitle("Mixed values - click to set all")).not.toBeInTheDocument();
  });
});

describe("with devices of different types", () => {
  it("says the types are mixed rather than showing one device's pins", () => {
    const runtime = new LogicRuntime();
    const and = runtime.addDevice("AND");
    const inverter = runtime.addDevice("INVERTER");

    const { container } = render(
      <MultiDeviceProperties deviceIds={[and, inverter]} mode="edit" runtime={hookFor(runtime)} />,
    );

    // Pin sets differ between types, so batch configuration cannot apply - and
    // showing the first device's pins would silently configure only some of
    // the selection.
    expect(container.textContent).toMatch(/mixed|different|multiple/i);
  });
});
