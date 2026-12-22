/** @jest-environment jsdom */

/**
 * A truth-table run from the panel: a row at a time, with a timer between
 * rows so the progress shows.
 *
 * The chain of timers went on after the panel that started it was gone (the
 * panel is unmounted by switching tabs), setting the sheet's inputs row
 * after row with nothing showing it; a second Run while one was going
 * started a second chain beside the first; and when a run ended the inputs
 * were left at the last row's values, which are saved with the sheet.
 */
import { act, renderHook } from "@testing-library/react";
import { useTruthTableEvaluation } from "@/tools/logic/hooks/useTruthTableEvaluation";
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { TRUTH_TABLE_BUSY, holdTruthTableInputs } from "@/tools/logic/lib/truth-table";
import type { DeviceId, Sniffer, SnifferId } from "@/tools/logic/lib/types";

const pin = (deviceId: DeviceId, pinName: string) => ({ deviceId, pinName });

/** Three Truth Table Inputs (eight rows) into an AND gate, its output sniffed; A starts high. */
function circuit() {
  const runtime = new LogicRuntime();
  const inputs = ["A", "B", "C"].map((label) => runtime.addDevice("TRUTH_TABLE_INPUT", { label }));
  const and = runtime.addDevice("AND", { inputCount: 3 });
  inputs.forEach((input, index) => runtime.addConnection(pin(input, "OUT"), pin(and, `IN${index}`)));
  runtime.setConfig(inputs[0]!, "value", true);
  const sniffers = new Map<SnifferId, Sniffer>([["S0" as SnifferId, { id: "S0" as SnifferId, target: pin(and, "Y"), name: "Y", color: "#22c55e" }]]);
  const onSetConfig = jest.fn((deviceId: DeviceId, key: string, value: boolean) => runtime.setConfig(deviceId, key, value));
  const values = () => inputs.map((input) => runtime.getConfig(input, "value"));
  return { runtime, sniffers, onSetConfig, values };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const rowsRun = (onSetConfig: jest.Mock) => onSetConfig.mock.calls.length / 3;

describe("a truth-table run", () => {
  it("fills the table and leaves the inputs as they were", () => {
    const { runtime, sniffers, onSetConfig, values } = circuit();
    const { result } = renderHook(() => useTruthTableEvaluation({ runtime, sniffers, onSetConfig }));

    act(() => result.current.startEvaluation());
    act(() => jest.runAllTimers());

    expect(result.current.evaluationState).toMatchObject({ status: "complete", results: { inputs: ["A", "B", "C"] } });
    const state = result.current.evaluationState;
    expect(state.status === "complete" && state.results.rows.map((row) => row.outputs.Y)).toEqual([false, false, false, false, false, false, false, true]);
    expect(values()).toEqual([true, false, false]);
  });

  it("stops with its panel: no row is run after the unmount, and the inputs are put back", () => {
    const { runtime, sniffers, onSetConfig, values } = circuit();
    const { result, unmount } = renderHook(() => useTruthTableEvaluation({ runtime, sniffers, onSetConfig }));
    act(() => result.current.startEvaluation());
    act(() => jest.advanceTimersByTime(0));
    act(() => jest.advanceTimersByTime(0));
    expect(result.current.evaluationState.status).toBe("running");

    unmount();
    onSetConfig.mockClear();
    jest.runAllTimers();

    expect(onSetConfig).not.toHaveBeenCalled();
    expect(values()).toEqual([true, false, false]);
  });

  it("is one run when Run is pressed again while it is going", () => {
    const { runtime, sniffers, onSetConfig } = circuit();
    const { result } = renderHook(() => useTruthTableEvaluation({ runtime, sniffers, onSetConfig }));
    act(() => result.current.startEvaluation());
    act(() => jest.advanceTimersByTime(0));
    onSetConfig.mockClear();

    act(() => result.current.startEvaluation());
    act(() => jest.runAllTimers());

    // The three inputs put back as the first run is ended, eight rows of the second, and the inputs put back at its end: no further row of the first.
    expect(onSetConfig.mock.calls.length).toBe(3 + 8 * 3 + 3);
    const state = result.current.evaluationState;
    expect(state.status === "complete" && state.results.rows).toHaveLength(8);
  });

  it("puts the inputs back when it is cancelled, and runs no more rows", () => {
    const { runtime, sniffers, onSetConfig, values } = circuit();
    const { result } = renderHook(() => useTruthTableEvaluation({ runtime, sniffers, onSetConfig }));
    act(() => result.current.startEvaluation());
    act(() => jest.advanceTimersByTime(0));
    expect(rowsRun(onSetConfig)).toBeGreaterThan(1);

    act(() => result.current.cancelEvaluation());
    onSetConfig.mockClear();
    act(() => jest.runAllTimers());

    expect(result.current.evaluationState).toEqual({ status: "idle" });
    expect(onSetConfig).not.toHaveBeenCalled();
    expect(values()).toEqual([true, false, false]);
  });

  // An agent's call runs the same table, a row to a task. Two runs at once
  // each note the inputs to put back, and the second notes a row of the first.
  it("does not start while another run has the inputs, and says so", () => {
    const { runtime, sniffers, onSetConfig, values } = circuit();
    const { result } = renderHook(() => useTruthTableEvaluation({ runtime, sniffers, onSetConfig }));
    const giveBack = holdTruthTableInputs(runtime, onSetConfig);

    act(() => result.current.startEvaluation());

    expect(result.current.evaluationState).toEqual({ status: "error", message: TRUTH_TABLE_BUSY });
    expect(rowsRun(onSetConfig)).toBe(0);

    giveBack();
    onSetConfig.mockClear();
    act(() => result.current.startEvaluation());
    act(() => jest.runAllTimers());
    expect(result.current.evaluationState.status).toBe("complete");
    expect(values()).toEqual([true, false, false]);
  });
});
