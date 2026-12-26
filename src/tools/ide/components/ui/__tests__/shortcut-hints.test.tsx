/*
 * The IDE's shortcut hints as its chrome shows them. They were typed out in
 * each component with Ctrl, and the assemble button said "Assemble" while the
 * editor held BASIC, which Ctrl+B compiles.
 */
import "@/tools/ide/testing/dom-setup";
import { act, render, screen } from "@testing-library/react";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import AssembleButton from "@/tools/ide/components/ui/AssembleButton";
import DebugControlButtons from "@/tools/ide/components/ui/DebugControlButtons";
import KeyboardShortcutsModal from "@/tools/ide/components/ui/KeyboardShortcutsModal";
import ProblemsPanel from "@/tools/ide/components/ui/ProblemsPanel";
import StatusBar from "@/tools/ide/components/ui/StatusBar";

function setPlatform(platform: string | undefined) {
  if (platform === undefined) Reflect.deleteProperty(window.navigator, "platform");
  else Object.defineProperty(window.navigator, "platform", { value: platform, configurable: true });
}

const initialEditor = useEditorStore.getState();

afterEach(() => {
  setPlatform(undefined);
  useEditorStore.setState(initialEditor, true);
});

describe("on a Mac", () => {
  beforeEach(() => setPlatform("MacIntel"));

  it("the assemble button names Command", () => {
    render(<AssembleButton />);
    expect(screen.getByTitle("Assemble (Cmd+B)")).toBeInTheDocument();
  });

  it("the problems panel says which key assembles", () => {
    useEditorStore.setState({ editorMode: "assembly", assemblyResult: null });
    render(<ProblemsPanel />);
    expect(screen.getByText("Press Cmd+B to assemble")).toBeInTheDocument();
  });

  it("the status bar's hints name Command, and leave the function keys", () => {
    const { container } = render(<StatusBar machineConfig={null} />);
    expect(container).toHaveTextContent("Cmd+B: Assemble");
    expect(container).toHaveTextContent("F5: Run/Pause");
    expect(container).not.toHaveTextContent("Ctrl+B");
  });

  it("the shortcuts sheet lists Command, and Ctrl only for the terminal's tab", () => {
    render(<KeyboardShortcutsModal onClose={() => {}} />);
    expect(screen.getByText("Cmd+B")).toBeInTheDocument();
    expect(screen.getByText("Cmd+Shift+S")).toBeInTheDocument();
    expect(screen.getByText("Ctrl+I")).toBeInTheDocument();
    expect(screen.queryByText("Ctrl+B")).toBeNull();
  });

  it("the debug buttons keep their function keys", () => {
    render(<DebugControlButtons />);
    expect(screen.getByTitle("Run (F5)")).toBeInTheDocument();
    expect(screen.getByTitle("Step Out (Shift+F11)")).toBeInTheDocument();
  });
});

describe("while the editor holds BASIC", () => {
  beforeEach(() => useEditorStore.setState({ editorMode: "basic", basicCompileResult: null }));

  it("the assemble button says Compile, which is what the key does there", () => {
    render(<AssembleButton />);
    expect(screen.getByTitle("Compile (Ctrl+B)")).toBeInTheDocument();
    expect(screen.queryByTitle("Assemble (Ctrl+B)")).toBeNull();
  });

  it("the problems panel and the status bar say Compile too", () => {
    render(<ProblemsPanel />);
    expect(screen.getByText("Press Ctrl+B to compile BASIC")).toBeInTheDocument();
    expect(render(<StatusBar machineConfig={null} />).container).toHaveTextContent("Ctrl+B: Compile");
  });
});

/*
 * A browser holds a page's sound back until the page has been clicked. A
 * machine an agent started, or one restored on a reload, plays to no one,
 * and nothing said why it was quiet.
 */
describe("the status bar and the machine's sound", () => {
  afterEach(() => act(() => useEmulatorStore.getState().setAudioState("silent")));

  it("says the sound is waiting for a click, while it is", () => {
    render(<StatusBar machineConfig={null} />);
    expect(screen.queryByText("Sound is waiting for a click on the page")).toBeNull();

    act(() => useEmulatorStore.getState().setAudioState("needs-user-gesture"));
    expect(screen.getByText("Sound is waiting for a click on the page")).toBeInTheDocument();

    act(() => useEmulatorStore.getState().setAudioState("playing"));
    expect(screen.queryByText("Sound is waiting for a click on the page")).toBeNull();
  });
});
