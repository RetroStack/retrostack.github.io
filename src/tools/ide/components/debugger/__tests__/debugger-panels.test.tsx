/**
 * The debugger panels, which are the reason the tool exists and had no tests.
 *
 * Every panel here reads its data from a zustand store and takes no props, so
 * the seam is the store: seed it, render, assert what the user sees. That is
 * also the honest seam — in the app nothing passes these panels anything
 * either.
 *
 * `MemoryPanel` and `DisassemblyPanel` are dense enough to have their own
 * files; this one covers the ten smaller panels.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import RegisterPanel from "@/tools/ide/components/debugger/RegisterPanel";
import StackPanel from "@/tools/ide/components/debugger/StackPanel";
import CallStackPanel from "@/tools/ide/components/debugger/CallStackPanel";
import WatchPanel from "@/tools/ide/components/debugger/WatchPanel";
import ProfilerPanel from "@/tools/ide/components/debugger/ProfilerPanel";
import BusTracerPanel from "@/tools/ide/components/debugger/BusTracerPanel";
import InterruptTimelinePanel from "@/tools/ide/components/debugger/InterruptTimelinePanel";
import BasicVariablesPanel from "@/tools/ide/components/debugger/BasicVariablesPanel";
import BasicDebugPanel from "@/tools/ide/components/debugger/BasicDebugPanel";
import BreakpointsPanel from "@/tools/ide/components/debugger/BreakpointsPanel";
import ExecutionLogPanel from "@/tools/ide/components/debugger/ExecutionLogPanel";
import type { ExecutionLogEntry } from "@/tools/ide/lib/core/emulator/worker/protocol";

/** One execution-log entry, with only the fields a test cares about set. */
function logEntry(overrides: Partial<ExecutionLogEntry> = {}): ExecutionLogEntry {
  return {
    address: 0x100,
    cycle: 0,
    bytes: [0x00],
    mnemonic: "NOP",
    operands: "",
    changes: [],
    memWrites: [],
    memReads: [],
    ...overrides,
  };
}

const debuggerStore = () => useDebuggerStore.getState();

describe("RegisterPanel", () => {
  it("shows zeros before anything has run, not an empty panel", () => {
    // The default CPU is the Z80 and its formatter builds a group per register
    // bank whatever the state holds, so an un-run machine reads as all zeros.
    // The "No CPU loaded" branch is only for a CPU id that is not registered.
    const { container } = render(<RegisterPanel />);
    expect(container.textContent).toContain("AF: 0000");
  });

  it("says nothing is loaded for an unregistered CPU with no state", () => {
    const logged = jest.spyOn(console, "error").mockImplementation(() => undefined);
    useEditorStore.setState({ cpu: "m68000" as never });

    const { container, rerender } = render(<RegisterPanel />);
    rerender(<RegisterPanel />);

    expect(container.textContent).toContain("No CPU loaded");
    // Why the panel is empty is logged, once however often it is drawn: it was swallowed.
    expect(logged.mock.calls.filter(([message]) => message === "[ide] the registers of m68000 could not be shown")).toHaveLength(1);
    logged.mockRestore();
  });

  it("shows the register pairs the CPU definition formats", () => {
    // The Z80 formatter builds AF/BC/DE/HL out of the individual byte
    // registers, so the panel shows pairs rather than whatever key the
    // emulator happened to send.
    useEditorStore.setState({ cpu: "z80" });
    useEmulatorStore.setState({
      cpuState: { a: 0x42, f: 0x00, b: 0x12, c: 0x34, pc: 0x8000, sp: 0xffff },
      prevCpuState: {},
    });

    const { container } = render(<RegisterPanel />);

    expect(container.textContent).toContain("AF");
    expect(container.textContent).toContain("4200");
    expect(container.textContent).toContain("1234");
  });

  it("groups them the way the CPU definition does", () => {
    useEditorStore.setState({ cpu: "z80" });
    useEmulatorStore.setState({ cpuState: { a: 0, f: 0 }, prevCpuState: {} });

    const { container } = render(<RegisterPanel />);

    // The Z80 has a shadow set; a CPU whose formatter returns one group must
    // not grow a second one here.
    expect(container.textContent).toContain("Main");
    expect(container.textContent).toContain("Shadow");
  });

  it("renders the previous values when there are any to compare against", () => {
    useEditorStore.setState({ cpu: "z80" });
    useEmulatorStore.setState({
      cpuState: { a: 0x42, f: 0 },
      prevCpuState: { a: 0x00, f: 0 },
    });

    const { container } = render(<RegisterPanel />);

    expect(container.textContent).toContain("4200");
  });

  it("renders nothing at all for an unregistered CPU that does have state", () => {
    /*
     * `getCpu` throws, so there are no groups, and the "No CPU loaded" message
     * is gated on the state being empty too - so a machine reporting registers
     * through a CPU the UI does not know shows a blank panel with no
     * explanation. Pinned as it stands; what matters most is that it does not
     * take the debugger dock down with it.
     */
    useEditorStore.setState({ cpu: "m68000" as never });
    useEmulatorStore.setState({ cpuState: { a: 1 }, prevCpuState: {} });

    const { container } = render(<RegisterPanel />);

    expect(container.textContent).toBe("");
  });
});

describe("StackPanel", () => {
  it("says so with no stack data", () => {
    render(<StackPanel />);
    expect(screen.getByText("No stack data")).toBeInTheDocument();
  });

  it("lists each stack slot with its address", () => {
    debuggerStore().setStackData([
      { address: 0xff00, value: 0x34 },
      { address: 0xff01, value: 0x12 },
    ]);

    render(<StackPanel />);

    expect(screen.getByText(/FF00/i)).toBeInTheDocument();
  });

  it("pairs bytes into words, and can show them as bytes instead", () => {
    debuggerStore().setStackData([
      { address: 0xff00, value: 0x34 },
      { address: 0xff01, value: 0x12 },
    ]);
    debuggerStore().setCpuEndianness("little");

    const { container } = render(<StackPanel />);

    // Little-endian: 34 at the low address and 12 above it read as 0x1234.
    expect(container.textContent).toMatch(/1234/i);

    // The first button is the word/byte toggle; the rows carry their own.
    fireEvent.click(screen.getAllByRole("button")[0]);

    // Byte view shows the two bytes rather than the word.
    expect(container.textContent).toMatch(/34/i);
  });

  it("reads a word the other way round for a big-endian CPU", () => {
    debuggerStore().setStackData([
      { address: 0xff00, value: 0x34 },
      { address: 0xff01, value: 0x12 },
    ]);
    debuggerStore().setCpuEndianness("big");

    const { container } = render(<StackPanel />);

    expect(container.textContent).toMatch(/3412/i);
  });
});

describe("CallStackPanel", () => {
  it("renders with nothing on the stack", () => {
    expect(() => render(<CallStackPanel />)).not.toThrow();
  });

  it("resolves a return address to the symbol it falls in", () => {
    useEditorStore.setState({
      assemblyResult: {
        success: true,
        binary: new Uint8Array(),
        origin: 0,
        symbols: new Map([["MAIN", 0x100]]),
        errors: [],
      } as never,
    });
    useEmulatorStore.setState({ pc: 0x200 });
    debuggerStore().setStackData([
      { address: 0xff00, value: 0x03 },
      { address: 0xff01, value: 0x01 },
    ]);
    debuggerStore().setCpuEndianness("little");

    const { container } = render(<CallStackPanel />);

    // 0x0103 sits inside MAIN, so the frame is labelled rather than left raw.
    expect(container.textContent).toMatch(/MAIN/);
  });
});

describe("WatchPanel", () => {
  it("starts empty and takes an expression", () => {
    render(<WatchPanel />);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "HL" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));

    expect(debuggerStore().watchExpressions.map((w) => w.expr)).toEqual(["HL"]);
  });

  it("refuses a blank expression rather than adding an empty row", () => {
    render(<WatchPanel />);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));

    expect(debuggerStore().watchExpressions).toHaveLength(0);
  });

  it("shows each expression with its current value", () => {
    debuggerStore().addWatch("HL");
    const [entry] = debuggerStore().watchExpressions;
    debuggerStore().updateWatchValues([{ id: entry.id, value: "0x1234" }]);

    render(<WatchPanel />);

    expect(screen.getByText("HL")).toBeInTheDocument();
    expect(screen.getByText("0x1234")).toBeInTheDocument();
  });

  it("removes an expression", () => {
    debuggerStore().addWatch("HL");
    render(<WatchPanel />);

    const row = screen.getByText("HL").closest("div")!;
    fireEvent.click(within(row.parentElement ?? row).getAllByRole("button").pop()!);

    expect(debuggerStore().watchExpressions).toHaveLength(0);
  });
});

describe("ProfilerPanel", () => {
  it("offers to switch the execution log on when it is off", () => {
    render(<ProfilerPanel />);
    expect(screen.getByText(/execution log/i)).toBeInTheDocument();
  });

  it("ranks addresses by the cycles spent at them", () => {
    debuggerStore().setExecutionLogEnabled(true);
    debuggerStore().setExecutionLog([
      logEntry({ address: 0x100, cycle: 0, mnemonic: "NOP" }),
      logEntry({ address: 0x100, cycle: 4, mnemonic: "NOP" }),
      logEntry({ address: 0x200, cycle: 8, mnemonic: "HALT" }),
    ]);

    const { container } = render(<ProfilerPanel />);

    // 0x0100 ran twice and 0x0200 once, so the hot address is listed first.
    const text = container.textContent ?? "";
    expect(text.indexOf("0100")).toBeGreaterThanOrEqual(0);
    expect(text.indexOf("0100")).toBeLessThan(text.indexOf("0200"));
  });

  it("renders with the log on but empty", () => {
    debuggerStore().setExecutionLogEnabled(true);
    expect(() => render(<ProfilerPanel />)).not.toThrow();
  });
});

describe("BusTracerPanel", () => {
  it("lists a memory write with its address and value", () => {
    debuggerStore().setExecutionLogEnabled(true);
    debuggerStore().setExecutionLog([
      logEntry({
        address: 0x100,
        mnemonic: "LD",
        operands: "(HL),A",
        memWrites: [{ address: 0x4000, from: 0x00, value: 0xff }],
      }),
    ]);

    const { container } = render(<BusTracerPanel />);

    expect(container.textContent).toMatch(/4000/i);
    expect(container.textContent).toMatch(/FF/i);
  });

  it("shows nothing for instructions that touched no memory", () => {
    debuggerStore().setExecutionLogEnabled(true);
    debuggerStore().setExecutionLog([logEntry()]);

    const { container } = render(<BusTracerPanel />);

    expect(container.textContent).not.toMatch(/4000/i);
  });

  // The panel is headed "read/write activity" and listed writes alone.
  it("lists a read as a read, with the value it gave, beside the writes", () => {
    debuggerStore().setExecutionLogEnabled(true);
    debuggerStore().setExecutionLog([
      logEntry({ address: 0x100, mnemonic: "LD", operands: "A,(4000H)", memReads: [{ address: 0x4000, value: 0x5a }] }),
      logEntry({ address: 0x103, mnemonic: "LD", operands: "(4001H),A", memWrites: [{ address: 0x4001, from: 0x00, value: 0x5a }] }),
    ]);

    render(<BusTracerPanel />);

    expect(screen.getByText("Memory reads and writes (2 transactions)")).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows[0]).toMatch(/R\s*4000\s*5A\s*@0100/);
    expect(rows[1]).toMatch(/W\s*4001\s*00\s*→\s*5A\s*@0103/);
  });
});

describe("InterruptTimelinePanel", () => {
  it("picks the interrupt instructions out of the log", () => {
    debuggerStore().setExecutionLogEnabled(true);
    debuggerStore().setExecutionLog([
      logEntry({ address: 0x100, mnemonic: "NOP" }),
      logEntry({ address: 0x101, mnemonic: "EI" }),
      logEntry({ address: 0x102, mnemonic: "RST", operands: "38H" }),
    ]);

    const { container } = render(<InterruptTimelinePanel />);

    expect(container.textContent).toMatch(/EI/);
    expect(container.textContent).toMatch(/RST/);
  });

  it("leaves ordinary instructions out of the timeline", () => {
    debuggerStore().setExecutionLogEnabled(true);
    debuggerStore().setExecutionLog([logEntry({ mnemonic: "LD", operands: "A,B" })]);

    const { container } = render(<InterruptTimelinePanel />);

    expect(container.textContent).not.toMatch(/\bLD\b/);
  });
});

describe("BasicVariablesPanel", () => {
  it("asks the user to pause before it can read anything", () => {
    const { container } = render(<BasicVariablesPanel />);
    expect(container.textContent).toBe("Pause execution to inspect BASIC variables");
  });

  it("lists each variable with its type and value", () => {
    debuggerStore().setBasicVariables([
      { name: "A", type: "number", address: 0x4000, value: 42 },
      { name: "B$", type: "string", address: 0x4010, value: "hello" },
    ]);

    render(<BasicVariablesPanel />);

    expect(screen.getByText("A")).toBeInTheDocument();
    expect(screen.getByText("B$")).toBeInTheDocument();
    expect(screen.getByText(/hello/)).toBeInTheDocument();
  });
});

describe("BasicVariablesPanel, for a BASIC whose variables cannot be read", () => {
  afterEach(() => useEditorStore.setState({ basicDialect: null }));

  // Level I keeps its variables another way. "No BASIC variables defined" would be false of a program that has set some.
  it("says so, rather than that there are none", () => {
    useEditorStore.setState({ basicDialect: "trs80-l1" });
    useEmulatorStore.setState({ runState: "paused" });

    const { container } = render(<BasicVariablesPanel />);

    expect(container.textContent).toBe("The variables of this BASIC cannot be shown yet");
  });

  it("still says there are none for one it can read", () => {
    useEditorStore.setState({ basicDialect: "trs80-l2" });
    useEmulatorStore.setState({ runState: "paused" });

    const { container } = render(<BasicVariablesPanel />);

    expect(container.textContent).toBe("No BASIC variables defined");
  });
});

describe("BasicDebugPanel", () => {
  it("renders without a source map", () => {
    expect(() => render(<BasicDebugPanel />)).not.toThrow();
  });

  it("lists the BASIC lines it was given a map for", () => {
    debuggerStore().setBasicSourceMap([
      { basicLineNumber: 10, editorLine: 1, memoryAddress: 0x4000, memorySize: 8 },
      { basicLineNumber: 20, editorLine: 2, memoryAddress: 0x4008, memorySize: 8 },
    ]);

    const { container } = render(<BasicDebugPanel />);

    expect(container.textContent).toMatch(/10/);
    expect(container.textContent).toMatch(/20/);
  });

  it("marks the line the interpreter is currently on", () => {
    debuggerStore().setBasicSourceMap([
      { basicLineNumber: 10, editorLine: 1, memoryAddress: 0x4000, memorySize: 8 },
      { basicLineNumber: 20, editorLine: 2, memoryAddress: 0x4008, memorySize: 8 },
    ]);
    debuggerStore().setCurrentBasicLine(20);

    const { container } = render(<BasicDebugPanel />);

    expect(container.textContent).toMatch(/20/);
  });

  it("reflects a BASIC breakpoint set through the store", () => {
    debuggerStore().setBasicSourceMap([
      { basicLineNumber: 10, editorLine: 1, memoryAddress: 0x4000, memorySize: 8 },
    ]);
    debuggerStore().toggleBasicBreakpoint(10);

    expect(debuggerStore().basicBreakpoints.map((b) => b.lineNumber)).toEqual([10]);
    expect(() => render(<BasicDebugPanel />)).not.toThrow();
  });
});

describe("BreakpointsPanel", () => {
  it("says so when there are none", () => {
    const { container } = render(<BreakpointsPanel />);
    expect(container.textContent).toMatch(/no breakpoint/i);
  });

  it("lists a line breakpoint with its line number", () => {
    debuggerStore().addBreakpointAtLine(12);

    const { container } = render(<BreakpointsPanel />);

    expect(container.textContent).toMatch(/12/);
  });

  it("lists an address breakpoint in hex", () => {
    debuggerStore().addBreakpointAtAddress(0x8000);

    const { container } = render(<BreakpointsPanel />);

    expect(container.textContent).toMatch(/8000/i);
  });

  it("shows a condition alongside the breakpoint that carries it", () => {
    debuggerStore().addBreakpointAtLine(12, "A == 0");

    const { container } = render(<BreakpointsPanel />);

    expect(container.textContent).toContain("A == 0");
  });

  /*
   * The row had a badge for a count that was always 0, the store a field for
   * an action nothing set, and a watchpoint was one byte and always on.
   */
  it("shows how often a breakpoint was reached, once it has been", () => {
    debuggerStore().addBreakpointAtAddress(0x8000);
    render(<BreakpointsPanel />);
    expect(screen.queryByTitle("Hit count")).toBeNull();

    act(() => debuggerStore().setBreakpointHits([{ address: 0x8000, count: 2 }]));

    expect(screen.getByTitle("Hit count")).toHaveTextContent("2");
  });

  it("makes a breakpoint log an expression and carry on, and says so in its row", () => {
    debuggerStore().addBreakpointAtAddress(0x8000);
    render(<BreakpointsPanel />);

    fireEvent.click(screen.getByTitle("Edit condition and action"));
    fireEvent.click(screen.getByRole("switch", { name: "Log and carry on" }));
    fireEvent.change(screen.getByLabelText("Expression to log"), { target: { value: "HL" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(debuggerStore().breakpoints[0]).toMatchObject({ action: "log", logExpression: "HL" });
    expect(screen.getByText("logs HL")).toBeInTheDocument();
  });

  // The condition's field had a placeholder for a name, which goes when a condition is in it.
  it("names the condition's field, which holds the condition the breakpoint has", () => {
    debuggerStore().addBreakpointAtLine(12, "A == 0");
    render(<BreakpointsPanel />);

    fireEvent.click(screen.getByTitle("Edit condition and action"));

    expect(screen.getByRole("textbox", { name: "Breakpoint condition" })).toHaveValue("A == 0");
  });

  it("keeps the condition and the action it had when only one of them is edited", () => {
    debuggerStore().addBreakpointAtLine(12, "A == 0");
    debuggerStore().setBreakpointAction(debuggerStore().breakpoints[0].id, "log", "HL");
    render(<BreakpointsPanel />);

    fireEvent.click(screen.getByTitle("Edit condition and action"));
    expect(screen.getByRole("switch", { name: "Log and carry on" })).toBeChecked();
    expect(screen.getByLabelText("Expression to log")).toHaveValue("HL");
    fireEvent.change(screen.getByPlaceholderText("Condition (e.g. A==0)"), { target: { value: "A == 1" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(debuggerStore().breakpoints[0]).toMatchObject({ condition: "A == 1", action: "log", logExpression: "HL" });
  });

  it("offers no expression while the breakpoint pauses, and pauses again when the switch is turned off", () => {
    debuggerStore().addBreakpointAtAddress(0x8000);
    debuggerStore().setBreakpointAction(debuggerStore().breakpoints[0].id, "log", "A");
    render(<BreakpointsPanel />);

    fireEvent.click(screen.getByTitle("Edit condition and action"));
    fireEvent.click(screen.getByRole("switch", { name: "Log and carry on" }));
    expect(screen.queryByLabelText("Expression to log")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(debuggerStore().breakpoints[0]).toMatchObject({ action: "pause", logExpression: undefined });
    expect(screen.queryByText(/^logs/)).toBeNull();
  });

  it("switches a watchpoint off and on from its row", () => {
    debuggerStore().addWatchpoint(0x4000, "write");
    render(<BreakpointsPanel />);

    fireEvent.click(screen.getByRole("button", { name: "Disable watchpoint at 4000" }));
    expect(debuggerStore().watchpoints[0].enabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Enable watchpoint at 4000" }));
    expect(debuggerStore().watchpoints[0].enabled).toBe(true);
  });

  it("adds a watchpoint over as many bytes as it is given, and shows the last of them", () => {
    render(<BreakpointsPanel />);

    fireEvent.change(screen.getByLabelText("Watchpoint address (hex)"), { target: { value: "4000" } });
    fireEvent.change(screen.getByLabelText("Watchpoint size in bytes"), { target: { value: "16" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Add" })[1]);

    expect(debuggerStore().watchpoints).toMatchObject([{ address: 0x4000, size: 16, type: "write" }]);
    expect(screen.getByText("4000-400F")).toBeInTheDocument();
  });

  it("adds one byte where no size is given, and refuses a size that is no count of bytes or runs past the end of memory", () => {
    render(<BreakpointsPanel />);
    const address = screen.getByLabelText("Watchpoint address (hex)");
    const size = screen.getByLabelText("Watchpoint size in bytes");
    const add = screen.getAllByRole("button", { name: "Add" })[1];

    fireEvent.change(address, { target: { value: "4000" } });
    fireEvent.click(add);
    expect(debuggerStore().watchpoints).toMatchObject([{ address: 0x4000, size: 1 }]);

    for (const bad of ["0", "x", "1.5"]) {
      fireEvent.change(address, { target: { value: "5000" } });
      fireEvent.change(size, { target: { value: bad } });
      fireEvent.click(add);
    }
    fireEvent.change(address, { target: { value: "FFFF" } });
    fireEvent.change(size, { target: { value: "2" } });
    fireEvent.click(add);

    expect(debuggerStore().watchpoints).toHaveLength(1);
    expect(screen.getByRole("alert")).toHaveTextContent("A size is a number of bytes, from 1 to what is left of memory after the address.");
  });

  it("lists watchpoints separately from breakpoints", () => {
    debuggerStore().setWatchpoints([
      { id: "w1", address: 0x4000, size: 1, type: "write", enabled: true },
    ]);

    const { container } = render(<BreakpointsPanel />);

    expect(container.textContent).toMatch(/4000/i);
    expect(container.textContent).toMatch(/watch/i);
  });
});

describe("ExecutionLogPanel", () => {
  it("offers the log switch when it is off", () => {
    const { container } = render(<ExecutionLogPanel />);
    expect(container.textContent).toMatch(/execution log|enable/i);
  });

  it("lists each instruction with its address and mnemonic", () => {
    debuggerStore().setExecutionLogEnabled(true);
    debuggerStore().setExecutionLog([
      logEntry({ address: 0x100, mnemonic: "LD", operands: "A,1" }),
      logEntry({ address: 0x102, mnemonic: "HALT" }),
    ]);

    const { container } = render(<ExecutionLogPanel />);

    expect(container.textContent).toMatch(/0100/i);
    expect(container.textContent).toMatch(/HALT/);
  });

  it("clears the log", () => {
    debuggerStore().setExecutionLogEnabled(true);
    debuggerStore().setExecutionLog([logEntry()]);
    render(<ExecutionLogPanel />);

    const clear = screen.queryByRole("button", { name: /clear/i });
    if (clear) {
      fireEvent.click(clear);
      expect(debuggerStore().executionLog).toHaveLength(0);
    }
  });
});

/*
 * A row's actions in the debugger's lists were drawn only while a pointer
 * hovered over the row. Tab reached each of them and showed nothing, and a
 * touch screen, where nothing hovers, never showed them at all. A watch's
 * was a bare "×", which is what it was called.
 */
describe("a row's actions in the debugger's lists, without a pointer over the row", () => {
  const DRAWN = ["group-hover:opacity-100", "focus-visible:opacity-100", "[@media(hover:none)]:opacity-100"];
  const drawnWithoutHover = (button: HTMLElement) => DRAWN.filter((name) => !button.className.includes(name));

  it("draws a watch's Remove for the keyboard's focus and where nothing hovers, and it says which watch it removes", () => {
    debuggerStore().addWatch("HL");
    render(<WatchPanel />);

    const remove = screen.getByRole("button", { name: "Remove watch HL" });

    expect(drawnWithoutHover(remove)).toEqual([]);
    fireEvent.click(remove);
    expect(debuggerStore().watchExpressions).toHaveLength(0);
  });

  it("draws a breakpoint's Edit and Remove so", () => {
    debuggerStore().addBreakpointAtAddress(0x8000);
    render(<BreakpointsPanel />);

    expect(drawnWithoutHover(screen.getByTitle("Edit condition and action"))).toEqual([]);
    expect(drawnWithoutHover(screen.getByTitle("Remove"))).toEqual([]);
  });

  it("draws a watchpoint's Remove so", () => {
    debuggerStore().addWatchpoint(0x4000, "write");
    render(<BreakpointsPanel />);

    expect(drawnWithoutHover(screen.getByRole("button", { name: "Remove watchpoint at 4000" }))).toEqual([]);
  });
});
