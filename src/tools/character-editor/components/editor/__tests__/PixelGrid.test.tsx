/**
 * Touch on the pixel grid, where there is more than one finger or the touch is
 * taken away.
 *
 * Two fingers are a pinch, which zooms. The grid read the first finger alone,
 * so a pinch drew along it. And a touch the system cancels (a call coming in,
 * a gesture of its own) sends `touchcancel` and no `touchend`: the stroke was
 * never ended, the editor's undo batch stayed open, and every edit after it
 * joined the same undo step.
 */
import { fireEvent, render } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { PixelGrid } from "../PixelGrid";

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

const SCALE = 10;
const BLANK = Array.from({ length: 8 }, () => new Array<boolean>(8).fill(false));

function mount() {
  const onPixelClick = jest.fn();
  const onPixelDrag = jest.fn();
  const onDragEnd = jest.fn();
  const { container } = render(
    <PixelGrid pixels={BLANK} scale={SCALE} showGrid={false} interactive onPixelClick={onPixelClick} onPixelDrag={onPixelDrag} onDragEnd={onDragEnd} />,
  );
  const canvas = container.querySelector("canvas")!;
  // jsdom lays nothing out: the canvas is where it is drawn, one unit to the pixel.
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: canvas.width, bottom: canvas.height, width: canvas.width, height: canvas.height, x: 0, y: 0, toJSON: () => ({}) });
  return { canvas, onPixelClick, onPixelDrag, onDragEnd };
}

/** A finger on the middle of a pixel. */
const finger = (row: number, col: number) => ({ clientX: col * SCALE + SCALE / 2, clientY: row * SCALE + SCALE / 2 });

describe("touch on the pixel grid", () => {
  it("draws along one finger and ends the stroke when it lifts", () => {
    const { canvas, onPixelClick, onPixelDrag, onDragEnd } = mount();

    fireEvent.touchStart(canvas, { touches: [finger(1, 1)] });
    fireEvent.touchMove(canvas, { touches: [finger(1, 2)] });
    fireEvent.touchEnd(canvas, { touches: [] });

    expect(onPixelClick.mock.calls).toEqual([[1, 1]]);
    expect(onPixelDrag.mock.calls).toEqual([[1, 2]]);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it("ends the stroke when a second finger comes down, and draws nothing while there are two", () => {
    const { canvas, onPixelClick, onPixelDrag, onDragEnd } = mount();
    fireEvent.touchStart(canvas, { touches: [finger(1, 1)] });

    fireEvent.touchStart(canvas, { touches: [finger(1, 1), finger(6, 6)] });
    expect(onDragEnd).toHaveBeenCalledTimes(1);

    fireEvent.touchMove(canvas, { touches: [finger(2, 2), finger(5, 5)] });
    fireEvent.touchMove(canvas, { touches: [finger(3, 3), finger(4, 4)] });

    expect(onPixelClick.mock.calls).toEqual([[1, 1]]);
    expect(onPixelDrag).not.toHaveBeenCalled();
  });

  it("starts nothing when two fingers come down together", () => {
    const { canvas, onPixelClick, onPixelDrag, onDragEnd } = mount();

    fireEvent.touchStart(canvas, { touches: [finger(1, 1), finger(6, 6)] });
    fireEvent.touchMove(canvas, { touches: [finger(2, 2), finger(5, 5)] });

    expect(onPixelClick).not.toHaveBeenCalled();
    expect(onPixelDrag).not.toHaveBeenCalled();
    expect(onDragEnd).not.toHaveBeenCalled();
  });

  it("keeps the page from taking a pinch on the grid for its own zoom", () => {
    const { canvas } = mount();

    const notCancelled = fireEvent.touchStart(canvas, { touches: [finger(1, 1), finger(6, 6)] });

    expect(notCancelled).toBe(false);
  });

  it("ends the stroke when the touch is cancelled, once", () => {
    const { canvas, onDragEnd } = mount();
    fireEvent.touchStart(canvas, { touches: [finger(1, 1)] });

    fireEvent.touchCancel(canvas, { touches: [] });
    expect(onDragEnd).toHaveBeenCalledTimes(1);

    // And the grid is ready for the next stroke, which ends as any other.
    fireEvent.touchStart(canvas, { touches: [finger(2, 2)] });
    fireEvent.touchEnd(canvas, { touches: [] });
    expect(onDragEnd).toHaveBeenCalledTimes(2);
  });
});
