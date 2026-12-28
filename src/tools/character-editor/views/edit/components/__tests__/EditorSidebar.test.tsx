/**
 * The arrow keys in the editor's character list.
 *
 * The list is a grid, and its own navigation moves by a column or a row. The
 * sidebar around it handled the same keys again as "next" and "previous", so
 * ArrowDown in a grid of eight columns asked for the character eight on and
 * then for the one after the old selection, and the second answer stood.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacters } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { EditorSidebar } from "../EditorSidebar";

const CONFIG: CharacterSetConfig = { width: 8, height: 8, padding: "right", bitDirection: "msb" };

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

function mount(selectedIndex: number) {
  const selected: number[] = [];
  const onDeleteSelected = jest.fn();
  render(
    <EditorSidebar
      characters={createMockCharacters(32, 8, 8)}
      config={CONFIG}
      selectedIndex={selectedIndex}
      batchSelection={new Set()}
      onSelect={(index) => selected.push(index)}
      onDeleteSelected={onDeleteSelected}
    />,
  );
  // jsdom lays nothing out, so the grid has its least number of columns: eight.
  return { selected, onDeleteSelected, grid: screen.getByRole("listbox") };
}

describe("the arrow keys in the character list", () => {
  it("move down a row of the grid, once", () => {
    const { selected, grid } = mount(2);

    fireEvent.keyDown(grid, { key: "ArrowDown" });

    expect(selected).toEqual([10]);
  });

  it("move up a row, and right and left by one, once each", () => {
    const { selected, grid } = mount(10);

    fireEvent.keyDown(grid, { key: "ArrowUp" });
    fireEvent.keyDown(grid, { key: "ArrowRight" });
    fireEvent.keyDown(grid, { key: "ArrowLeft" });

    expect(selected).toEqual([2, 11, 9]);
  });

  it("leave Ctrl+A to the page, which selects all", () => {
    const { grid } = mount(2);

    // Not prevented here: the page's shortcut is the one that acts on it, and it does not act on a key already taken.
    expect(fireEvent.keyDown(grid, { key: "a", ctrlKey: true })).toBe(true);
  });

  it("still delete from the list with Delete", () => {
    const { onDeleteSelected, grid } = mount(2);

    fireEvent.keyDown(grid, { key: "Delete" });

    expect(onDeleteSelected).toHaveBeenCalledTimes(1);
  });
});

/*
 * The grid asked how wide it is of an element it never gave the measuring
 * hook, so the answer was always nothing and the grid always had its least
 * number of columns: eight in the sidebar, however wide the sidebar was.
 */
/*
 * Selection mode is how a touch screen selects several characters, and its
 * bar offered All and None and nothing to do with what was selected: the
 * transforms and Delete are in a toolbar a phone keeps in another sheet.
 */
// The sidebar had two things called Characters: its own title, and the grid under the overview.
describe("the grid's heading", () => {
  it("is Grid, under a sidebar titled Characters, and its toggle says whether the grid is open", () => {
    mount(0);
    const toggle = screen.getByRole("button", { name: "Grid" });

    expect(screen.getAllByText("Characters")).toHaveLength(1);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(document.querySelectorAll("[data-grid-index]").length).toBe(32);

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelectorAll("[data-grid-index]").length).toBe(0);
    expect(screen.getByRole("button", { name: "Grid" })).toBe(toggle);
  });
});

// Its tooltip said Enter or Exit, and below the width that shows "Select" the tooltip was its whole name.
describe("the selection mode button", () => {
  it("has one name, and says whether the mode is on", () => {
    mount(0);
    const mode = screen.getByRole("button", { name: "Selection mode" });
    expect(mode).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(mode);

    expect(screen.getByRole("button", { name: "Selection mode" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("the bar under the list in selection mode", () => {
  function mountWithActions() {
    const handlers = { onSelect: jest.fn(), onDeleteSelected: jest.fn(), onInvertSelected: jest.fn(), onDuplicateSelected: jest.fn() };
    render(<EditorSidebar characters={createMockCharacters(8, 8, 8)} config={CONFIG} selectedIndex={1} batchSelection={new Set([3])} {...handlers} />);
    fireEvent.click(screen.getByTitle("Enter selection mode"));
    return { ...handlers, bar: within(screen.getByRole("toolbar", { name: "Selection actions" })) };
  }

  it("inverts, duplicates and deletes what is selected, with the page's own actions", () => {
    const { bar, onInvertSelected, onDuplicateSelected, onDeleteSelected } = mountWithActions();

    fireEvent.click(bar.getByRole("button", { name: "Invert" }));
    fireEvent.click(bar.getByRole("button", { name: "Duplicate" }));
    fireEvent.click(bar.getByRole("button", { name: "Delete" }));

    expect(onInvertSelected).toHaveBeenCalledTimes(1);
    expect(onDuplicateSelected).toHaveBeenCalledTimes(1);
    expect(onDeleteSelected).toHaveBeenCalledTimes(1);
  });

  it("is left with Done, which lets go of the batch", () => {
    const { bar, onSelect } = mountWithActions();

    fireEvent.click(bar.getByRole("button", { name: "Done" }));

    expect(screen.queryByRole("toolbar", { name: "Selection actions" })).toBeNull();
    expect(onSelect).toHaveBeenLastCalledWith(1, false, false);
  });

  it("is left with Escape", () => {
    mountWithActions();

    fireEvent.keyDown(document.body, { key: "Escape" });

    expect(screen.queryByRole("toolbar", { name: "Selection actions" })).toBeNull();
  });

  it("offers only what the page gave it an action for", () => {
    render(<EditorSidebar characters={createMockCharacters(8, 8, 8)} config={CONFIG} selectedIndex={1} batchSelection={new Set()} onSelect={jest.fn()} />);
    fireEvent.click(screen.getByTitle("Enter selection mode"));
    const bar = within(screen.getByRole("toolbar", { name: "Selection actions" }));

    expect(bar.queryByRole("button", { name: "Invert" })).toBeNull();
    expect(bar.queryByRole("button", { name: "Duplicate" })).toBeNull();
    expect(bar.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(bar.getByRole("button", { name: "Done" })).toBeInTheDocument();
  });
});

describe("the character list's columns", () => {
  it("are as many as the list's width holds, up to its most", () => {
    const realRect = Element.prototype.getBoundingClientRect;
    // The list is 600 wide; a cell of an 8-pixel character at twice its size takes 28.
    Element.prototype.getBoundingClientRect = function () {
      return { width: 600, height: 400, top: 0, left: 0, right: 600, bottom: 400, x: 0, y: 0, toJSON: () => ({}) };
    };
    try {
      const { selected, grid } = mount(2);

      expect((grid.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe("repeat(10, auto)");
      // And down a row is ten on.
      fireEvent.keyDown(grid, { key: "ArrowDown" });
      expect(selected).toEqual([12]);
    } finally {
      Element.prototype.getBoundingClientRect = realRect;
    }
  });

  it("are the least when the list has no width yet", () => {
    const { grid } = mount(2);

    expect((grid.firstElementChild as HTMLElement).style.gridTemplateColumns).toBe("repeat(8, auto)");
  });
});

