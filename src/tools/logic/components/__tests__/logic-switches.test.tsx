/**
 * The simulator's on/off switches, as a screen reader and a keyboard meet them.
 *
 * Every one was a plain button, or a div, drawn to look like a switch: nothing
 * said it was one, whether it was on, or which pin and option it belonged to.
 * A row of sixteen read as "button, button, button". The catalogue's "Show
 * advanced" was a div that took a click and could not be reached by Tab at
 * all.
 */
import { useEffect } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import { DeviceCatalogModal } from "@/tools/logic/components/DeviceCatalogModal";
import { TabbedSidePanel } from "@/tools/logic/components/TabbedSidePanel";
import { TriStateToggle } from "@/tools/logic/components/property-panel/TriStateToggle";
import { ToggleSwitch } from "@/tools/logic/components/property-panel/ToggleSwitch";
import type { SchematicData, SelectionTarget } from "@/tools/logic/lib/types";

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
});

/** Two AND gates, the second with its first input inverted. */
function sheet() {
  const runtime = new LogicRuntime();
  const plain = runtime.addDevice("AND");
  const inverted = runtime.addDevice("AND");
  runtime.setPinConfigOption(inverted, "IN0", "inverted", true);
  const positions = new Map([plain, inverted].map((id, i) => [id, { x: 40 + i * 120, y: 60 }]));
  const data: SchematicData = { version: 1, runtime: runtime.serialize(), positions };
  return { data, plain, inverted };
}

/** Selects what it is given, once, as a click on the sheet would. */
function Selected({ what }: { what: SelectionTarget }) {
  const { setSelection } = useSchematicSelection();
  useEffect(() => setSelection(what), [setSelection, what]);
  return null;
}

function sidePanelWith(data: SchematicData, what: SelectionTarget) {
  return render(
    <SchematicProvider schematicData={data}>
      <Selected what={what} />
      <TabbedSidePanel />
    </SchematicProvider>,
  );
}

describe("a pin option in the side panel", () => {
  it("is a switch, named for its pin and its option, that says whether it is on", async () => {
    const { data, inverted } = sheet();
    sidePanelWith(data, { type: "device", deviceId: inverted });

    const on = await screen.findByRole("switch", { name: "IN0 Inverted" });
    expect(on).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("switch", { name: "IN1 Inverted" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("switch", { name: "Y Open-Collector" })).toHaveAttribute("aria-checked", "false");
  });

  it("says so when it has been switched", async () => {
    const { data, plain } = sheet();
    sidePanelWith(data, { type: "device", deviceId: plain });
    const toggle = await screen.findByRole("switch", { name: "IN1 Inverted" });

    fireEvent.click(toggle);

    expect(screen.getByRole("switch", { name: "IN1 Inverted" })).toHaveAttribute("aria-checked", "true");
  });

  it("says mixed when the selected devices disagree, and on once it has set them all", async () => {
    const { data, plain, inverted } = sheet();
    sidePanelWith(data, { type: "multi", deviceIds: [plain, inverted], wireIds: [] });

    const mixed = await screen.findByRole("switch", { name: "IN0 Inverted" });
    expect(mixed).toHaveAttribute("aria-checked", "mixed");
    expect(screen.getByRole("switch", { name: "IN1 Inverted" })).toHaveAttribute("aria-checked", "false");

    fireEvent.click(mixed);

    expect(screen.getByRole("switch", { name: "IN0 Inverted" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("the property panel's own switches", () => {
  it("are switches that say on or off, under the name they are given", () => {
    const onChange = jest.fn();
    render(
      <>
        <ToggleSwitch checked onChange={onChange} label="Show grid" />
        <ToggleSwitch checked={false} onChange={onChange} label="Snap" />
      </>,
    );

    expect(screen.getByRole("switch", { name: "Show grid" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("switch", { name: "Snap" }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("say mixed in the three-state one, and set everything on from there", () => {
    const onChange = jest.fn();
    render(<TriStateToggle checked={null} onChange={onChange} label="IN0 Inverted" />);
    const toggle = screen.getByRole("switch", { name: "IN0 Inverted" });

    expect(toggle).toHaveAttribute("aria-checked", "mixed");
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("the catalogue's Advanced switch", () => {
  const open = () => render(<SchematicProvider schematicData={sheet().data}><DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={jest.fn()} /></SchematicProvider>);
  const advanced = () => screen.getByRole("switch", { name: "Advanced" });

  it("is a switch that Tab reaches and that says it is off", () => {
    open();

    expect(advanced()).toHaveAttribute("aria-checked", "false");
    expect(advanced()).toHaveAttribute("tabindex", "0");
  });

  it("is switched by Space and by Enter, and by a click as before", () => {
    open();

    fireEvent.keyDown(advanced(), { key: " " });
    expect(advanced()).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(advanced(), { key: "Enter" });
    expect(advanced()).toHaveAttribute("aria-checked", "false");
    fireEvent.click(advanced());
    expect(advanced()).toHaveAttribute("aria-checked", "true");
  });

  // Its name stood in a label that held no field: the pointer said it could be clicked, and a click did nothing.
  it("is switched by a click on its name, once", () => {
    open();

    fireEvent.click(screen.getByText("Advanced"));
    expect(advanced()).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByText("Advanced"));
    expect(advanced()).toHaveAttribute("aria-checked", "false");
  });

  it("keeps Space from scrolling the list behind it, and leaves other keys alone", () => {
    open();

    expect(fireEvent.keyDown(advanced(), { key: " " })).toBe(false);
    expect(fireEvent.keyDown(advanced(), { key: "a" })).toBe(true);
    // One press of Space switched it once.
    expect(advanced()).toHaveAttribute("aria-checked", "true");
  });
});

/*
 * The catalogue lays itself out for a phone, a tablet or a desktop. It read
 * the window's width itself, at 640 and 1024, beside the site's own
 * breakpoint hooks.
 */
describe("the catalogue's three layouts", () => {
  const realWidth = window.innerWidth;
  const realMatchMedia = window.matchMedia;

  /** A window of this width, for whichever way the width is asked about. */
  function atWidth(width: number) {
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
    window.matchMedia = ((query: string) => {
      const max = /\(max-width:\s*(\d+)px\)/.exec(query);
      const min = /\(min-width:\s*(\d+)px\)/.exec(query);
      const matches = (!max || width <= Number(max[1])) && (!min || width >= Number(min[1])) && (max !== null || min !== null);
      return { matches, media: query, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false };
    }) as typeof window.matchMedia;
  }
  afterEach(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: realWidth });
    window.matchMedia = realMatchMedia;
  });

  const layout = () => {
    const dialog = screen.getByRole("dialog");
    return { width: dialog.style.width, maxWidth: dialog.style.maxWidth, height: dialog.style.height, advanced: screen.getByRole("switch", { name: "Advanced" }).parentElement!.textContent };
  };
  const open = () => render(<SchematicProvider schematicData={sheet().data}><DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={jest.fn()} /></SchematicProvider>);

  it.each([
    [320, { width: "100%", maxWidth: "none", height: "100%", advanced: "Advanced" }],
    [639, { width: "100%", maxWidth: "none", height: "100%", advanced: "Advanced" }],
    [640, { width: "95%", maxWidth: "600px", height: "80vh", advanced: "Advanced" }],
    [1023, { width: "95%", maxWidth: "600px", height: "80vh", advanced: "Advanced" }],
    [1024, { width: "90%", maxWidth: "700px", height: "80vh", advanced: "Advanced" }],
    [1600, { width: "90%", maxWidth: "700px", height: "80vh", advanced: "Advanced" }],
  ])("is laid out for a window %i wide", (width, expected) => {
    atWidth(width);
    open();

    expect(layout()).toEqual(expected);
  });
});
