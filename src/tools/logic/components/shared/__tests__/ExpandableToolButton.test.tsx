/**
 * A rail button's menu.
 *
 * It is placed against the window from where its button is, because the rail
 * it stands on scrolls and would clip it. So when something scrolls, the menu
 * has to go where the button went. It must not close: a browser reports a
 * scroll a frame after it happened, and the scroll that brought the button
 * into view then arrives after the click that opened the menu. That closed
 * the Alignment menu under a user who had just scrolled to it.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { ExpandableToolButton } from "@/tools/logic/components/shared/ExpandableToolButton";

const rect = (left: number, top: number, width: number, height: number): DOMRect =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 1000 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 600 });
});

function mount(onPick = jest.fn()) {
  render(
    <ExpandableToolButton
      icon={<svg />}
      tooltip="Alignment"
      tooltipPosition="left"
      options={[
        { id: "top", icon: <svg />, label: "Align Top", onClick: onPick },
        { id: "bottom", icon: <svg />, label: "Align Bottom", onClick: onPick, disabled: true },
      ]}
    />,
  );
  const button = screen.getByRole("button", { name: "Alignment" });
  // Where the rail has the button: jsdom lays nothing out, so the test says.
  const at = { top: 300 };
  button.parentElement!.getBoundingClientRect = () => rect(940, at.top, 40, 40);
  return { button, at, onPick };
}

const entry = () => screen.queryByRole("menuitem", { name: "Align Top" });
const menu = () => entry()!.parentElement!;

describe("a rail button's menu", () => {
  it("opens beside the button, against the window", () => {
    const { button } = mount();
    fireEvent.click(button);

    expect(menu().style.position).toBe("fixed");
    expect(menu().style.top).toBe("300px");
    // 1000 wide, button at 940: 60 from the right edge, and 8 off the button.
    expect(menu().style.right).toBe("68px");
    expect(button.getAttribute("aria-expanded")).toBe("true");
  });

  it("stays open when something scrolls, and goes where the button went", () => {
    const { button, at } = mount();
    fireEvent.click(button);

    at.top = 180;
    fireEvent.scroll(window);

    expect(entry()).not.toBeNull();
    expect(menu().style.top).toBe("180px");
  });

  it("goes where the button went when the window is resized", () => {
    const { button, at } = mount();
    fireEvent.click(button);

    at.top = 120;
    fireEvent(window, new Event("resize"));

    expect(menu().style.top).toBe("120px");
  });

  it("closes on Escape, on a press outside it, and on a second click of the button", () => {
    const { button } = mount();

    fireEvent.click(button);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(entry()).toBeNull();

    fireEvent.click(button);
    fireEvent.mouseDown(document.body);
    expect(entry()).toBeNull();

    fireEvent.click(button);
    fireEvent.click(button);
    expect(entry()).toBeNull();
  });

  it("closes when the page is touched outside it, even where the canvas keeps its presses to itself", () => {
    // A touch sends no mouse press until the finger lifts, and the canvas stops what it is given.
    const { button } = mount();
    const canvas = document.createElement("div");
    canvas.addEventListener("touchstart", (event) => event.stopPropagation());
    canvas.addEventListener("mousedown", (event) => event.stopPropagation());
    document.body.appendChild(canvas);

    fireEvent.click(button);
    fireEvent.touchStart(canvas);
    expect(entry()).toBeNull();

    fireEvent.click(button);
    fireEvent.mouseDown(canvas);
    expect(entry()).toBeNull();

    canvas.remove();
  });

  it("stays open for a touch on the menu itself", () => {
    const { button } = mount();
    fireEvent.click(button);

    fireEvent.touchStart(entry()!);

    expect(entry()).not.toBeNull();
  });

  it("runs the entry picked and closes; a disabled entry does neither", () => {
    const { button, onPick } = mount();
    fireEvent.click(button);

    fireEvent.click(screen.getByRole("menuitem", { name: "Align Bottom" }));
    expect(onPick).not.toHaveBeenCalled();
    expect(entry()).not.toBeNull();

    fireEvent.click(entry()!);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(entry()).toBeNull();
  });
});

/*
 * The button said it had a menu, and what opened was a box of buttons: no
 * menu, no items, the focus left on the button, and no key but Tab.
 */
describe("a rail button's menu, from the keyboard", () => {
  function mountThree(act: { top?: () => void } = {}) {
    render(
      <ExpandableToolButton
        icon={<svg />}
        tooltip="Alignment"
        options={[
          { id: "top", icon: <svg />, label: "Align Top", onClick: act.top ?? jest.fn() },
          { id: "middle", icon: <svg />, label: "Align Middle", onClick: jest.fn(), disabled: true },
          { id: "bottom", icon: <svg />, label: "Align Bottom", onClick: jest.fn() },
        ]}
      />,
    );
    const button = screen.getByRole("button", { name: "Alignment" });
    button.parentElement!.getBoundingClientRect = () => rect(940, 300, 40, 40);
    button.focus();
    fireEvent.click(button);
    return button;
  }
  const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

  it("is a menu named as its button is, of items", () => {
    mountThree();

    expect(screen.getByRole("menu", { name: "Alignment" })).toBeInTheDocument();
    expect(screen.getAllByRole("menuitem")).toHaveLength(3);
  });

  it("opens with the focus on its first entry, and the arrows pass over one that cannot be done", () => {
    mountThree();
    expect(screen.getByRole("menuitem", { name: "Align Top" })).toHaveFocus();

    press("ArrowDown");
    expect(screen.getByRole("menuitem", { name: "Align Bottom" })).toHaveFocus();
    press("ArrowDown");
    expect(screen.getByRole("menuitem", { name: "Align Top" })).toHaveFocus();
    press("End");
    expect(screen.getByRole("menuitem", { name: "Align Bottom" })).toHaveFocus();
  });

  it("gives the focus back to its button before the entry picked acts", () => {
    let focusedThen: Element | null = null;
    const button = mountThree({ top: () => (focusedThen = document.activeElement) });

    fireEvent.click(screen.getByRole("menuitem", { name: "Align Top" }));

    expect(focusedThen).toBe(button);
    expect(button).toHaveFocus();
  });

  it("gives the focus back to its button on Escape", () => {
    const button = mountThree();
    expect(screen.getByRole("menuitem", { name: "Align Top" })).toHaveFocus();

    press("Escape");

    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });
});
