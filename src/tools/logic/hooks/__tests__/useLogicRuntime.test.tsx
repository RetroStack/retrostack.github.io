import { act, render, renderHook } from "@testing-library/react";
import { useLogicRuntime, type UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";
import type { RuntimeStatusStore } from "@/tools/logic/lib/runtime-status-store";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";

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

  it("at interval 0 ticks once at once, keeps ticking on zero-delay timers, and stops when told", () => {
    jest.useFakeTimers();
    try {
      const { result } = renderHook(() => useLogicRuntime(undefined, { tickInterval: 0 }));
      const api = result.current;

      act(() => {
        api.start();
      });
      // Maximum speed has no interval to wait for: the first tick is synchronous.
      expect(api.status.getSnapshot().tickCount).toBe(1);

      act(() => {
        jest.advanceTimersByTime(5);
      });
      // Each tick schedules the next, so the loop is still going five turns later.
      const running = api.status.getSnapshot().tickCount;
      expect(running).toBeGreaterThanOrEqual(6);

      act(() => {
        api.stop();
      });
      act(() => {
        jest.advanceTimersByTime(50);
      });
      expect(api.status.getSnapshot().tickCount).toBe(running);
      expect(api.status.getSnapshot().isRunning).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});

/*
 * The Breakpoint device was described as a breakpoint that triggers on a
 * condition, and nothing paused on it. A free run now stops when one's
 * condition becomes true, once the editor has armed them (Debug mode).
 */
describe("a free run and the sheet's breakpoints", () => {
  /** A toggle, low, into a breakpoint, run at a tick every 10 ms. */
  function running({ armed = true, edgeMode = "level" }: { armed?: boolean; edgeMode?: "level" | "edge" } = {}) {
    const circuit = new LogicRuntime();
    const toggle = circuit.addDevice("VALUE_TOGGLE");
    // Low first: a toggle starts on the first of its values.
    circuit.setConfig(toggle, "enabledValues", [false, true]);
    const breakpoint = circuit.addDevice("BREAKPOINT");
    circuit.setConfig(breakpoint, "edgeMode", edgeMode);
    circuit.addConnection({ deviceId: toggle, pinName: "OUT" }, { deviceId: breakpoint, pinName: "COND" });
    const onBreakpoint = jest.fn();
    const { result } = renderHook(() => useLogicRuntime(circuit.serialize(), { tickInterval: 10, onBreakpoint }));
    const api = result.current;
    const status = () => api.status.getSnapshot();
    const pass = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
    const flip = () => act(() => api.triggerClick(toggle));
    /** As Play does. */
    const play = () =>
      act(() => {
        api.setStepMode(false);
        api.start();
      });
    act(() => api.setBreakOnBreakpoints(armed));
    play();
    pass(35);
    return { api, toggle, breakpoint, onBreakpoint, status, pass, flip, play };
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("stops, goes back to stepping and says which, when a breakpoint's condition becomes true", () => {
    const { breakpoint, onBreakpoint, status, pass, flip } = running();
    expect(status()).toMatchObject({ isRunning: true, isStepMode: false, stoppedAt: [] });

    flip();
    pass(25);

    expect(status()).toMatchObject({ isRunning: false, isStepMode: true, stoppedAt: [breakpoint] });
    expect(onBreakpoint).toHaveBeenCalledTimes(1);
    expect(onBreakpoint).toHaveBeenCalledWith([breakpoint]);
    // And stays stopped.
    const at = status().tickCount;
    pass(500);
    expect(status().tickCount).toBe(at);
  });

  it("runs on from a breakpoint whose condition still holds, and stops at it again when it has gone and come back", () => {
    const { onBreakpoint, status, pass, flip, play } = running();
    flip();
    pass(25);
    const stopped = status().tickCount;

    // Play, with the condition as it was: the run is not stopped where it stands.
    play();
    pass(55);
    expect(status()).toMatchObject({ isRunning: true, isStepMode: false, stoppedAt: [] });
    expect(status().tickCount).toBeGreaterThan(stopped + 3);

    flip();
    pass(25);
    expect(status().isRunning).toBe(true);
    flip();
    pass(25);

    expect(status()).toMatchObject({ isRunning: false, isStepMode: true });
    expect(onBreakpoint).toHaveBeenCalledTimes(2);
  });

  it("stops at the rising edge of an edge breakpoint", () => {
    const { breakpoint, status, pass, flip } = running({ edgeMode: "edge" });

    flip();
    pass(25);

    expect(status()).toMatchObject({ isRunning: false, stoppedAt: [breakpoint] });
  });

  it("runs through a breakpoint while they are not armed: Run mode", () => {
    const { onBreakpoint, status, pass, flip } = running({ armed: false });

    flip();
    pass(55);

    expect(status()).toMatchObject({ isRunning: true, isStepMode: false, stoppedAt: [] });
    expect(onBreakpoint).not.toHaveBeenCalled();
  });

  it("no longer names the breakpoint once the circuit is stepped or reset", () => {
    const first = running();
    first.flip();
    first.pass(25);
    act(() => first.api.step());
    expect(first.status().stoppedAt).toEqual([]);

    const second = running();
    second.flip();
    second.pass(25);
    act(() => second.api.reset());
    expect(second.status().stoppedAt).toEqual([]);
  });
});
