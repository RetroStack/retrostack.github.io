/** @jest-environment jsdom */

/**
 * What stands on a filled control can be told from the fill.
 *
 * A destructive icon button was the error colour on the error colour: an
 * enabled Delete was a blank red square. An active button, the mode in use
 * or a primary action was the page's text colour on cyan, about 1.2 to 1
 * in the dark theme. The pieces that decide these colours are checked here;
 * the ratios themselves are measured in the browser
 * (e2e/accessibility.spec.ts).
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { DebugToolbar } from "@/tools/logic/components/DebugToolbar";
import { IconButton } from "@/tools/logic/components/shared/IconButton";
import { DESTRUCTIVE_TINT, ON_FILL_COLOR } from "@/tools/logic/lib/constants";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider } from "@/tools/logic/lib/SchematicContext";

const styleOf = (name: string) => screen.getByRole("button", { name }).style;

describe("an icon button", () => {
  it("draws a destructive icon in the error colour on a tint of it, not on the colour itself", () => {
    render(<IconButton tooltip="Delete" destructive>x</IconButton>);

    expect(styleOf("Delete").color).toBe("var(--status-error)");
    expect(styleOf("Delete").backgroundColor).not.toBe(styleOf("Delete").color);
    expect(styleOf("Delete").backgroundColor).toBe(DESTRUCTIVE_TINT);
  });

  it("draws an active icon in the colour made for standing on a fill", () => {
    render(<IconButton tooltip="Select" isActive>x</IconButton>);

    expect(styleOf("Select").backgroundColor).toBe("var(--retro-cyan)");
    expect(styleOf("Select").color).toBe(ON_FILL_COLOR);
  });

  it("keeps a disabled one grey whatever else it is", () => {
    render(<IconButton tooltip="Delete" destructive disabled>x</IconButton>);

    expect(styleOf("Delete").backgroundColor).toBe("var(--surface-secondary)");
    expect(styleOf("Delete").color).toBe("var(--border-strong)");
  });

  it("says why it is disabled when asked to, and says nothing otherwise", () => {
    const { rerender } = render(<IconButton tooltip="Highlight a pin first" disabled>x</IconButton>);
    fireEvent.mouseEnter(screen.getByRole("button"));
    expect(screen.queryByText("Highlight a pin first")).toBeNull();

    rerender(<IconButton tooltip="Highlight a pin first" disabled tooltipWhenDisabled>x</IconButton>);
    fireEvent.mouseEnter(screen.getByRole("button"));
    expect(screen.getByText("Highlight a pin first")).toBeTruthy();
  });
});

describe("the debug toolbar", () => {
  const mount = () =>
    render(
      <SchematicProvider schematicData={{ version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() }} options={{ initialMode: "debug" }}>
        <DebugToolbar />
      </SchematicProvider>,
    );

  it("uses the shared button: its two actions have names", () => {
    mount();

    // Its own copy of the button gave neither an accessible name.
    expect(screen.getByRole("button", { name: "Highlight a pin to add sniffer" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete Sniffer" })).toBeTruthy();
  });

  it("still says what a disabled action is waiting for", () => {
    mount();

    fireEvent.mouseEnter(screen.getByRole("button", { name: "Highlight a pin to add sniffer" }));

    expect(screen.getAllByText("Highlight a pin to add sniffer").length).toBeGreaterThan(0);
  });
});
