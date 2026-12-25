/*
 * Words the simulator's panels share. The two Properties panels summed up a
 * mixed selection differently ("Mixed (2)" and "Mixed (2 types)", and both
 * counted categories as "types"); the picker's hint named a switch by a
 * label that phones do not show, and called a search over the basic devices
 * only a search with no match; and Open had a key that nothing mentioned.
 */
import { NEW_OVER_UNSAVED_SCHEMATIC, OPEN_OVER_UNSAVED_SCHEMATIC } from "@/tools/logic/lib/unsaved-work";
import { fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { DeviceCatalogModal } from "@/tools/logic/components/DeviceCatalogModal";
import { MultiDeviceProperties } from "@/tools/logic/components/property-panel/MultiDeviceProperties";
import { PIN_OPTION_LABELS } from "@/tools/logic/components/property-panel/pinOptionLabels";
import { TabbedSidePanel } from "@/tools/logic/components/TabbedSidePanel";
import { TopToolbar } from "@/tools/logic/components/TopToolbar";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicMode, useSchematicRuntime, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import type { DeviceId, SchematicData } from "@/tools/logic/lib/types";
import { oneOrMixed } from "@/tools/logic/lib/utils";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
});

/** A sheet of the device types given, one of each. */
function sheetOf(...types: string[]) {
  const runtime = new LogicRuntime();
  const ids = types.map((type) => runtime.addDevice(type));
  const data: SchematicData = { version: 1, runtime: runtime.serialize(), positions: new Map(ids.map((id, index) => [id, { x: 40 + index * 120, y: 60 }])) };
  return { data, ids };
}

describe("oneOrMixed", () => {
  it("is the one value where all agree", () => {
    expect(oneOrMixed(["AND"], "type")).toBe("AND");
  });

  it("counts what differs, by its own name", () => {
    expect(oneOrMixed(["AND", "OR", "LED"], "type")).toBe("Mixed (3 types)");
    expect(oneOrMixed(["Logic Gates", "Indicators"], "category", "categories")).toBe("Mixed (2 categories)");
  });
});

describe("a selection of devices of two types and two categories", () => {
  function Select({ deviceIds }: { deviceIds: DeviceId[] }) {
    const { setSelection } = useSchematicSelection();
    useEffect(() => setSelection({ type: "multi", deviceIds, wireIds: [] }), [deviceIds, setSelection]);
    return null;
  }
  function Module({ deviceIds }: { deviceIds: DeviceId[] }) {
    const { mode } = useSchematicMode();
    const { runtime } = useSchematicRuntime();
    return <MultiDeviceProperties deviceIds={deviceIds} mode={mode} runtime={runtime} />;
  }

  it("is summed up the same in the side panel", () => {
    const { data, ids } = sheetOf("AND", "LED");
    const { container } = render(
      <SchematicProvider schematicData={data}>
        <Select deviceIds={ids} />
        <TabbedSidePanel />
      </SchematicProvider>,
    );

    expect(container.textContent).toContain("Mixed (2 types)");
    expect(container.textContent).toContain("Mixed (2 categories)");
  });

  it("and in the Properties module", () => {
    const { data, ids } = sheetOf("AND", "LED");
    const { container } = render(
      <SchematicProvider schematicData={data}>
        <Module deviceIds={ids} />
      </SchematicProvider>,
    );

    expect(container.textContent).toContain("Mixed (2 types)");
    expect(container.textContent).toContain("Mixed (2 categories)");
    expect(container.textContent).toContain("2 devices");
  });
});

describe("a pin option's name", () => {
  it("is one table's, for every panel that shows it", () => {
    expect(PIN_OPTION_LABELS).toEqual({ inverted: "Inverted", openCollector: "Open-Collector", terminated: "Terminated" });
  });
});

describe("the device picker's Advanced switch", () => {
  const open = () => render(<SchematicProvider schematicData={sheetOf().data}><DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={jest.fn()} /></SchematicProvider>);
  const advanced = () => screen.getByRole("switch", { name: "Advanced" });
  const search = (text: string) => fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });

  it("has the one name its hints use", () => {
    open();
    expect(advanced().parentElement).toHaveTextContent(/^Advanced$/);
  });

  // The search covers the basic devices only until Advanced is on: "No devices match" was not so.
  it("is what a search with no basic match points to", () => {
    const { container } = open();
    search("74LS00");

    expect(container.textContent).toContain("No basic devices match; turn on Advanced to search all devices.");
  });

  it("is not pointed to once it is on, where nothing matches at all", () => {
    const { container } = open();
    fireEvent.click(advanced());
    search("no-such-device-anywhere");

    expect(container.textContent).toContain("No devices match your search.");
    expect(container.textContent).not.toContain("turn on Advanced");
  });
});

/*
 * "Save" here writes a file to the user's downloads. In the editors beside it
 * Save keeps the document in the browser, so the same word meant two things.
 */
describe("Download in the toolbar", () => {
  it("is called what it does, for the circuit and for a snapshot", () => {
    const circuit = jest.fn();
    const snapshot = jest.fn();
    render(
      <SchematicProvider schematicData={sheetOf("AND").data}>
        <TopToolbar onSaveSchematic={circuit} onSaveSnapshot={snapshot} />
      </SchematicProvider>,
    );
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    fireEvent.click(screen.getByText("Download Circuit (Ctrl+S)"));
    expect(circuit).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    fireEvent.click(screen.getByText("Download Snapshot with State (Ctrl+Shift+S)"));
    expect(snapshot).toHaveBeenCalledTimes(1);
  });

  it("is what the questions about unsaved changes tell the user to do first", () => {
    for (const question of [NEW_OVER_UNSAVED_SCHEMATIC, OPEN_OVER_UNSAVED_SCHEMATIC]) {
      expect(question.message).toMatch(/Download it first to keep them\.$/);
      expect(question.message).not.toMatch(/Save first/);
    }
  });
});

describe("Open in the toolbar", () => {
  it("keeps its name and says its key in its tooltip", () => {
    render(
      <SchematicProvider schematicData={sheetOf("AND").data}>
        <TopToolbar onLoadSchematic={jest.fn()} />
      </SchematicProvider>,
    );
    const button = screen.getByRole("button", { name: "Open Schematic" });

    fireEvent.mouseEnter(button);

    expect(screen.getByText("Open Schematic (Ctrl+O)")).toBeInTheDocument();
  });
});
