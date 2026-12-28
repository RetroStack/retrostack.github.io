/**
 * The keys that move a menu's focus: one rule for every menu the site draws.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { moveMenuFocus } from "../menuKeys";

function Menu({ onOther }: { onOther: (key: string) => void }) {
  return (
    <div
      role="menu"
      onKeyDown={(event) => {
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)")];
        if (!moveMenuFocus(event, items)) onOther(event.key);
      }}
    >
      <button>One</button>
      <button disabled>Two</button>
      <button>Three</button>
      <button>Four</button>
    </div>
  );
}

const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const focused = () => document.activeElement?.textContent;

it("moves down and up over the items it is given, and round the ends", () => {
  render(<Menu onOther={jest.fn()} />);
  screen.getByRole("button", { name: "One" }).focus();

  press("ArrowDown");
  expect(focused()).toBe("Three");
  press("ArrowDown");
  press("ArrowDown");
  expect(focused()).toBe("One");
  press("ArrowUp");
  expect(focused()).toBe("Four");
});

it("goes to the ends with Home and End", () => {
  render(<Menu onOther={jest.fn()} />);
  screen.getByRole("button", { name: "Three" }).focus();

  press("End");
  expect(focused()).toBe("Four");
  press("Home");
  expect(focused()).toBe("One");
});

it("starts at the nearer end when the focus is on none of the items", () => {
  render(<Menu onOther={jest.fn()} />);
  const menu = screen.getByRole("menu");

  fireEvent.keyDown(menu, { key: "ArrowUp" });
  expect(focused()).toBe("Four");

  (document.activeElement as HTMLElement).blur();
  fireEvent.keyDown(menu, { key: "ArrowDown" });
  expect(focused()).toBe("One");
});

it("takes the keys it acts on, and leaves every other key to its caller", () => {
  const onOther = jest.fn();
  render(<Menu onOther={onOther} />);
  const one = screen.getByRole("button", { name: "One" });
  one.focus();

  // `fireEvent` answers false when the key's own action was prevented: the page must not scroll under the menu.
  expect(fireEvent.keyDown(one, { key: "ArrowDown" })).toBe(false);
  expect(onOther).not.toHaveBeenCalled();

  expect(fireEvent.keyDown(document.activeElement!, { key: "a" })).toBe(true);
  expect(onOther).toHaveBeenCalledWith("a");
});

it("does nothing in a menu with nothing to do", () => {
  const event = { key: "ArrowDown", preventDefault: jest.fn() };

  expect(moveMenuFocus(event, [])).toBe(false);
  expect(event.preventDefault).not.toHaveBeenCalled();
});
