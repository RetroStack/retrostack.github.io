/**
 * The Logic Simulator's two dialogs: Export Schematic and Add Device.
 *
 * Each was a box drawn over the canvas and nothing more to a screen reader or
 * a keyboard: no dialog role, no name, no hold on the focus, and Escape left
 * it open. Their close button was a bare "×".
 */
import { useState, type ReactElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DeviceCatalogModal } from "@/tools/logic/components/DeviceCatalogModal";
import { ExportModal } from "@/tools/logic/components/ExportModal";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { SchematicProvider } from "@/tools/logic/lib/SchematicContext";
import type { SchematicData } from "@/tools/logic/lib/types";

// jsdom lays nothing out, and the focus trap passes over what has no layout.
const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get(this: HTMLElement) {
      return this.parentNode;
    },
  });
  // Nor has it SVG geometry, and the catalogue's device previews measure themselves.
  Object.defineProperty(SVGElement.prototype, "getBBox", { configurable: true, value: () => ({ x: 0, y: 0, width: 40, height: 12 }) });
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
});
afterAll(() => {
  if (offsetParent) Object.defineProperty(HTMLElement.prototype, "offsetParent", offsetParent);
});

const EMPTY: SchematicData = { version: 1, runtime: new LogicRuntime().serialize(), positions: new Map() };

const DIALOGS = [
  {
    name: "Export Schematic",
    dialog: (isOpen: boolean, onClose: () => void) => <ExportModal isOpen={isOpen} onClose={onClose} getSvg={() => null} />,
  },
  {
    name: "Add Device",
    dialog: (isOpen: boolean, onClose: () => void) => <DeviceCatalogModal isOpen={isOpen} onClose={onClose} onSelectDevice={() => undefined} />,
  },
] as const;

describe.each(DIALOGS)("the $name dialog", ({ name, dialog }) => {
  function Host({ onEscapeBehind }: { onEscapeBehind: () => void }): ReactElement {
    const [open, setOpen] = useState(false);
    return (
      <SchematicProvider schematicData={EMPTY}>
        {/* The page behind has a use of its own for Escape: it drops the wire being drawn. */}
        <div onKeyDown={(event) => event.key === "Escape" && onEscapeBehind()}>
          <button onClick={() => setOpen(true)}>Open it</button>
          {dialog(open, () => setOpen(false))}
        </div>
      </SchematicProvider>
    );
  }

  function open() {
    const onEscapeBehind = jest.fn();
    render(<Host onEscapeBehind={onEscapeBehind} />);
    const opener = screen.getByRole("button", { name: "Open it" });
    opener.focus();
    fireEvent.click(opener);
    return { opener, onEscapeBehind };
  }

  it("is a dialog, named by its heading", () => {
    open();

    expect(screen.getByRole("dialog", { name })).toHaveAttribute("aria-modal", "true");
  });

  it("has a close button that says what it does", () => {
    open();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes on Escape, and keeps the key from the page behind it", () => {
    const { onEscapeBehind } = open();

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onEscapeBehind).not.toHaveBeenCalled();
  });

  it("takes the focus when it opens and gives it back when it closes", async () => {
    const { opener } = open();
    const box = screen.getByRole("dialog");
    await waitFor(() => expect(box.contains(document.activeElement)).toBe(true));

    fireEvent.keyDown(box, { key: "Escape" });

    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("keeps Tab inside it", async () => {
    open();
    const box = screen.getByRole("dialog");
    const inside = [...box.querySelectorAll<HTMLElement>("button, input, select, textarea, [tabindex]")].filter((el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled);
    const last = inside[inside.length - 1]!;

    last.focus();
    fireEvent.keyDown(box, { key: "Tab" });

    expect(box.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(last);
  });
});
