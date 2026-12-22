/**
 * Tests for usePinchZoom hook
 */
import { renderHook, act } from "@testing-library/react";
import { usePinchZoom } from "../usePinchZoom";

// Helper to create mock touch events
function createTouchEvent(touches: Array<{ clientX: number; clientY: number }>): React.TouchEvent {
  return {
    touches: touches as unknown as React.TouchList,
    changedTouches: touches as unknown as React.TouchList,
    preventDefault: jest.fn(),
  } as unknown as React.TouchEvent;
}

describe("usePinchZoom", () => {
  it("should return initial state", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 20,
        onZoomChange,
      })
    );

    expect(result.current.isPinching).toBe(false);
    expect(result.current.handlers).toHaveProperty("onTouchStart");
    expect(result.current.handlers).toHaveProperty("onTouchMove");
    expect(result.current.handlers).toHaveProperty("onTouchEnd");
    expect(result.current.containerRef).toBeDefined();
  });

  it("should start pinching on two-finger touch", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 20,
        onZoomChange,
      })
    );

    const touchEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 100, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchStart(touchEvent);
    });

    expect(result.current.isPinching).toBe(true);
    expect(touchEvent.preventDefault).toHaveBeenCalled();
  });

  it("should not start pinching on single touch", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 20,
        onZoomChange,
      })
    );

    const touchEvent = createTouchEvent([{ clientX: 0, clientY: 0 }]);

    act(() => {
      result.current.handlers.onTouchStart(touchEvent);
    });

    expect(result.current.isPinching).toBe(false);
  });

  it("should zoom in when pinch expands", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 20,
        minZoom: 8,
        maxZoom: 100,
        onZoomChange,
        sensitivity: 20,
      })
    );

    // Start pinch with distance of 100px
    const startEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 100, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchStart(startEvent);
    });

    // Move fingers apart to distance of 150px (zoom in)
    const moveEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 150, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchMove(moveEvent);
    });

    // Delta of 50px / sensitivity of 20 = 2.5, rounded to 3
    expect(onZoomChange).toHaveBeenCalledWith(23);
  });

  it("should zoom out when pinch contracts", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 20,
        minZoom: 8,
        maxZoom: 100,
        onZoomChange,
        sensitivity: 20,
      })
    );

    // Start pinch with distance of 100px
    const startEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 100, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchStart(startEvent);
    });

    // Move fingers closer to distance of 50px (zoom out)
    const moveEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 50, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchMove(moveEvent);
    });

    // Delta of -50px / sensitivity of 20 = -2.5, so 17.5, rounded to 18
    expect(onZoomChange).toHaveBeenCalledWith(18);
  });

  it("should respect minZoom limit", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 10,
        minZoom: 8,
        maxZoom: 100,
        onZoomChange,
        sensitivity: 5,
      })
    );

    // Start pinch
    const startEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 100, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchStart(startEvent);
    });

    // Move fingers closer significantly (would result in zoom < minZoom)
    const moveEvent = createTouchEvent([
      { clientX: 40, clientY: 0 },
      { clientX: 60, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchMove(moveEvent);
    });

    // Should be clamped to minZoom
    expect(onZoomChange).toHaveBeenCalledWith(8);
  });

  it("should respect maxZoom limit", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 95,
        minZoom: 8,
        maxZoom: 100,
        onZoomChange,
        sensitivity: 5,
      })
    );

    // Start pinch
    const startEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 50, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchStart(startEvent);
    });

    // Move fingers apart significantly (would result in zoom > maxZoom)
    const moveEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 200, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchMove(moveEvent);
    });

    // Should be clamped to maxZoom
    expect(onZoomChange).toHaveBeenCalledWith(100);
  });

  it("should stop pinching on touch end", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 20,
        onZoomChange,
      })
    );

    // Start pinch
    const startEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 100, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchStart(startEvent);
    });

    expect(result.current.isPinching).toBe(true);

    // End pinch
    const endEvent = createTouchEvent([]);

    act(() => {
      result.current.handlers.onTouchEnd(endEvent);
    });

    expect(result.current.isPinching).toBe(false);
  });

  // A pinch the system takes away ends with a cancel. Unhandled, the canvas
  // stayed in its pinching state, with the last distance between the fingers
  // kept for the next gesture to be measured against.
  it("stops pinching when the system takes the touch away", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() => usePinchZoom({ zoom: 20, onZoomChange }));
    act(() => {
      result.current.handlers.onTouchStart(
        createTouchEvent([
          { clientX: 0, clientY: 0 },
          { clientX: 100, clientY: 0 },
        ]),
      );
    });
    expect(result.current.isPinching).toBe(true);

    act(() => {
      result.current.handlers.onTouchCancel();
    });

    expect(result.current.isPinching).toBe(false);

    // A move after it measures nothing against the pinch that was cancelled.
    act(() => {
      result.current.handlers.onTouchMove(
        createTouchEvent([
          { clientX: 0, clientY: 0 },
          { clientX: 300, clientY: 0 },
        ]),
      );
    });
    expect(onZoomChange).not.toHaveBeenCalled();
  });

  it("should not snap to integer when disabled", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 20,
        minZoom: 8,
        maxZoom: 100,
        onZoomChange,
        sensitivity: 20,
        snapToInteger: false,
      })
    );

    // Start pinch
    const startEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 100, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchStart(startEvent);
    });

    // Move fingers
    const moveEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 125, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchMove(moveEvent);
    });

    // Should get exact value, not rounded
    expect(onZoomChange).toHaveBeenCalledWith(21.25);
  });

  it("should use custom minZoomDelta", () => {
    const onZoomChange = jest.fn();
    const { result } = renderHook(() =>
      usePinchZoom({
        zoom: 20,
        onZoomChange,
        sensitivity: 50,
        minZoomDelta: 2,
      })
    );

    // Start pinch
    const startEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 100, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchStart(startEvent);
    });

    // Small movement that doesn't meet minZoomDelta threshold
    const smallMoveEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 110, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchMove(smallMoveEvent);
    });

    // Should not call onZoomChange because delta < minZoomDelta
    expect(onZoomChange).not.toHaveBeenCalled();

    // Larger movement that meets threshold
    const largeMoveEvent = createTouchEvent([
      { clientX: 0, clientY: 0 },
      { clientX: 200, clientY: 0 },
    ]);

    act(() => {
      result.current.handlers.onTouchMove(largeMoveEvent);
    });

    // Should call onZoomChange now
    expect(onZoomChange).toHaveBeenCalled();
  });
});
