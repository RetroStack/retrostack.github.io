/** @jest-environment jsdom */

/**
 * Zoom and pan for the schematic and preview surfaces.
 *
 * The arithmetic is already tested in `zoomPanMath`; what was not tested is
 * this hook's DOM wiring — that the wheel listener is attached natively so it
 * can `preventDefault` (React's synthetic `onWheel` is passive and cannot),
 * that a two-finger touchmove is blocked from scrolling the page behind the
 * canvas, and that both listeners come off again when the surface unmounts.
 *
 * jsdom gives every element a zero-sized rect, so the container's rect is
 * stubbed: the geometry here is the whole behaviour.
 */
import { act, renderHook } from "@testing-library/react";
import { useZoomPan, ZOOM_PRESETS } from "../useZoomPan";

function setup(options: { minScale?: number; maxScale?: number; initialScale?: number } = {}) {
  const container = document.createElement("div");
  container.getBoundingClientRect = () =>
    ({ left: 20, top: 10, width: 400, height: 200, right: 420, bottom: 210, x: 20, y: 10, toJSON: () => ({}) }) as DOMRect;
  document.body.appendChild(container);

  const containerRef = { current: container };
  const view = renderHook(() => useZoomPan({ containerRef, ...options }));
  return { ...view, container };
}

function touch(clientX: number, clientY: number) {
  return { clientX, clientY };
}

function touchEvent(points: { clientX: number; clientY: number }[]) {
  return {
    preventDefault: jest.fn(),
    touches: Object.assign(points, { length: points.length }),
  } as unknown as React.TouchEvent;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("useZoomPan", () => {
  it("starts unzoomed and unpanned", () => {
    const { result } = setup();

    expect(result.current.state).toMatchObject({ scale: 1, translateX: 0, translateY: 0 });
    expect(result.current.zoomPercentage).toBe(100);
    expect(result.current.isPanning).toBe(false);
  });

  it("starts at the scale it is given", () => {
    const { result } = setup({ initialScale: 2 });

    expect(result.current.zoomPercentage).toBe(200);
  });

  it("zooms in and out by a step, about the centre of the container", () => {
    const { result } = setup();

    act(() => result.current.actions.zoomIn());
    expect(result.current.state.scale).toBeCloseTo(1.25);
    // Zooming about the centre must move the content, or the point under the
    // middle of the screen drifts away as you zoom.
    expect(result.current.state.translateX).not.toBe(0);

    act(() => result.current.actions.zoomOut());
    expect(result.current.state.scale).toBeCloseTo(1);
    expect(result.current.state.translateX).toBeCloseTo(0);
    expect(result.current.state.translateY).toBeCloseTo(0);
  });

  it("stops at the scale limits rather than running away", () => {
    const { result } = setup({ minScale: 0.5, maxScale: 2 });

    act(() => result.current.actions.zoomTo(50));
    expect(result.current.state.scale).toBe(2);

    act(() => result.current.actions.zoomTo(0.001));
    expect(result.current.state.scale).toBe(0.5);
  });

  it("goes to a preset scale", () => {
    const { result } = setup();

    for (const preset of ZOOM_PRESETS) {
      act(() => result.current.actions.zoomTo(preset));
      expect(result.current.state.scale).toBeCloseTo(preset);
    }
  });

  it("resets to where it started", () => {
    const { result } = setup({ initialScale: 1 });

    act(() => result.current.actions.zoomIn());
    act(() => result.current.handlers.onMouseDown({ button: 0, clientX: 0, clientY: 0 } as React.MouseEvent));
    act(() => result.current.handlers.onMouseMove({ clientX: 40, clientY: 30 } as React.MouseEvent));
    act(() => result.current.handlers.onMouseUp());

    act(() => result.current.actions.resetZoom());

    expect(result.current.state).toMatchObject({ scale: 1, translateX: 0, translateY: 0 });
  });

  it("pans with the left mouse button and stops on release", () => {
    const { result } = setup();

    act(() => result.current.handlers.onMouseDown({ button: 0, clientX: 100, clientY: 100 } as React.MouseEvent));
    expect(result.current.isPanning).toBe(true);

    act(() => result.current.handlers.onMouseMove({ clientX: 140, clientY: 130 } as React.MouseEvent));
    expect(result.current.state).toMatchObject({ translateX: 40, translateY: 30 });

    act(() => result.current.handlers.onMouseUp());
    expect(result.current.isPanning).toBe(false);

    act(() => result.current.handlers.onMouseMove({ clientX: 200, clientY: 200 } as React.MouseEvent));
    expect(result.current.state.translateX).toBe(40);
  });

  it("ignores the right button, which belongs to the context menu", () => {
    const { result } = setup();

    act(() => result.current.handlers.onMouseDown({ button: 2, clientX: 0, clientY: 0 } as React.MouseEvent));

    expect(result.current.isPanning).toBe(false);
  });

  it("stops panning when the pointer leaves the surface", () => {
    const { result } = setup();

    act(() => result.current.handlers.onMouseDown({ button: 0, clientX: 0, clientY: 0 } as React.MouseEvent));
    act(() => result.current.handlers.onMouseLeave());

    // A drag that continues off-canvas leaves the surface stuck to the cursor.
    expect(result.current.isPanning).toBe(false);
  });

  it("pans with one finger", () => {
    const { result } = setup();

    act(() => result.current.handlers.onTouchStart(touchEvent([touch(100, 100)])));
    act(() => result.current.handlers.onTouchMove(touchEvent([touch(120, 90)])));

    expect(result.current.state).toMatchObject({ translateX: 20, translateY: -10 });
  });

  it("zooms on a pinch and follows the midpoint", () => {
    const { result } = setup();

    act(() => result.current.handlers.onTouchStart(touchEvent([touch(180, 100), touch(220, 100)])));
    act(() => result.current.handlers.onTouchMove(touchEvent([touch(160, 100), touch(240, 100)])));

    // Fingers moved from 40px apart to 80px: twice the scale.
    expect(result.current.state.scale).toBeCloseTo(2);
  });

  it("forgets the gesture when the fingers come off", () => {
    const { result } = setup();

    act(() => result.current.handlers.onTouchStart(touchEvent([touch(180, 100), touch(220, 100)])));
    act(() => result.current.handlers.onTouchEnd());
    act(() => result.current.handlers.onTouchMove(touchEvent([touch(100, 100), touch(300, 100)])));

    // A stale pinch distance would make the next touch jump the zoom.
    expect(result.current.state.scale).toBe(1);
  });

  it("zooms towards the cursor on a wheel, and stops the page scrolling", () => {
    const { result, container } = setup();

    const event = new WheelEvent("wheel", { deltaY: -100, clientX: 220, clientY: 110, cancelable: true });
    act(() => {
      container.dispatchEvent(event);
    });

    expect(result.current.state.scale).toBeGreaterThan(1);
    // React's synthetic onWheel is passive and could not have done this.
    expect(event.defaultPrevented).toBe(true);

    const out = new WheelEvent("wheel", { deltaY: 100, clientX: 220, clientY: 110, cancelable: true });
    act(() => {
      container.dispatchEvent(out);
    });
    expect(result.current.state.scale).toBeCloseTo(1);
  });

  /*
   * A wheel event with no vertical part - a sideways swipe on a trackpad, or
   * Shift held with a mouse wheel - has deltaY 0, and "not greater than zero"
   * was read as "zoom in": every such event zoomed in one step.
   */
  describe("a sideways wheel", () => {
    const wheel = (init: WheelEventInit) => new WheelEvent("wheel", { clientX: 220, clientY: 110, cancelable: true, ...init });

    it("moves the view sideways and leaves the zoom alone", () => {
      const { result, container } = setup();
      const before = result.current.state;

      const event = wheel({ deltaX: 50, deltaY: 0 });
      act(() => {
        container.dispatchEvent(event);
      });

      expect(result.current.state.scale).toBe(before.scale);
      expect(result.current.state.translateX).toBe(before.translateX - 50);
      expect(result.current.state.translateY).toBe(before.translateY);
      // Still the canvas's own: a sideways swipe must not take the browser back a page.
      expect(event.defaultPrevented).toBe(true);

      act(() => {
        container.dispatchEvent(wheel({ deltaX: -30, deltaY: 0 }));
      });
      expect(result.current.state.translateX).toBe(before.translateX - 20);
    });

    it("is a sideways one when it is more sideways than not", () => {
      const { result, container } = setup();

      act(() => {
        container.dispatchEvent(wheel({ deltaX: 50, deltaY: 5 }));
      });

      expect(result.current.state.scale).toBe(1);
      expect(result.current.state.translateX).toBe(-50);
    });

    it("leaves a wheel that is more up-and-down to zoom, as before", () => {
      const { result, container } = setup();

      act(() => {
        container.dispatchEvent(wheel({ deltaX: 5, deltaY: -100 }));
      });

      expect(result.current.state.scale).toBeGreaterThan(1);
    });
  });

  it("blocks a two-finger touchmove from scrolling the page behind the canvas", () => {
    const { container } = setup();

    const twoFingers = new Event("touchmove", { cancelable: true }) as Event & { touches: unknown };
    Object.defineProperty(twoFingers, "touches", { value: { length: 2 } });
    container.dispatchEvent(twoFingers);
    expect(twoFingers.defaultPrevented).toBe(true);

    const oneFinger = new Event("touchmove", { cancelable: true });
    Object.defineProperty(oneFinger, "touches", { value: { length: 1 } });
    container.dispatchEvent(oneFinger);
    // A single finger still has to be able to scroll the page around the tool.
    expect(oneFinger.defaultPrevented).toBe(false);
  });

  it("takes its listeners off the container when the surface unmounts", () => {
    const { container, unmount, result } = setup();

    unmount();

    const event = new WheelEvent("wheel", { deltaY: -100, cancelable: true });
    container.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(result.current.state.scale).toBe(1);
  });

  it("fits content to the viewport, and resets when there is nothing to fit", () => {
    const { result } = setup();

    act(() => result.current.actions.fitToView(800, 400));
    // 200px tall viewport, 40px of fit padding on each side: 120/400.
    expect(result.current.state.scale).toBeCloseTo(0.3);
    expect(result.current.state.translateX).toBeCloseTo(200 - 400 * 0.3);

    act(() => result.current.actions.fitToContent({ minX: 0, minY: 0, maxX: 0, maxY: 0 }));
    expect(result.current.state).toMatchObject({ scale: 1, translateX: 0, translateY: 0 });
  });

  it("centres on a content point", () => {
    const { result } = setup();

    act(() => result.current.actions.centerOn(100, 50));

    // Container is 400×200, so its centre is (200, 100).
    expect(result.current.state).toMatchObject({ translateX: 100, translateY: 50 });
  });

  it("converts between screen and content coordinates, both ways", () => {
    const { result } = setup();

    act(() => result.current.actions.zoomTo(2));
    act(() => result.current.actions.centerOn(0, 0));

    const point = result.current.screenToSvg(220, 110);
    const back = result.current.svgToScreen(point.x, point.y);

    expect(back.x).toBeCloseTo(220);
    expect(back.y).toBeCloseTo(110);
  });

  it("passes coordinates straight through when there is no container yet", () => {
    const containerRef = { current: null };
    const { result } = renderHook(() => useZoomPan({ containerRef }));

    // First render before the ref attaches: the surface must not throw.
    expect(result.current.screenToSvg(30, 40)).toEqual({ x: 30, y: 40 });
    expect(result.current.svgToScreen(30, 40)).toEqual({ x: 30, y: 40 });
    act(() => result.current.actions.zoomIn());
    act(() => result.current.actions.centerOn(1, 1));
    act(() => result.current.actions.fitToView(10, 10));
    expect(result.current.state.scale).toBe(1);
  });
});
