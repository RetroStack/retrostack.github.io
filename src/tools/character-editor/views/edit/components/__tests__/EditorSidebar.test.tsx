/**
 * The arrow keys in the editor's character list.
 *
 * The list is a grid, and its own navigation moves by a column or a row. The
 * sidebar around it handled the same keys again as "next" and "previous", so
 * ArrowDown in a grid of eight columns asked for the character eight on and
 * then for the one after the old selection, and the second answer stood.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacters } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { EditorSidebar } from "../EditorSidebar";

const CONFIG: CharacterSetConfig = { width: 8, height: 8, padding: "right", bitDirection: "msb" };

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverStub, configurable: true, writable: true });
});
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

