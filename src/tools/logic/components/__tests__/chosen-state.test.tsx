/**
 * The logic simulator's choices and toggles: what is on, said as well as shown.
 *
 * The simulator styles itself inline, and a chosen button was a fill color:
 * the mode, the export format, the step size, the zoom level, a device
 * category, a text's alignment and its bold, italic and underline.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { DeviceCatalogModal } from "@/tools/logic/components/DeviceCatalogModal";
import { ExportModal } from "@/tools/logic/components/ExportModal";
import { RuntimeControlPanel } from "@/tools/logic/components/RuntimeControlPanel";
import { SchematicToolbar } from "@/tools/logic/components/SchematicToolbar";
import { WarningsPanel } from "@/tools/logic/components/WarningsPanel";
import { ZoomControls } from "@/tools/logic/components/ZoomControls";
import { TextSection } from "@/tools/logic/components/property-panel/decoration/TextSection";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider } from "@/tools/logic/lib/SchematicContext";
import type { ComponentMode, SchematicData, TextDecoration } from "@/tools/logic/lib/types";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

function sheet(): SchematicData {
  const runtime = new LogicRuntime();
  const gate = runtime.addDevice("AND");
  return { version: 1, runtime: runtime.serialize(), positions: new Map([[gate, { x: 40, y: 40 }]]) };
}

function mount(children: ReactNode, initialMode: ComponentMode = "edit") {
  return render(
    <SchematicProvider schematicData={sheet()} options={{ initialMode }}>
      {children}
    </SchematicProvider>,
  );
}

const pressed = (buttons: HTMLElement[]) => buttons.filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.getAttribute("aria-label") ?? button.textContent);

describe("the mode buttons", () => {
  it("say which mode the sheet is in, and follow a change of it", () => {
    mount(<SchematicToolbar />);
    const mode = (name: RegExp) => screen.getByRole("button", { name });
    expect([mode(/Edit/), mode(/Run/), mode(/Debug/)].map((button) => button.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);

    fireEvent.click(mode(/Run/));

    expect([mode(/Edit/), mode(/Run/), mode(/Debug/)].map((button) => button.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
  });
});

describe("the export dialog", () => {
  it("says which format it will write", () => {
    mount(<ExportModal isOpen onClose={jest.fn()} getSvg={() => null} />);
    const formats = within(screen.getByRole("group", { name: "Format" })).getAllByRole("button");
    expect(pressed(formats)).toHaveLength(1);

    const other = formats.find((format) => format.getAttribute("aria-pressed") === "false")!;
    fireEvent.click(other);

    expect(pressed(formats)).toEqual([other.textContent]);
  });
});

describe("the runtime panel", () => {
  it("says which step size is chosen, in a group named for it", () => {
    mount(<RuntimeControlPanel initialCollapsed={false} mode="debug" />, "debug");
    const sizes = within(screen.getByRole("group", { name: /Step Size/ })).getAllByRole("button");
    expect(sizes.map((size) => size.textContent)).toEqual(["1", "2", "5", "10", "25", "50", "100"]);
    expect(pressed(sizes)).toHaveLength(1);

    fireEvent.click(sizes[3]);

    expect(pressed(sizes)).toEqual(["10"]);
  });
});

describe("the zoom control", () => {
  function open(zoom: number) {
    render(<ZoomControls zoomPercentage={zoom} onZoomIn={jest.fn()} onZoomOut={jest.fn()} onZoomTo={jest.fn()} onFitToContent={jest.fn()} />);
    return screen.getByRole("button", { name: /%/ });
  }

  it("says whether its list of levels is open, and which level is the one in use", () => {
    const level = open(100);
    expect(level).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(level);

    expect(level).toHaveAttribute("aria-expanded", "true");
    const levels = screen.getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed"));
    expect(levels.length).toBeGreaterThan(3);
    expect(pressed(levels)).toEqual(["100%"]);
  });

  it("marks no level for a zoom that is none of them", () => {
    fireEvent.click(open(137));

    expect(pressed(screen.getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed")))).toEqual([]);
  });
});

describe("the device picker", () => {
  it("says which category is the one listed", () => {
    mount(<DeviceCatalogModal isOpen onClose={jest.fn()} onSelectDevice={jest.fn()} />);
    const categories = screen.getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed"));
    expect(categories.length).toBeGreaterThan(3);
    expect(pressed(categories)).toHaveLength(1);

    const other = categories.find((category) => category.getAttribute("aria-pressed") === "false")!;
    fireEvent.click(other);

    expect(pressed(categories)).toEqual([other.textContent]);
  });
});

describe("the warnings panel", () => {
  // A gate with nothing wired to it: the panel has something to list.
  it("says how its list is grouped, which kinds it shows and which warning is the one picked", () => {
    mount(<WarningsPanel initialCollapsed={false} />);
    const group = (name: string) => screen.getByRole("button", { name });
    expect([group("Type").getAttribute("aria-pressed"), group("Device").getAttribute("aria-pressed")]).toEqual(["true", "false"]);

    fireEvent.click(group("Device"));
    expect([group("Type").getAttribute("aria-pressed"), group("Device").getAttribute("aria-pressed")]).toEqual(["false", "true"]);

    // Every other button that states it is a kind's filter or a row of the list.
    const others = screen.getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed") && button !== group("Type") && button !== group("Device"));
    expect(others.length).toBeGreaterThan(1);
    const row = others.find((button) => button.getAttribute("aria-pressed") === "false")!;
    fireEvent.click(row);
    expect(row).toHaveAttribute("aria-pressed", "true");
  });
});

/*
 * A chip's tint was its color with "20" put after it. That made an alpha of
 * a hex color; the colors are tokens now, and "var(--status-error)20" is no
 * color at all, so the browser dropped it and a chip that was on had no tint.
 */
describe("the warnings panel's filter chips", () => {
  // A chip is a dot and a number. Its label was passed to it and never used, so it was a button called "1".
  it("names each chip for the kind it filters, with its count", () => {
    mount(<WarningsPanel initialCollapsed={false} />);

    expect(screen.getByRole("button", { name: /^Errors: \d+$/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Warnings: \d+$/ })).toHaveAttribute("title", "Warnings");
  });

  it("tints a chip that is on with a color the browser can read", () => {
    mount(<WarningsPanel initialCollapsed={false} />);
    const chip = screen.getByRole("button", { name: /^Warnings/ });
    expect(chip).toHaveAttribute("aria-pressed", "true");

    expect(chip.getAttribute("style")).toContain("background-color: color-mix(in srgb, var(--status-warn) 12%, transparent)");
    expect(chip.getAttribute("style")).not.toContain(")20");

    // Off, it is the panel's own background.
    fireEvent.click(chip);
    expect(chip.getAttribute("style")).toContain("background-color: var(--retro-dark)");
  });
});

describe("a text's properties", () => {
  const TEXT: TextDecoration = {
    id: "t1" as never,
    type: "text",
    position: { x: 0, y: 0 },
    text: "Clock",
    fontSize: 14,
    fontFamily: "sans-serif",
    fontWeight: "bold",
    textDecoration: "underline",
    textAnchor: "middle",
    style: { strokeColor: "#ffffff", strokeWidth: 1, opacity: 1 },
  } as TextDecoration;

  it("names the format buttons and says which are on", () => {
    render(<TextSection decoration={TEXT} onPropertyChange={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Italic" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Underline" })).toHaveAttribute("aria-pressed", "true");
  });

  it("says which way the text is aligned", () => {
    render(<TextSection decoration={TEXT} onPropertyChange={jest.fn()} />);
    const aligns = screen.getAllByRole("button", { name: /^Align/ });

    expect(aligns).toHaveLength(3);
    expect(pressed(aligns)).toEqual([expect.stringMatching(/Center/)]);
  });
});
