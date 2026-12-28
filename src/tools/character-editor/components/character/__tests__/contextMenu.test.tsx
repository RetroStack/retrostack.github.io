/**
 * The character grid's context menu, from the keyboard.
 *
 * It was a box of buttons that opened under the pointer and nowhere else:
 * nothing said it was a menu, the focus stayed on the grid behind it, and a
 * keyboard could not open it at all.
 */
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { CharacterContextMenu, type ContextMenuItem } from "../CharacterContextMenu";

function items(handlers: Partial<Record<"copy" | "paste" | "remove", () => void>> = {}): ContextMenuItem[] {
  return [
    { label: "Copy", shortcut: "Ctrl+C", onClick: handlers.copy ?? jest.fn() },
    { label: "Paste", onClick: handlers.paste ?? jest.fn(), disabled: true },
    { label: "", onClick: () => {}, divider: true },
    { label: "Delete", onClick: handlers.remove ?? jest.fn(), danger: true },
  ];
}

/** A cell that opens the menu, as the grid's does, so that the focus has somewhere to come from. */
function Host({ menu, onClose = () => {} }: { menu: ContextMenuItem[]; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Cell</button>
      {open && (
        <CharacterContextMenu
          x={10}
          y={20}
          items={menu}
          onClose={() => {
            setOpen(false);
            onClose();
          }}
        />
      )}
    </>
  );
}

function open(menu = items(), onClose?: () => void) {
  render(<Host menu={menu} onClose={onClose} />);
  const cell = screen.getByRole("button", { name: "Cell" });
  cell.focus();
  fireEvent.click(cell);
  return { cell, menu: screen.getByRole("menu", { name: "Character actions" }) };
}

const names = () => screen.getAllByRole("menuitem").map((item) => item.textContent);

describe("the character context menu", () => {
  it("is a menu of items, with its dividers as separators", () => {
    open();

    expect(names()).toEqual(["CopyCtrl+C", "Paste", "Delete"]);
    expect(screen.getAllByRole("separator")).toHaveLength(1);
    expect(screen.getByRole("menuitem", { name: /Paste/ })).toBeDisabled();
  });

  it("takes the focus to its first item when it opens", () => {
    open();

    expect(screen.getByRole("menuitem", { name: /Copy/ })).toHaveFocus();
  });

  it("moves through the items it can do with the arrows, round at the ends, and to the ends with Home and End", () => {
    const { menu } = open();
    const focused = () => document.activeElement?.textContent;

    fireEvent.keyDown(menu, { key: "ArrowDown" });
    // Paste cannot be done just now, and is passed over.
    expect(focused()).toBe("Delete");
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(focused()).toBe("CopyCtrl+C");
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(focused()).toBe("Delete");
    fireEvent.keyDown(menu, { key: "Home" });
    expect(focused()).toBe("CopyCtrl+C");
    fireEvent.keyDown(menu, { key: "End" });
    expect(focused()).toBe("Delete");
  });

  it("does what an item says and closes, and gives the focus back to where it came from", () => {
    const remove = jest.fn();
    const { cell } = open(items({ remove }));

    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    expect(remove).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(cell).toHaveFocus();
  });

  // An item may open a dialog, which remembers what had the focus so as to give it back: that must be the cell, not an item of a menu that is going.
  it("has given the focus back by the time an item does what it says", () => {
    let focusedThen: Element | null = null;
    const { cell } = open(items({ copy: () => (focusedThen = document.activeElement) }));

    fireEvent.click(screen.getByRole("menuitem", { name: /Copy/ }));

    expect(focusedThen).toBe(cell);
  });

  it("closes on Escape and on Tab, with the focus back where it came from", () => {
    const { cell, menu } = open();
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(cell).toHaveFocus();

    fireEvent.click(cell);
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Tab" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(cell).toHaveFocus();
  });
});
