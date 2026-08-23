/** @jest-environment jsdom */
import { act, render, renderHook } from "@testing-library/react";
import { useLogicRuntime, type UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";
import type { RuntimeStatusStore } from "@/tools/logic/lib/runtime-status-store";

const TICKS = 10;

function stepTimes(api: UseLogicRuntimeReturn, times: number) {
  for (let i = 0; i < times; i++) {
    act(() => {
      api.step();
    });
  }
}

describe("useLogicRuntime", () => {
  it("keeps the same API object across ten ticks", () => {
    const { result } = renderHook(() => useLogicRuntime());
    const api = result.current;

    stepTimes(api, TICKS);

    expect(result.current).toBe(api);
    expect(api.runtime.getTickCount()).toBe(TICKS);
  });

  it("notifies a status subscriber once per tick with the new tick count", () => {
    const { result } = renderHook(() => useLogicRuntime());
    const api = result.current;
    const seen: number[] = [];
    api.status.subscribe(() => seen.push(api.status.getSnapshot().tickCount));

    stepTimes(api, TICKS);

    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("renders the component that owns the runtime once while only the status subscriber re-renders", () => {
    let ownerRenders = 0;
    let displayRenders = 0;
    let api: UseLogicRuntimeReturn | null = null;

    function TickDisplay({ store }: { store: RuntimeStatusStore }) {
      displayRenders++;
      const tickCount = useRuntimeStatus(store, (s) => s.tickCount);
      return <span data-testid="tick">{tickCount}</span>;
    }

    function Owner() {
      ownerRenders++;
      api = useLogicRuntime();
      return <TickDisplay store={api.status} />;
    }

    const { getByTestId } = render(<Owner />);
    expect(ownerRenders).toBe(1);
    expect(displayRenders).toBe(1);

    stepTimes(api!, TICKS);

    expect(ownerRenders).toBe(1);
    expect(displayRenders).toBe(1 + TICKS);
    expect(getByTestId("tick").textContent).toBe(String(TICKS));
  });

  it("keeps the API identity and bumps configVersion on load and clear", () => {
    const { result } = renderHook(() => useLogicRuntime());
    const api = result.current;
    const serialized = api.runtime.serialize();

    act(() => {
      api.loadRuntime(serialized);
    });
    expect(result.current).toBe(api);
    expect(api.status.getSnapshot().configVersion).toBe(1);

    act(() => {
      api.clearRuntime();
    });
    expect(result.current).toBe(api);
    expect(api.status.getSnapshot().configVersion).toBe(2);
  });

  it("publishes run state, step mode and interval through the store and ticks on its timer", () => {
    jest.useFakeTimers();
    try {
      const { result } = renderHook(() => useLogicRuntime(undefined, { tickInterval: 10 }));
      const api = result.current;

      act(() => {
        api.start();
      });
      expect(api.status.getSnapshot().isRunning).toBe(true);

      act(() => {
        jest.advanceTimersByTime(55);
      });
      expect(api.status.getSnapshot().tickCount).toBe(5);

      act(() => {
        api.setTickInterval(100);
      });
      expect(api.status.getSnapshot().tickInterval).toBe(100);

      act(() => {
        api.stop();
      });
      expect(api.status.getSnapshot().isRunning).toBe(false);
      const stoppedAt = api.status.getSnapshot().tickCount;

      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(api.status.getSnapshot().tickCount).toBe(stoppedAt);

      act(() => {
        api.setStepMode(true);
      });
      expect(api.status.getSnapshot().isStepMode).toBe(true);
      expect(result.current).toBe(api);
    } finally {
      jest.useRealTimers();
    }
  });
});
