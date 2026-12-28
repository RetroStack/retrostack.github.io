/**
 * The overflow menu from the keyboard.
 *
 * Its header promised keyboard navigation, and it had Enter and Space on an
 * item and no more. The focus stayed on the three dots when it opened, the
 * arrows did nothing, choosing an item took the item away with the focus on
 * it, and Escape in a menu that stood in a dialog closed the dialog too.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { Modal } from "../Modal";
import { OverflowMenu, type OverflowMenuItemOrSeparator } from "../OverflowMenu";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

const items = (act: Partial<Record<"duplicate" | "delete", () => void>> = {}): OverflowMenuItemOrSeparator[] => [
  { id: "rename", label: "Rename", disabled: true, title: "A built-in set keeps its name" },
  { id: "duplicate", label: "Duplicate", onClick: act.duplicate },
  { id: "export", label: "Export", href: "/tools/character-rom-editor/export" },
  { type: "separator", id: "sep" },
  { id: "delete", label: "Delete", variant: "danger", onClick: act.delete },
];

const trigger = () => screen.getByRole("button", { name: "More actions" });
const open = (menu = items()) => {
  const view = render(<OverflowMenu items={menu} />);
  trigger().focus();
  fireEvent.click(trigger());
  return view;
};
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const focused = () => document.activeElement?.textContent;

describe("the overflow menu, opened", () => {
  it("puts the focus on its first item that can be done", () => {
    open();

    // Rename cannot be done here, and is passed over.
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
  });

  it("moves with the arrows over the items that can be done, round the ends, and to the ends with Home and End", () => {
    open();

    press("ArrowDown");
    expect(focused()).toBe("Export");
    press("ArrowDown");
    expect(focused()).toBe("Delete");
    press("ArrowDown");
    expect(focused()).toBe("Duplicate");
    press("ArrowUp");
    expect(focused()).toBe("Delete");
    press("Home");
    expect(focused()).toBe("Duplicate");
    press("End");
    expect(focused()).toBe("Delete");
  });

  it("leaves the arrows to a control that a row brings itself", () => {
    open([
      { id: "mute", label: "Mute", onClick: jest.fn() },
      { type: "custom", id: "volume", content: <input type="range" aria-label="Volume" /> },
    ]);
    const volume = screen.getByRole("slider", { name: "Volume" });
    volume.focus();

    // Not taken: `fireEvent` answers false when a handler prevented the key's own action.
    expect(fireEvent.keyDown(volume, { key: "ArrowDown" })).toBe(true);
    expect(volume).toHaveFocus();
  });
});

// The toolbar puts whole controls in the menu's rows, and one of them (GAL's Examples) is a menu itself.
describe("a menu in one of the overflow menu's rows", () => {
  const nested = (): OverflowMenuItemOrSeparator[] => [
    { id: "save", label: "Save", onClick: jest.fn() },
    {
      type: "custom",
      id: "examples",
      content: (
        <div role="menu" aria-label="Examples">
          <button role="menuitem">Simple Gates</button>
        </div>
      ),
    },
    { id: "share", label: "Share", onClick: jest.fn() },
  ];

  it("is passed over by the arrows: its items are its own", () => {
    open(nested());

    press("ArrowDown");
    expect(focused()).toBe("Share");
    press("ArrowDown");
    expect(focused()).toBe("Save");
  });

  it("keeps the arrows pressed on its own items", () => {
    open(nested());
    const inner = screen.getByRole("menuitem", { name: "Simple Gates" });
    inner.focus();

    expect(fireEvent.keyDown(inner, { key: "ArrowDown" })).toBe(true);
    expect(inner).toHaveFocus();
  });
});

describe("the overflow menu, closing", () => {
  // An item may open a dialog, which notes what has the focus so as to give it back: that must not be an item of a menu that is going.
  it("has given the focus back to its button by the time an item acts", () => {
    let focusedThen: Element | null = null;
    open(items({ duplicate: () => (focusedThen = document.activeElement) }));

    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));

    expect(focusedThen).toBe(trigger());
    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger()).toHaveFocus();
  });

  it("closes on Escape with the focus back on its button", () => {
    const onDelete = jest.fn();
    open(items({ delete: onDelete }));
    press("End");

    press("Escape");

    expect(screen.queryByRole("menu")).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();
    expect(trigger()).toHaveFocus();
  });

  it("closes on Escape and leaves a dialog around it open", () => {
    const onClose = jest.fn();
    render(
      <Modal isOpen onClose={onClose} ariaLabel="Snapshots">
        <OverflowMenu items={items()} />
      </Modal>,
    );
    // From the keyboard: the focus is on the button, or in the menu it opened, and both are inside the dialog.
    trigger().focus();
    fireEvent.click(trigger());

    press("Escape");

    expect(screen.queryByRole("menu")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("a toggle in the overflow menu", () => {
  it("is a checkbox item that says whether it is on, and draws a mark when it is", () => {
    open([
      { id: "overlay", label: "Overlay", onClick: jest.fn(), checked: true },
      { id: "grid", label: "Grid", onClick: jest.fn(), checked: false },
      { id: "save", label: "Save", onClick: jest.fn() },
    ]);

    const overlay = screen.getByRole("menuitemcheckbox", { name: "Overlay" });
    const grid = screen.getByRole("menuitemcheckbox", { name: "Grid" });
    expect(overlay).toHaveAttribute("aria-checked", "true");
    expect(grid).toHaveAttribute("aria-checked", "false");
    // None of these items has an icon of its own: the one drawing is the mark.
    expect(overlay.querySelector("svg")).not.toBeNull();
    expect(grid.querySelector("svg")).toBeNull();
    // An item that is not a toggle stays a plain item.
    expect(screen.getByRole("menuitem", { name: "Save" })).not.toHaveAttribute("aria-checked");
  });

  it("is reached by the arrows like any other item", () => {
    open([
      { id: "save", label: "Save", onClick: jest.fn() },
      { id: "overlay", label: "Overlay", onClick: jest.fn(), checked: true },
    ]);

    press("ArrowDown");

    expect(screen.getByRole("menuitemcheckbox", { name: "Overlay" })).toHaveFocus();
  });
});
