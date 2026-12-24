/**
 * Run to Cursor, and the address a line breakpoint gets when it is set.
 */
import "@/tools/ide/testing/dom-setup";
import { builtAddressOfLine, lineAddresses } from "@/tools/ide/lib/breakpoint-lines";
import { runToLine } from "@/tools/ide/lib/run-to-line";
import type { AssemblerResult } from "@/tools/ide/lib/types/assembler";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

/** A build of three instructions on lines 3, 4 and 5; line 4 is a DW after an instruction, so it has two entries. */
const built = {
  sourceMap: [
    { line: 3, address: 0x0000, size: 2 },
    { line: 4, address: 0x0002, size: 3 },
    { line: 4, address: 0x0005, size: 2 },
    { line: 5, address: 0x0007, size: 1 },
  ],
} as AssemblerResult;

const lines = () => useDebuggerStore.getState().breakpoints.map((bp) => [bp.line, bp.address]);
const runState = (state: "running" | "paused" | "stopped") => useEmulatorStore.setState({ runState: state });

beforeEach(() => {
  useDebuggerStore.setState({ breakpoints: [] });
  useEditorStore.setState({ assemblyResult: built });
  runState("paused");
});

describe("a breakpoint set on a line", () => {
  it("has the line's address in the program that is built, the first where the line made several things", () => {
    expect([...lineAddresses(built.sourceMap)]).toEqual([[3, 0], [4, 2], [5, 7]]);
    expect([builtAddressOfLine(4), builtAddressOfLine(5)]).toEqual([2, 7]);

    useDebuggerStore.getState().addBreakpointAtLine(4);
    useDebuggerStore.getState().toggleBreakpointAtLine(5);

    // With an address it is one the page sends to the machine. It had -1 until the next build.
    expect(lines()).toEqual([[4, 2], [5, 7]]);
  });

  it("has none on a line that made no code, and before anything is built", () => {
    useDebuggerStore.getState().addBreakpointAtLine(1);
    expect(lines()).toEqual([[1, -1]]);

    useEditorStore.setState({ assemblyResult: null });
    useDebuggerStore.getState().toggleBreakpointAtLine(4);
    expect(lines()).toEqual([[1, -1], [4, -1]]);
  });
});

describe("Run to Cursor", () => {
  const onRun = jest.fn();
  beforeEach(() => {
    onRun.mockClear();
    useActionsStore.setState({ onRun });
  });
  afterEach(() => {
    useActionsStore.setState({ onRun: null });
    // Let a run that never started finish, so its wait does not outlive the test.
    runState("running");
    runState("paused");
  });

  it("runs with a breakpoint on the line, and takes it away again when the machine stops", () => {
    // It used to stay, so every Run to Cursor left one more breakpoint behind.
    runToLine(4);

    expect(lines()).toEqual([[4, 2]]);
    expect(onRun).toHaveBeenCalledTimes(1);

    runState("running");
    expect(lines()).toEqual([[4, 2]]);

    runState("paused");
    expect(lines()).toEqual([]);
  });

  it("keeps its breakpoint through the moment before the run has started", () => {
    runToLine(4);

    // Something else in the store changes while the machine is still on its way to running.
    useEmulatorStore.setState({ loadedMachineId: "kim1" });

    expect(lines()).toEqual([[4, 2]]);
  });

  it("leaves a breakpoint the line already had", () => {
    useDebuggerStore.getState().addBreakpointAtLine(4);

    runToLine(4);
    runState("running");
    runState("paused");

    expect(lines()).toEqual([[4, 2]]);
    expect(onRun).toHaveBeenCalledTimes(1);
  });

  it("takes its breakpoint away once, and not again at a later stop", () => {
    runToLine(4);
    runState("running");
    runState("paused");
    useDebuggerStore.getState().addBreakpointAtLine(4);

    runState("running");
    runState("paused");

    expect(lines()).toEqual([[4, 2]]);
  });

  it("takes it away after a run that built first, which gives every line breakpoint its address again", () => {
    runToLine(4);
    useDebuggerStore.getState().resolveAddresses(lineAddresses(built.sourceMap));

    runState("running");
    runState("paused");

    expect(lines()).toEqual([]);
  });

  it("leaves a breakpoint the user put on the line after a run that never started", () => {
    // The build failed, say: nothing ran, and the wait for the stop is still there.
    const clock = jest.spyOn(Date, "now").mockReturnValueOnce(1_000).mockReturnValueOnce(2_000);
    runToLine(4);
    useDebuggerStore.getState().removeBreakpointAtLine(4);
    useDebuggerStore.getState().addBreakpointAtLine(4);
    clock.mockRestore();

    runState("running");
    runState("paused");

    expect(lines()).toEqual([[4, 2]]);
  });
});
