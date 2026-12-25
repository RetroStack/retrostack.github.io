/**
 * Tests for HexDataGrid's virtual scrolling.
 *
 * jsdom has no layout: `getBoundingClientRect()` is all zeros and the
 * ResizeObserver stand-in of `jest.setup.ts` never fires, so the grid falls back to its 400px
 * container height - 20 visible rows plus 5 rows of overscan. That makes the
 * numbers in these tests exact rather than approximate. jsdom does keep an
 * assigned `scrollTop`, which is what lets a scroll event and `scrollToIndex`
 * be observed at all.
 *
 * The scroller is located structurally - the grid's root element - rather
 * than by testid, so that a test run against a grid without the fix fails on
 * the behaviour it describes and not on a missing attribute.
 */

import { useState } from "react";
import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import { HexDataGrid } from "@/tools/binary-editor/views/edit/components/HexDataGrid";
import { DEFAULT_DISPLAY_SETTINGS, type ByteSelection, type Region } from "@/tools/binary-editor/lib/types";

/** 256 rows of 16 bytes: 5120px of content against a 400px container. */
const BYTE_COUNT = 4096;
const LAST_OFFSET = BYTE_COUNT - 1;
/** Where "auto" alignment lands when the last row has to come into view: 5120 - 400. */
const SCROLL_TOP_AT_END = 4720;

function ramp(length: number): Uint8Array {
  const data = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) data[i] = i % 256;
  return data;
}

/** Both the hex cell and the ASCII cell carry `data-offset`, so count rather than query one. */
function isRendered(container: HTMLElement, offset: number): boolean {
  return container.querySelectorAll(`[data-offset="${offset}"]`).length > 0;
}

function scrollerOf(container: HTMLElement): HTMLElement {
  return container.firstElementChild as HTMLElement;
}

const data = ramp(BYTE_COUNT);
const noop = () => {};

function Grid({
  cursorOffset,
  onCursorChange = noop,
  onByteEdit = noop,
}: {
  cursorOffset: number;
  onCursorChange?: (offset: number) => void;
  onByteEdit?: (offset: number, value: number) => void;
}) {
  return (
    <HexDataGrid
      data={data}
      displaySettings={DEFAULT_DISPLAY_SETTINGS}
      selection={null}
      cursorOffset={cursorOffset}
      onSelectionChange={noop}
      onCursorChange={onCursorChange}
      onByteEdit={onByteEdit}
    />
  );
}

/** Owns the cursor the way the edit page does, so keyboard navigation can move it. */
function GridWithCursor() {
  const [cursorOffset, setCursorOffset] = useState(0);
  return <Grid cursorOffset={cursorOffset} onCursorChange={setCursorOffset} />;
}

describe("HexDataGrid virtual scrolling", () => {
  it("renders only the first window of rows before any scrolling", () => {
    const { container } = render(<Grid cursorOffset={0} />);

    expect(isRendered(container, 0)).toBe(true);
    // Row 195 is far outside the 25 rows the first window covers.
    expect(isRendered(container, 3120)).toBe(false);
  });

  it("renders rows past the first window once the container scrolls", () => {
    const { container } = render(<Grid cursorOffset={0} />);

    // 4000px is row 200; with 5 rows of overscan the window becomes rows 195-225.
    fireEvent.scroll(scrollerOf(container), { target: { scrollTop: 4000 } });

    expect(isRendered(container, 3120)).toBe(true);
    expect(isRendered(container, 0)).toBe(false);
  });

  it("scrolls an externally moved cursor's row into view", () => {
    const { container, rerender } = render(<Grid cursorOffset={0} />);
    expect(scrollerOf(container).scrollTop).toBe(0);

    // The Character ROM panel moves the cursor this way when a region is selected.
    rerender(<Grid cursorOffset={LAST_OFFSET} />);

    expect(scrollerOf(container).scrollTop).toBe(SCROLL_TOP_AT_END);
    expect(isRendered(container, LAST_OFFSET)).toBe(true);
    expect(isRendered(container, 0)).toBe(false);
  });

  it("scrolls to keep the cursor visible after keyboard navigation", () => {
    const { container } = render(<GridWithCursor />);
    const scroller = scrollerOf(container);

    fireEvent.keyDown(scroller, { key: "End", ctrlKey: true });

    expect(scroller.scrollTop).toBe(SCROLL_TOP_AT_END);
    expect(isRendered(container, LAST_OFFSET)).toBe(true);
  });
});

/*
 * The grid went to the start or the end of the file on Ctrl+Home and Ctrl+End,
 * and to the start or end of the row on anything else - Cmd included, which is
 * how a Mac says it. The page's own shortcut, which takes either, then moved
 * the cursor a second time and hid the difference.
 */
describe("HexDataGrid Home and End with Ctrl or Cmd", () => {
  function at(cursorOffset: number) {
    const moves: number[] = [];
    const { container } = render(<Grid cursorOffset={cursorOffset} onCursorChange={(offset) => moves.push(offset)} />);
    return { moves, scroller: scrollerOf(container) };
  }

  it("goes to the start of the file with Cmd+Home, as with Ctrl+Home", () => {
    const mac = at(40);
    fireEvent.keyDown(mac.scroller, { key: "Home", metaKey: true });
    expect(mac.moves).toEqual([0]);
  });

  it("goes to the end of the file with Cmd+End, as with Ctrl+End", () => {
    const mac = at(40);
    fireEvent.keyDown(mac.scroller, { key: "End", metaKey: true });
    expect(mac.moves).toEqual([LAST_OFFSET]);
  });

  it("goes to the start of the row with Home alone", () => {
    const plain = at(40);
    fireEvent.keyDown(plain.scroller, { key: "Home" });
    expect(plain.moves).toEqual([40 - (40 % DEFAULT_DISPLAY_SETTINGS.bytesPerRow)]);
  });
});

/**
 * The grid reported every edit into `onByteEdit?.()`, and the edit page did not
 * pass the handler — so the optional chaining swallowed it. The input opened and
 * the cursor advanced, which made it look like editing worked, while the bytes
 * never changed and no undo entry was pushed. `onByteEdit` is required now, so
 * the omission is a compile error; these cover the runtime half.
 */
describe("HexDataGrid byte editing", () => {
  /** The `<input>` a cell swaps in while it is being edited. */
  function editorInput(container: HTMLElement): HTMLInputElement | null {
    return container.querySelector("input");
  }

  it("reports a committed byte to onByteEdit", () => {
    const onByteEdit = jest.fn();
    const { container } = render(<Grid cursorOffset={3} onByteEdit={onByteEdit} />);

    const cell = container.querySelector('[data-offset="3"]')!;
    fireEvent.doubleClick(cell);

    const input = editorInput(container);
    expect(input).not.toBeNull();

    // Two hex digits auto-commit, which is the documented gesture.
    fireEvent.change(input!, { target: { value: "AB" } });

    expect(onByteEdit).toHaveBeenCalledWith(3, 0xab);
  });

  it("enters edit mode from the keyboard as the tips overlay describes", () => {
    const onByteEdit = jest.fn();
    const { container } = render(<Grid cursorOffset={5} onByteEdit={onByteEdit} />);

    fireEvent.keyDown(scrollerOf(container), { key: "Enter" });

    const input = editorInput(container);
    expect(input).not.toBeNull();

    fireEvent.change(input!, { target: { value: "7F" } });

    expect(onByteEdit).toHaveBeenCalledWith(5, 0x7f);
  });

  it("does not report anything for a single click", () => {
    const onByteEdit = jest.fn();
    const { container } = render(<Grid cursorOffset={0} onByteEdit={onByteEdit} />);

    fireEvent.click(container.querySelector('[data-offset="2"]')!);

    // A click selects; it does not open the editor. The tips overlay used to
    // claim otherwise, which is fixed alongside this.
    expect(editorInput(container)).toBeNull();
    expect(onByteEdit).not.toHaveBeenCalled();
  });
});

/** The grid as the edit page holds it: the bytes, the cursor and the selection all move. */
function EditableGrid({ regions, rangeSelect }: { regions?: Region[]; rangeSelect?: boolean }) {
  const [bytes, setBytes] = useState(() => ramp(64));
  const [cursorOffset, setCursorOffset] = useState(0);
  const [selection, setSelection] = useState<ByteSelection | null>(null);
  return (
    <>
      <HexDataGrid
        data={bytes}
        displaySettings={DEFAULT_DISPLAY_SETTINGS}
        selection={selection}
        cursorOffset={cursorOffset}
        regions={regions}
        rangeSelect={rangeSelect}
        onSelectionChange={setSelection}
        onCursorChange={setCursorOffset}
        onByteEdit={(offset, value) =>
          setBytes((old) => {
            const next = old.slice();
            next[offset] = value;
            return next;
          })
        }
      />
      <button>Elsewhere</button>
      <output data-testid="cursor">{cursorOffset}</output>
      <output data-testid="selection">
        {selection ? `${Math.min(selection.start, selection.end)}-${Math.max(selection.start, selection.end)}` : "none"}
      </output>
    </>
  );
}

/** The hex cell for an offset: the ASCII cell carries the attribute too, and comes after it. */
const hexCellAt = (container: HTMLElement, offset: number) => container.querySelector(`[data-offset="${offset}"]`) as HTMLElement;
const cursorAt = () => Number(screen.getByTestId("cursor").textContent);

/*
 * Editing a byte from the keyboard. Enter in the cell's editor committed the
 * byte and then reached the grid as well, which opened the editor again on the
 * byte it had just left. And the editor takes the focus and is gone once it is
 * done, so after it the arrows went nowhere.
 */
describe("HexDataGrid editing from the keyboard", () => {
  const editor = (container: HTMLElement) => container.querySelector("input");

  it("commits with Enter, moves on a byte, and leaves no editor open", () => {
    const { container } = render(<EditableGrid />);
    const grid = scrollerOf(container);
    grid.focus();

    fireEvent.keyDown(grid, { key: "Enter" });
    fireEvent.change(editor(container)!, { target: { value: "A" } });
    fireEvent.keyDown(editor(container)!, { key: "Enter" });

    expect(hexCellAt(container, 0).textContent).toBe("0A");
    expect(cursorAt()).toBe(1);
    expect(editor(container)).toBeNull();
  });

  it("gives the keys back to the grid once the byte is committed", async () => {
    const { container } = render(<EditableGrid />);
    const grid = scrollerOf(container);
    grid.focus();
    fireEvent.keyDown(grid, { key: "Enter" });
    fireEvent.change(editor(container)!, { target: { value: "A" } });
    fireEvent.keyDown(editor(container)!, { key: "Enter" });

    await waitFor(() => expect(grid).toHaveFocus());
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });

    expect(cursorAt()).toBe(2);
  });

  it("gives the keys back after Escape too, with the byte as it was", async () => {
    const { container } = render(<EditableGrid />);
    const grid = scrollerOf(container);
    grid.focus();
    fireEvent.keyDown(grid, { key: "Enter" });
    fireEvent.change(editor(container)!, { target: { value: "A" } });

    fireEvent.keyDown(editor(container)!, { key: "Escape" });

    expect(editor(container)).toBeNull();
    expect(hexCellAt(container, 0).textContent).toBe("00");
    await waitFor(() => expect(grid).toHaveFocus());
  });

  it("keeps the arrows for the editor's own caret while a byte is typed", () => {
    const { container } = render(<EditableGrid />);
    const grid = scrollerOf(container);
    fireEvent.keyDown(grid, { key: "Enter" });

    fireEvent.keyDown(editor(container)!, { key: "ArrowRight" });
    fireEvent.keyDown(editor(container)!, { key: "ArrowDown" });

    expect(cursorAt()).toBe(0);
    expect(editor(container)).not.toBeNull();
  });

  it("does not take the focus from where the user went instead", async () => {
    const { container } = render(<EditableGrid />);
    fireEvent.keyDown(scrollerOf(container), { key: "Enter" });
    const elsewhere = screen.getByRole("button", { name: "Elsewhere" });

    // Leaving the editor for another control cancels the edit; the focus stays there.
    elsewhere.focus();
    fireEvent.blur(editor(container)!);

    await waitFor(() => expect(editor(container)).toBeNull());
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    expect(elsewhere).toHaveFocus();
  });
});

/*
 * A region or a search match tints its bytes, and the tint took the place of
 * the cursor's and the selection's own background: on a tinted byte neither
 * showed. A character ROM is one region from end to end, so in one the cursor
 * could not be seen anywhere.
 */
describe("HexDataGrid cursor and selection on tinted bytes", () => {
  const WHOLE: Region[] = [{ id: "r", name: "All", start: 0, end: 63, color: "#ff2a6d" } as Region];

  it("rings the cursor on a tinted byte, over the tint", () => {
    const { container } = render(<EditableGrid regions={WHOLE} />);

    const cell = hexCellAt(container, 0);
    expect(cell.style.backgroundColor).not.toBe("");
    expect(cell.className).toMatch(/\bring-2\b/);
    expect(cell.className).toMatch(/\bring-retro-cyan\b/);
    // And only the cursor.
    expect(hexCellAt(container, 1).className).not.toMatch(/\bring-/);
  });

  it("rings the selected bytes on a tint as well, more lightly than the cursor", () => {
    const { container } = render(<EditableGrid regions={WHOLE} />);
    fireEvent.click(hexCellAt(container, 2));
    fireEvent.click(hexCellAt(container, 4), { shiftKey: true });

    expect(hexCellAt(container, 3).className).toMatch(/\bring-1\b/);
    expect(hexCellAt(container, 4).className).toMatch(/\bring-2\b/);
    expect(hexCellAt(container, 5).className).not.toMatch(/\bring-/);
  });

  it("leaves bytes without a tint as they were: a background, and no ring", () => {
    const { container } = render(<EditableGrid />);

    expect(hexCellAt(container, 0).className).toMatch(/bg-retro-cyan\/40/);
    expect(hexCellAt(container, 0).className).not.toMatch(/\bring-/);
  });
});

/*
 * A range was selected with Shift and a click, or by dragging a mouse. A
 * finger has no Shift, and its drag scrolls the grid: on a phone or a tablet
 * one byte could be selected and no more. In range mode a tap does what
 * Shift and a click do.
 */
describe("HexDataGrid range mode, for a screen that is touched", () => {
  const selected = () => screen.getByTestId("selection").textContent;

  it("selects the sixteen bytes from 0x10 to 0x1F with two taps", () => {
    const { container } = render(<EditableGrid rangeSelect />);

    fireEvent.click(hexCellAt(container, 0x10));
    expect(selected()).toBe("16-16");

    fireEvent.click(hexCellAt(container, 0x1f));
    expect(selected()).toBe("16-31");
    expect(cursorAt()).toBe(0x1f);
  });

  it("moves the end with another tap, backwards past where the range began too", () => {
    const { container } = render(<EditableGrid rangeSelect />);
    fireEvent.click(hexCellAt(container, 0x10));
    fireEvent.click(hexCellAt(container, 0x1f));

    fireEvent.click(hexCellAt(container, 0x08));

    expect(selected()).toBe("8-16");
  });

  it("takes a tap in the text column as it takes one on a byte", () => {
    const { container } = render(<EditableGrid rangeSelect />);
    fireEvent.click(hexCellAt(container, 0x10));

    // The second element that carries the offset is the character in the ASCII column.
    fireEvent.click(container.querySelectorAll('[data-offset="31"]')[1] as HTMLElement);

    expect(selected()).toBe("16-31");
  });

  it("starts over with each tap out of range mode, as it always did", () => {
    const { container } = render(<EditableGrid />);

    fireEvent.click(hexCellAt(container, 0x10));
    fireEvent.click(hexCellAt(container, 0x1f));

    expect(selected()).toBe("31-31");
  });
});

describe("HexDataGrid for a keyboard and a screen reader", () => {
  it("is a grid with a name, whose active cell is the cursor's", () => {
    const { container } = render(<EditableGrid />);
    const grid = screen.getByRole("grid", { name: "Hex bytes" });
    expect(grid).toBe(scrollerOf(container));

    const active = () => document.getElementById(grid.getAttribute("aria-activedescendant")!);
    expect(active()).toBe(hexCellAt(container, 0));
    expect(active()).toHaveAttribute("role", "gridcell");
    expect(active()).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(grid, { key: "ArrowRight" });
    expect(active()).toBe(hexCellAt(container, 1));
    expect(hexCellAt(container, 0)).toHaveAttribute("aria-selected", "false");
  });

  it("shows where the focus is when it is reached by the keyboard", () => {
    const { container } = render(<EditableGrid />);

    expect(scrollerOf(container).className).toMatch(/focus-visible:ring-2/);
  });
});

