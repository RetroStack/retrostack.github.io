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

function Grid({ cursorOffset, onCursorChange = noop }: { cursorOffset: number; onCursorChange?: (offset: number) => void }) {
  return (
    <HexDataGrid
      data={data}
      displaySettings={DEFAULT_DISPLAY_SETTINGS}
      selection={null}
      cursorOffset={cursorOffset}
      onSelectionChange={noop}
      onCursorChange={onCursorChange}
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
