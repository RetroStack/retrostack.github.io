/** @jest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { useSheetTest } from "@/tools/logic/hooks/useSheetTest";

describe("useSheetTest", () => {
  // One runtime per test, created outside the render callback: the hook's
  // sheet-device refresh is keyed on the runtime identity, as in the app.
  let runtime: LogicRuntime;

  beforeEach(() => {
    jest.useFakeTimers();
    runtime = new LogicRuntime();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("leaves one interval when runTest is called twice before a re-render", () => {
    const { result } = renderHook(() => useSheetTest({ runtime }));

    act(() => {
      // Both calls happen inside one act, so the second one sees the same
      // stale isRunning state the first did.
      result.current.runTest();
      result.current.runTest();
    });

    expect(result.current.isRunning).toBe(true);
    expect(jest.getTimerCount()).toBe(1);
  });

  it("stops the interval on stopTest and can run again afterwards", () => {
    const { result } = renderHook(() => useSheetTest({ runtime }));

    act(() => {
      result.current.runTest();
    });
    act(() => {
      result.current.stopTest();
    });
    expect(result.current.isRunning).toBe(false);
    expect(jest.getTimerCount()).toBe(0);

    act(() => {
      result.current.runTest();
    });
    expect(result.current.isRunning).toBe(true);
    expect(jest.getTimerCount()).toBe(1);
  });

  it("clears the interval on unmount", () => {
    const { result, unmount } = renderHook(() => useSheetTest({ runtime }));

    act(() => {
      result.current.runTest();
    });
    expect(jest.getTimerCount()).toBe(1);

    unmount();

    expect(jest.getTimerCount()).toBe(0);
  });
});
