/**
 * What Step and the BASIC Debug panel's gutter tell the machine.
 *
 * Step was to run one BASIC line while the BASIC Debug panel is in front, and
 * nothing ever said which panel was: the toolbar's button stepped an
 * instruction, and F11 never looked. The gutter toggled breakpoints that were
 * sent nowhere.
 */
import { basicBreakpointsCommand, basicStepInFront } from "@/tools/ide/lib/basic-step";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";

const MAP = [
  { basicLineNumber: 10, editorLine: 1, memoryAddress: 0x42e9, memorySize: 8 },
  { basicLineNumber: 20, editorLine: 2, memoryAddress: 0x42f1, memorySize: 8 },
];

beforeEach(() => {
  useEditorStore.setState({ editorMode: "basic", basicDialect: "trs80-l2" });
  useDebuggerStore.setState({ activeDebugPanel: "basic-debug", basicSourceMap: MAP, basicBreakpoints: [] });
});

afterEach(() => {
  useEditorStore.setState({ editorMode: "assembly", basicDialect: null });
  useDebuggerStore.setState({ activeDebugPanel: null, basicSourceMap: null, basicBreakpoints: [] });
});

describe("Step, while the BASIC Debug panel is in front of a BASIC program", () => {
  it("is one line of the program", () => {
    expect(basicStepInFront()).toEqual({ type: "stepBasicLine", lineNumberAddress: 0x40a2, lineNumbers: [10, 20] });
  });

  it("is an instruction when another panel is in front, or the program is assembly", () => {
    useDebuggerStore.setState({ activeDebugPanel: null });
    expect(basicStepInFront()).toBeNull();

    useDebuggerStore.setState({ activeDebugPanel: "basic-debug" });
    useEditorStore.setState({ editorMode: "assembly" });
    expect(basicStepInFront()).toBeNull();
  });

  it("is an instruction until the program has been loaded into the machine", () => {
    useDebuggerStore.setState({ basicSourceMap: null });

    expect(basicStepInFront()).toBeNull();
  });
});

describe("the gutter's breakpoints, for the machine", () => {
  it("are the enabled lines, with the cell the dialect keeps its current line in", () => {
    const breakpoints = [
      { lineNumber: 20, enabled: true },
      { lineNumber: 40, enabled: false },
      { lineNumber: 30, enabled: true },
    ];

    expect(basicBreakpointsCommand("trs80-l2", breakpoints)).toEqual({ type: "setBasicBreakpoints", lineNumberAddress: 0x40a2, lines: [20, 30] });
    expect(basicBreakpointsCommand("c64-v2", breakpoints)).toMatchObject({ lineNumberAddress: 0x39 });
  });

  it("are none for a machine with no BASIC, which takes away any it had", () => {
    expect(basicBreakpointsCommand(null, [{ lineNumber: 20, enabled: true }])).toEqual({ type: "setBasicBreakpoints", lineNumberAddress: 0, lines: [] });
  });
});
