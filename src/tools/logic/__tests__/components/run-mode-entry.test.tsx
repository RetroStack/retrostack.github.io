/** @jest-environment jsdom */

/**
 * A sheet that opens in a mode has entered it.
 *
 * The mode a sheet opens in only seeded the mode's name. What a switch to
 * that mode does, reset and start for Run, stop and the 1 Hz stepping clock
 * for Debug, happened only on a switch. So the device showcase, which opens
 * in Run mode, sat at tick 0 with dark LEDs under captions that describe a
 * running circuit; and Run mode offered only Reset, so nothing on the page
 * could start it. The toolbar called that state "Paused" and the panel beside
 * it called it "Stopped".
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { RuntimeControlPanel } from "@/tools/logic/components/RuntimeControlPanel";
import { SchematicToolbar } from "@/tools/logic/components/SchematicToolbar";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicMode } from "@/tools/logic/lib/SchematicContext";
import type { ComponentMode, SchematicData } from "@/tools/logic/lib/types";

function sheet(): SchematicData {
  const runtime = new LogicRuntime();
  const gate = runtime.addDevice("AND");
  return { version: 1, runtime: runtime.serialize(), positions: new Map([[gate, { x: 40, y: 40 }]]) };
}

/** The runtime panel, as the side panel shows it: in Run and Debug mode only. */
function Panel() {
  const { mode } = useSchematicMode();
  return mode === "edit" ? null : <RuntimeControlPanel mode={mode} />;
}

function open(initialMode: ComponentMode) {
  return render(
    <SchematicProvider schematicData={sheet()} options={{ initialMode }}>
      <SchematicToolbar />
      <Panel />
    </SchematicProvider>,
  );
}

/** The figure beside a label in the panel's Status rows. */
const figure = (label: string) => screen.getByText(label, { selector: "span" }).nextElementSibling?.textContent ?? "";
const tick = () => Number(figure("Tick"));
const pass = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("a sheet opened in Run mode", () => {
  it("is running: its ticks advance without a press of anything", () => {
    open("run");
    pass(100);

    expect(tick()).toBeGreaterThan(0);
    expect(figure("State")).toBe("Running");
  });

  it("can be paused and played again from its panel", () => {
    open("run");
    pass(100);

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    const held = tick();
    pass(200);
    expect(tick()).toBe(held);
    expect(figure("State")).toBe("Paused");

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    pass(100);
    expect(tick()).toBeGreaterThan(held);
    expect(figure("State")).toBe("Running");
  });

  it("is called the same thing by the toolbar and by the panel", () => {
    open("run");
    pass(50);
    // Once in the toolbar's status, once in the panel's State row.
    expect(screen.getAllByText("Running")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getAllByText("Paused")).toHaveLength(2);
    expect(screen.queryByText("Stopped")).toBeNull();
  });
});

describe("a sheet opened in Debug mode", () => {
  it("is paused, and plays at the debug clock of one tick a second", () => {
    open("debug");
    pass(100);
    expect(tick()).toBe(0);
    expect(figure("State")).toBe("Paused");

    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    pass(900);
    // The sheet's own 16 ms clock would have ticked fifty times by now.
    expect(tick()).toBe(0);
    pass(200);
    expect(tick()).toBe(1);
  });
});

describe("a sheet opened in Edit mode", () => {
  it("does not run, and starts when Run is chosen", () => {
    open("edit");
    pass(200);
    expect(screen.queryByText("Tick")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Run$/ }));
    pass(100);
    expect(tick()).toBeGreaterThan(0);
    expect(figure("State")).toBe("Running");
  });
});
