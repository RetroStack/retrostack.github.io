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

  describe("Run", () => {
    /** A sheet input wired straight to a sheet output, and a script that raises it at tick 2. */
    function scripted() {
      const input = runtime.addDevice("SHEET_INPUT", { label: "A" });
      const output = runtime.addDevice("SHEET_OUTPUT", { label: "Y" });
      runtime.addConnection({ deviceId: input, pinName: "OUT" }, { deviceId: output, pinName: "IN" });
      const view = renderHook(() => useSheetTest({ runtime }));
      act(() => view.result.current.addTestRow());
      act(() => view.result.current.addTestRow());
      act(() => view.result.current.updateTestRowTick(1, 2));
      act(() => view.result.current.updateTestRow(1, "A", true));
      expect(view.result.current.testScript).toEqual([
        { tick: 0, inputs: { A: false } },
        { tick: 2, inputs: { A: true } },
      ]);
      return { ...view, output };
    }
    /** Lets the interval fire `times`, with a render after each as in the page. */
    const ticks = (times: number) => {
      for (let i = 0; i < times; i++) act(() => jest.advanceTimersByTime(100));
    };

    it("goes through the script a tick at a time and stops by itself once it is done", () => {
      // The interval kept the step of the render in which Run was pressed, and
      // that step worked out the next tick from the tick of that render: every
      // call was tick 0 again. The first row was applied for ever, the panel
      // read "Tick: 0", and the run never ended.
      const { result, output } = scripted();

      act(() => result.current.runTest());
      ticks(3);

      expect(result.current.currentTestTick).toBe(2);
      expect(runtime.getSheetOutputValue(output)).toBe(true);
      expect(result.current.isRunning).toBe(true);

      // Four ticks more for the circuit to settle, and the run is over.
      ticks(10);

      expect(result.current.currentTestTick).toBe(6);
      expect(result.current.isRunning).toBe(false);
      expect(jest.getTimerCount()).toBe(0);
      // Each change of the output once, at the tick it happened: driven low by the first row, raised by the second.
      expect(result.current.outputLog.map(({ tick, outputLabel, oldValue, newValue }) => ({ tick, outputLabel, oldValue, newValue }))).toEqual([
        { tick: 0, outputLabel: "Y", oldValue: null, newValue: false },
        { tick: 2, outputLabel: "Y", oldValue: false, newValue: true },
      ]);
    });

    it("advances even when several ticks fire before the page has rendered again", () => {
      // A throttled tab delivers its timers in a burst.
      const { result } = scripted();

      act(() => result.current.runTest());
      act(() => jest.advanceTimersByTime(300));

      expect(result.current.currentTestTick).toBe(2);
    });

    it("follows a row that is edited while it runs", () => {
      const { result, output } = scripted();

      act(() => result.current.runTest());
      ticks(1);
      act(() => result.current.updateTestRow(1, "A", false));
      ticks(2);

      expect(result.current.currentTestTick).toBe(2);
      expect(runtime.getSheetOutputValue(output)).toBe(false);
    });

    it("starts again from the first tick after Reset", () => {
      const { result } = scripted();
      act(() => result.current.runTest());
      ticks(3);

      act(() => result.current.resetTest());
      expect(result.current.currentTestTick).toBe(-1);
      act(() => result.current.stepTest());

      expect(result.current.currentTestTick).toBe(0);
    });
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
