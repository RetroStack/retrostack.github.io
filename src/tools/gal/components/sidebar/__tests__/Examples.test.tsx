/**
 * The Examples menu.
 *
 * It was a button and a box of buttons with nothing to say what they were: no
 * state on the button, no menu, no key but Tab, and Escape did nothing. (Its
 * listing, choosing and closing on a press outside are in the output views'
 * suite, where they were.)
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { Examples } from "../Examples";

const trigger = () => screen.getByRole("button", { name: "Examples" });
const open = (onSelect: (code: string) => void = jest.fn()) => {
  const view = render(<Examples onSelectExample={onSelect} />);
  trigger().focus();
  fireEvent.click(trigger());
  return view;
};
const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const item = (name: string) => screen.getByRole("menuitem", { name: new RegExp(name) });

describe("the Examples button", () => {
  it("says that it opens a menu, and whether the menu is open", () => {
    render(<Examples onSelectExample={jest.fn()} />);
    expect(trigger()).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(trigger());

    expect(trigger()).toHaveAttribute("aria-expanded", "true");
  });

  it("opens a menu of the examples, one item each", () => {
    open();

    expect(screen.getByRole("menu", { name: "Examples" })).toBeInTheDocument();
    expect(screen.getAllByRole("menuitem")).toHaveLength(EXAMPLES.length);
  });
});

describe("the Examples menu, from the keyboard", () => {
  it("opens with the focus on its first example, and the arrows, Home and End move through them", () => {
    open();
    expect(item(EXAMPLES[0].name)).toHaveFocus();

    press("ArrowDown");
    expect(item(EXAMPLES[1].name)).toHaveFocus();
    press("End");
    expect(item(EXAMPLES[EXAMPLES.length - 1].name)).toHaveFocus();
    press("ArrowDown");
    expect(item(EXAMPLES[0].name)).toHaveFocus();
    press("ArrowUp");
    press("Home");
    expect(item(EXAMPLES[0].name)).toHaveFocus();
  });

  // Loading an example over unsaved source asks first, in a dialog that notes what has the focus.
  it("loads the example chosen, with the focus back on the button by then", () => {
    let focusedThen: Element | null = null;
    const onSelect = jest.fn(() => (focusedThen = document.activeElement));
    open(onSelect);

    press("ArrowDown");
    fireEvent.click(document.activeElement!);

    expect(onSelect).toHaveBeenCalledWith(EXAMPLES[1].code);
    expect(focusedThen).toBe(trigger());
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes on Escape with the focus back on the button, and loads nothing", () => {
    const onSelect = jest.fn();
    open(onSelect);
    expect(trigger()).toHaveAttribute("aria-expanded", "true");

    press("Escape");

    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(trigger()).toHaveFocus();
    expect(onSelect).not.toHaveBeenCalled();
  });

  // The toolbar puts this button in its More Actions menu when it has no room: Escape and the arrows are this menu's first.
  it("keeps its keys from a menu or a dialog it stands in", () => {
    const outer = jest.fn();
    render(
      <div onKeyDown={(event) => outer(event.key)}>
        <Examples onSelectExample={jest.fn()} />
      </div>,
    );
    trigger().focus();
    fireEvent.click(trigger());

    press("ArrowDown");
    press("Escape");

    expect(outer).not.toHaveBeenCalled();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });
});
