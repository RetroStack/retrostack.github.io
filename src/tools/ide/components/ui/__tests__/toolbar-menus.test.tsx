/**
 * The toolbar's three menus: Tools, View, and the machine list.
 *
 * Each opened and closed through a hook of the IDE's own, which closed a menu
 * on a mouse press outside it and on nothing else. Escape left it open, and so
 * did a touch outside it, which sends no mouse press before the finger lifts.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen } from "@testing-library/react";
import MachineDropdown from "@/tools/ide/components/ui/MachineDropdown";
import ToolbarToolsMenu from "@/tools/ide/components/ui/ToolbarToolsMenu";
import ToolbarViewMenu from "@/tools/ide/components/ui/ToolbarViewMenu";

const MENUS = [
  { name: "Tools", render: () => render(<ToolbarToolsMenu />), opener: () => screen.getByRole("button", { name: "Tools" }), inside: () => screen.queryByText("Disassembler") },
  { name: "View", render: () => render(<ToolbarViewMenu />), opener: () => screen.getByRole("button", { name: "View" }), inside: () => screen.queryByText("Reset Layout") },
  {
    name: "machine",
    render: () => render(<MachineDropdown value="kim1" onChange={() => undefined} />),
    opener: () => screen.getAllByRole("button")[0]!,
    inside: () => screen.queryByPlaceholderText(/search/i),
  },
] as const;

/*
 * The two menus were drawn half see-through: a restyle gave every panel of
 * the IDE the same 50% background, floating ones included, and the editor
 * under a menu showed through its entries.
 */
describe.each(MENUS.filter((menu) => menu.name !== "machine"))("the $name menu's surface", ({ render: mount, opener, inside }) => {
  it("is solid: what is under the menu does not show through it", () => {
    mount();
    fireEvent.click(opener());

    expect(inside()!.closest(".absolute")!.className).toMatch(/(^|\s)bg-retro-navy(\s|$)/);
  });
});

describe.each(MENUS)("the $name menu", ({ render: mount, opener, inside }) => {
  function open() {
    mount();
    fireEvent.click(opener());
    expect(inside()).not.toBeNull();
  }

  it("closes on Escape", () => {
    open();

    fireEvent.keyDown(document.body, { key: "Escape" });

    expect(inside()).toBeNull();
  });

  it("closes when the page is touched outside it", () => {
    open();

    fireEvent.touchStart(document.body);

    expect(inside()).toBeNull();
  });

  it("closes on a mouse press outside it, as it did", () => {
    open();

    fireEvent.mouseDown(document.body);

    expect(inside()).toBeNull();
  });

  it("stays open for a press inside it, and for any other key", () => {
    open();

    fireEvent.mouseDown(inside()!);
    fireEvent.touchStart(inside()!);
    fireEvent.keyDown(document.body, { key: "a" });

    expect(inside()).not.toBeNull();
  });

  it("opens and closes on its own button", () => {
    open();

    fireEvent.click(opener());

    expect(inside()).toBeNull();
  });
});
