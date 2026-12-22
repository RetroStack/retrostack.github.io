/**
 * Tests for HexDataGrid's virtual scrolling.
 *
 * jsdom has no layout: `getBoundingClientRect()` is all zeros and the
 * ResizeObserver stub below never fires, so the grid falls back to its 400px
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
import { render, fireEvent } from "@testing-library/react";
import { HexDataGrid } from "@/tools/binary-editor/views/edit/components/HexDataGrid";
import { DEFAULT_DISPLAY_SETTINGS } from "@/tools/binary-editor/lib/types";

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

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverStub, configurable: true, writable: true });
});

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
