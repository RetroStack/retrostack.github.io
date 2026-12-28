/**
 * The bottom panel's Sheet Test tab.
 *
 * The tab is offered when the sheet has a Sheet Input. Whether it has one was
 * worked out once, from a runtime object that is changed in place and never
 * replaced: placing a Sheet Input on a sheet without one never brought the
 * tab, short of a reload. The script a user types there lived in the tab's
 * own body, so it was gone after a look at another tab or a collapse of the
 * panel; and Clear emptied it at one click.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect } from "react";
import { ToastProvider } from "@/core/components/toast/ToastProvider";
import { TabbedBottomPanel } from "@/tools/logic/components/TabbedBottomPanel";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicDebug, useSchematicInteraction, useSchematicRuntime } from "@/tools/logic/lib/SchematicContext";
import type { CompositePin, SchematicData } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
});

type Hands = { pick(type: string): void; drop(): void; sniff(pin: CompositePin): void; rename(label: string): void };

/** Hands the test what a user's clicks on the sheet would do. */
function Reach({ onReady }: { onReady: (hands: Hands) => void }) {
  const interaction = useSchematicInteraction();
  const debug = useSchematicDebug();
  const { runtime } = useSchematicRuntime();
  useEffect(() => {
    onReady({
      // As the catalogue and a click on the sheet do: pick the device, then place it.
      pick: (type) => interaction.startDevicePlacement(type),
      drop: () => interaction.completeDevicePlacement({ x: 100, y: 100 }),
      sniff: (pin) => debug.addSniffer(pin),
      rename: (label) => {
        const [first] = runtime.runtime.getSheetInputDevices();
        if (first) runtime.setConfig(first.deviceId, "label", label);
      },
    });
  });
  return null;
}

function mount(data: SchematicData) {
  let hands!: Hands;
  const view = render(
    <ToastProvider>
      <SchematicProvider schematicData={data} options={{ initialMode: "debug" }}>
        <Reach onReady={(ready) => (hands = ready)} />
        <TabbedBottomPanel />
      </SchematicProvider>
    </ToastProvider>,
  );
  return { ...view, hands: () => hands };
}

const empty = (): SchematicData => ({ version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() });

/** A Sheet Input into a Sheet Output: a sheet that can be scripted. */
function scriptable(): { data: SchematicData; out: CompositePin } {
  const runtime = new LogicRuntime();
  const a = runtime.addDevice("SHEET_INPUT", { label: "A" });
  const y = runtime.addDevice("SHEET_OUTPUT", { label: "Y" });
  runtime.addConnection({ deviceId: a, pinName: "OUT" }, { deviceId: y, pinName: "IN" });
  return { data: { version: 1, runtime: runtime.serialize(), positions: new Map([[a, { x: 40, y: 40 }], [y, { x: 240, y: 40 }]]) }, out: { deviceId: a, pinName: "OUT" } };
}

const tab = (name: string) => screen.queryByRole("tab", { name });

describe("the Sheet Test tab", () => {
  it("appears when a Sheet Input is placed on a sheet that had none", () => {
    const { hands } = mount(empty());
    expect(tab("Sheet Test")).toBeNull();

    act(() => hands().pick("SHEET_INPUT"));
    act(() => hands().drop());

    expect(tab("Sheet Test")).not.toBeNull();
  });

  it("is a tab that says it is the one open, with its panel named by it", () => {
    // The strip was plain buttons: nothing said which was chosen but its colour.
    mount(scriptable().data);

    expect(screen.getByRole("tablist", { name: "Bottom panel" })).toBeTruthy();
    expect(tab("Sheet Test")?.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel", { name: "Sheet Test" })).toBeTruthy();
  });

  it("heads its script with the input's label as it is now", () => {
    const { hands } = mount(scriptable().data);
    expect(screen.getByRole("columnheader", { name: "A" })).toBeTruthy();

    act(() => hands().rename("CLK"));

    expect(screen.getByRole("columnheader", { name: "CLK" })).toBeTruthy();
  });
});

describe("a test script", () => {
  function withTwoRows() {
    const { data, out } = scriptable();
    const mounted = mount(data);
    // A sniffer brings the other two tabs, so there is somewhere to switch to.
    act(() => mounted.hands().sniff(out));
    fireEvent.click(tab("Sheet Test")!);
    fireEvent.click(screen.getByRole("button", { name: "+ Add Row" }));
    fireEvent.click(screen.getByRole("button", { name: "+ Add Row" }));
    return mounted;
  }
  const rows = () => screen.queryAllByRole("spinbutton").length;

  // A row's cells were the letters H and L, and its last button a cross: nothing said whose they were.
  it("names a row's input cells for the input and the row, says the level, and names the row's remove button", () => {
    withTwoRows();

    const cell = screen.getByRole("button", { name: "A, row 1" });
    expect(cell).toHaveTextContent("L");
    expect(cell).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(cell);
    expect(screen.getByRole("button", { name: "A, row 1" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "A, row 2" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "Remove row 2" }));
    expect(rows()).toBe(1);
  });

  it("is still there after a look at another tab", () => {
    withTwoRows();
    expect(rows()).toBe(2);

    fireEvent.click(tab("Truth Table")!);
    fireEvent.click(tab("Sheet Test")!);

    expect(rows()).toBe(2);
  });

  it("is still there after the panel is collapsed and opened again", () => {
    withTwoRows();

    fireEvent.click(screen.getByTitle("Collapse"));
    fireEvent.click(screen.getByTitle("Expand"));

    expect(rows()).toBe(2);
  });

  it("is cleared only after the user has said so, and the user is told", () => {
    withTwoRows();

    fireEvent.click(screen.getByRole("button", { name: "Clear Script" }));
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText("Clear Test Script?")).toBeTruthy();
    expect(rows()).toBe(2);

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(rows()).toBe(2);
    expect(screen.queryByText("Test script cleared.")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Clear Script" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Clear Script" }));
    expect(rows()).toBe(0);
    expect(screen.getByText("Test script cleared.")).toBeTruthy();
  });

  it("is cleared without a question when it is empty already", () => {
    const { data } = scriptable();
    mount(data);

    fireEvent.click(screen.getByRole("button", { name: "Clear Script" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
