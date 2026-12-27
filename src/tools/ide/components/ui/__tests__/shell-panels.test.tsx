/**
 * The shell's toolbar controls and side panels.
 *
 * Ten components that had never been rendered. Like the debugger panels they
 * take no props and read from the zustand stores, so the seam is the store.
 *
 * `EmulatorControls` is the exception: it reaches for a canvas in the document
 * and for `MediaRecorder`, neither of which jsdom has, so it gets its own
 * scaffolding and its own section.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import AssembleButton from "@/tools/ide/components/ui/AssembleButton";
import DebugControlButtons from "@/tools/ide/components/ui/DebugControlButtons";
import ProblemsPanel from "@/tools/ide/components/ui/ProblemsPanel";
import TutorialPanel from "@/tools/ide/components/ui/TutorialPanel";
import BasicOutputPanel from "@/tools/ide/components/ui/BasicOutputPanel";
import EmulatorControls from "@/tools/ide/components/ui/EmulatorControls";
import KeyboardMapPanel from "@/tools/ide/components/emulator/KeyboardMapPanel";
import { PanelBoundary } from "@/tools/ide/components/ui/PanelBoundary";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { downloads } from "@/core/lib/__tests__/moduleMocks";
import { readFileSync } from "node:fs";
import path from "node:path";
import { registerAllUiPlugins } from "@/tools/ide/components/emulator/register-ui-plugins";
import { displayRegistry } from "@/tools/ide/components/emulator/display-registry";
import { installScreenCanvas, uninstallScreenCanvas } from "@/tools/ide/testing/screen-canvas";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

beforeEach(() => {
  downloads.length = 0;
});

describe("AssembleButton", () => {
  it("calls the assemble action", () => {
    const onAssemble = jest.fn();
    useActionsStore.setState({ onAssemble });

    render(<AssembleButton />);
    fireEvent.click(screen.getByTitle("Assemble (Ctrl+B)"));

    expect(onAssemble).toHaveBeenCalled();
  });

  it("is disabled while an assembly is already running", () => {
    useActionsStore.setState({ onAssemble: jest.fn() });
    useEditorStore.setState({ assembling: true });

    render(<AssembleButton />);

    expect(screen.getByTitle("Assemble (Ctrl+B)")).toBeDisabled();
  });

  it("edits the load address", () => {
    useActionsStore.setState({ onAssemble: jest.fn() });
    render(<AssembleButton />);

    fireEvent.change(screen.getByRole("textbox", { name: "Load address (0x4000, $4000, 4000h or decimal)" }), { target: { value: "8000" } });

    expect(useEditorStore.getState().loadAddress).toBe("8000");
  });

  it("says which forms the load address takes, where it said hex and read decimal", () => {
    useActionsStore.setState({ onAssemble: jest.fn() });
    render(<AssembleButton />);

    expect(screen.getByRole("textbox")).toHaveAttribute("title", "Load address (0x4000, $4000, 4000h or decimal)");
  });

  it("does not throw with no assemble action wired up", () => {
    useActionsStore.setState({ onAssemble: null });
    render(<AssembleButton />);

    expect(() => fireEvent.click(screen.getByTitle("Assemble (Ctrl+B)"))).not.toThrow();
  });
});

describe("DebugControlButtons", () => {
  const actions = {
    onRun: jest.fn(),
    onPause: jest.fn(),
    onStep: jest.fn(),
    onStepOver: jest.fn(),
    onStepOut: jest.fn(),
    send: jest.fn(),
  };

  beforeEach(() => {
    Object.values(actions).forEach((fn) => fn.mockClear());
    useActionsStore.setState(actions);
  });

  it("offers Run while the machine is stopped", () => {
    useEmulatorStore.setState({ runState: "stopped" });
    render(<DebugControlButtons />);

    fireEvent.click(screen.getByTitle("Run (F5)"));

    expect(actions.onRun).toHaveBeenCalled();
  });

  it("offers Pause instead once it is running", () => {
    useEmulatorStore.setState({ runState: "running" });
    render(<DebugControlButtons />);

    fireEvent.click(screen.getByTitle("Pause (F5)"));

    expect(actions.onPause).toHaveBeenCalled();
    expect(actions.onRun).not.toHaveBeenCalled();
  });

  it("steps into, over and out", () => {
    useEmulatorStore.setState({ runState: "paused" });
    render(<DebugControlButtons />);

    fireEvent.click(screen.getByTitle("Step Into (F11)"));
    fireEvent.click(screen.getByTitle("Step Over (F10)"));
    fireEvent.click(screen.getByTitle("Step Out (Shift+F11)"));

    expect(actions.onStep).toHaveBeenCalled();
    expect(actions.onStepOver).toHaveBeenCalled();
    expect(actions.onStepOut).toHaveBeenCalled();
  });

  it("renames Step Into for a BASIC debug session", () => {
    // Both halves are required: the mode alone is not enough, the BASIC debug
    // panel has to be the active one.
    useEditorStore.setState({ editorMode: "basic", basicDialect: "trs80" as never });
    useDebuggerStore.getState().setActiveDebugPanel("basic-debug");

    render(<DebugControlButtons />);

    expect(screen.getByTitle("Step BASIC Line (F11)")).toBeInTheDocument();
  });

  it("keeps the assembly step label when the BASIC panel is not the active one", () => {
    useEditorStore.setState({ editorMode: "basic" });

    render(<DebugControlButtons />);

    expect(screen.getByTitle("Step Into (F11)")).toBeInTheDocument();
  });

  // This case took either outcome as a pass, under a dialect id no dialect has: it could not fail.
  it("sends a BASIC line step rather than a CPU step in a BASIC session", () => {
    useEditorStore.setState({ editorMode: "basic", basicDialect: "trs80-l2" });
    useDebuggerStore.getState().setActiveDebugPanel("basic-debug");
    useDebuggerStore.getState().setBasicSourceMap([
      { basicLineNumber: 10, editorLine: 1, memoryAddress: 0x4000, memorySize: 8 },
    ]);
    render(<DebugControlButtons />);

    fireEvent.click(screen.getByTitle("Step BASIC Line (F11)"));

    // The cell Level II keeps its current line in, and the program's lines.
    expect(actions.send.mock.calls).toEqual([[{ type: "stepBasicLine", lineNumberAddress: 0x40a2, lineNumbers: [10] }]]);
    expect(actions.onStep).not.toHaveBeenCalled();
  });

  it("steps an instruction in a BASIC session until the program is in the machine", () => {
    // No source map: nothing was compiled and loaded, so there are no lines to step between.
    useEditorStore.setState({ editorMode: "basic", basicDialect: "trs80-l2" });
    useDebuggerStore.getState().setActiveDebugPanel("basic-debug");
    useDebuggerStore.getState().setBasicSourceMap(null);
    render(<DebugControlButtons />);

    fireEvent.click(screen.getByTitle("Step BASIC Line (F11)"));

    expect(actions.send).not.toHaveBeenCalled();
    expect(actions.onStep).toHaveBeenCalledTimes(1);
  });

  it("tracks the PC by default, and can be switched off", () => {
    render(<DebugControlButtons />);
    expect(useDebuggerStore.getState().trackPC).toBe(true);

    fireEvent.click(screen.getByTitle("Stop tracking PC"));

    expect(useDebuggerStore.getState().trackPC).toBe(false);
    expect(screen.getByTitle("Track PC")).toBeInTheDocument();
  });

  it("disables the step buttons while the machine is running", () => {
    useEmulatorStore.setState({ runState: "running" });
    render(<DebugControlButtons />);

    expect(screen.getByTitle("Step Over (F10)")).toBeDisabled();
    expect(screen.getByTitle("Step Out (Shift+F11)")).toBeDisabled();
  });
});

describe("ProblemsPanel", () => {
  it("shows the assembler's errors with their line numbers", () => {
    useEditorStore.setState({
      errors: [{ line: 12, message: "Unknown opcode", severity: "error" } as never],
    });

    const { container } = render(<ProblemsPanel />);

    expect(container.textContent).toContain("Ln 12");
    expect(container.textContent).toContain("Unknown opcode");
  });

  it("shows no error count where there are only warnings", () => {
    // The badge was drawn for any message and counted the errors: a red 0.
    useEditorStore.setState({ errors: [{ line: 2, message: "iffy", severity: "warning" }] as never });

    const { container } = render(<ProblemsPanel />);

    expect(container.textContent).toBe("OutputWLn 2iffy");
  });

  it("gives no line number to a message about the build as a whole", () => {
    // Line 0 is how such a message is stored. It read "Ln 0", a line no program has.
    useEditorStore.setState({
      errors: [{ line: 0, message: "The program does not fit below $FFFF.", severity: "error" } as never],
    });

    const { container } = render(<ProblemsPanel />);

    expect(container.textContent).toContain("The program does not fit below $FFFF.");
    expect(container.textContent).not.toContain("Ln");
  });

  it("counts only the errors in its badge, while listing the warnings too", () => {
    useEditorStore.setState({
      errors: [
        { line: 1, message: "bad", severity: "error" },
        { line: 2, message: "iffy", severity: "warning" },
      ] as never,
    });

    const { container } = render(<ProblemsPanel />);

    // The badge says 1 - one error - and both rows are still drawn beneath it.
    expect(container.textContent).toBe("Output1ELn 1badWLn 2iffy");
  });

  it("reports a successful assembly with its byte count", () => {
    useEditorStore.setState({
      errors: [],
      assemblyResult: { success: true, binary: new Uint8Array(42), symbols: new Map(), errors: [] } as never,
    });

    const { container } = render(<ProblemsPanel />);

    expect(container.textContent).toContain("OK (42 bytes)");
  });

  it("offers the listing tab only when there is a listing", () => {
    useEditorStore.setState({
      assemblyResult: { success: true, binary: new Uint8Array(1), symbols: new Map(), errors: [] } as never,
    });
    render(<ProblemsPanel />);
    expect(screen.queryByRole("tab", { name: "Listing" })).not.toBeInTheDocument();
  });

  it("shows the listing and downloads it", () => {
    useEditorStore.setState({
      assemblyResult: {
        success: true,
        binary: new Uint8Array(1),
        symbols: new Map(),
        errors: [],
        listing: "0000  00        NOP",
      } as never,
    });

    render(<ProblemsPanel />);
    // Two tabs, one of them chosen: they were plain buttons told apart by colour.
    expect(screen.getByRole("tab", { name: "Output" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Listing" })).toHaveAttribute("aria-selected", "false");

    fireEvent.click(screen.getByRole("tab", { name: "Listing" }));
    expect(screen.getByText(/NOP/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Listing" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Listing" })).toHaveTextContent("NOP");

    // The arrow keys move between the two.
    fireEvent.keyDown(screen.getByRole("tab", { name: "Listing" }), { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Output" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "Listing" }));

    fireEvent.click(screen.getByTitle("Download listing file"));
    expect(downloads[0].name).toBe("listing.lst");
  });

  it("switches to the BASIC errors in BASIC mode", () => {
    useEditorStore.setState({
      editorMode: "basic",
      errors: [{ line: 1, message: "assembler error", severity: "error" } as never],
      basicErrors: [{ line: 20, message: "SYNTAX ERROR", severity: "error" } as never],
    });

    const { container } = render(<ProblemsPanel />);

    expect(container.textContent).toContain("SYNTAX ERROR");
    expect(container.textContent).not.toContain("assembler error");
  });
});

describe("BasicOutputPanel", () => {
  it("shows each line the interpreter logged", () => {
    useEditorStore.setState({ basicLog: ["READY", "HELLO WORLD"] });

    const { container } = render(<BasicOutputPanel />);

    expect(container.textContent).toContain("READY");
    expect(container.textContent).toContain("HELLO WORLD");
  });

  it("clears the log", () => {
    useEditorStore.setState({ basicLog: ["READY"] });
    render(<BasicOutputPanel />);

    const clear = screen.queryByRole("button");
    if (clear) fireEvent.click(clear);

    expect(useEditorStore.getState().basicLog).toEqual([]);
  });

  it("renders an empty log without throwing", () => {
    expect(() => render(<BasicOutputPanel />)).not.toThrow();
  });
});

describe("TutorialPanel", () => {
  it("lists the tutorials it ships with, and how long each is", () => {
    const { container } = render(<TutorialPanel />);

    expect(container.textContent).toContain("Tutorials");
    expect(screen.getAllByRole("button").length).toBeGreaterThan(0);
    expect(container.textContent).toMatch(/\d+ steps/);
  });

  it("opens a tutorial on its first step", () => {
    render(<TutorialPanel />);

    fireEvent.click(screen.getAllByRole("button")[0]);

    expect(screen.getByRole("heading")).toBeInTheDocument();
  });

  it("goes back to the list", () => {
    const { container } = render(<TutorialPanel />);
    fireEvent.click(screen.getAllByRole("button")[0]);

    fireEvent.click(screen.getAllByRole("button")[0]);

    expect(container.textContent).toMatch(/\d+ steps/);
  });

  it("loads a step's code into the editor", () => {
    const replaceSource = jest.fn();
    useEditorStore.setState({ replaceSource, cpu: "z80" });
    render(<TutorialPanel />);
    fireEvent.click(screen.getByRole("button", { name: /Hello World \(Z80\)/ }));

    fireEvent.click(screen.getByRole("button", { name: "Load into Editor" }));

    expect(replaceSource).toHaveBeenCalledWith(expect.stringContaining("LD      A, 0x42"), { fileName: null });
  });

  /*
   * There were two tutorials, both for the Z80, and Load into Editor put
   * their code into whatever machine was up: on a KIM-1 it failed to
   * assemble, and nothing said the tutorial was for another processor.
   */
  describe("on a machine with another processor", () => {
    const WHY = "This tutorial is written for the Zilog Z80. Switch to a machine that has one to load its code.";

    function onTheKim1() {
      const replaceSource = jest.fn();
      useEditorStore.setState({ replaceSource, cpu: "m6502", machineId: "kim1" });
      render(<TutorialPanel />);
      return replaceSource;
    }

    it("does not load a Z80 tutorial's code, and says which processor it is written for", () => {
      const replaceSource = onTheKim1();
      fireEvent.click(screen.getByRole("button", { name: /Hello World \(Z80\)/ }));

      const load = screen.getByRole("button", { name: "Load into Editor" });
      expect(load).toBeDisabled();
      expect(load).toHaveAttribute("title", WHY);
      fireEvent.click(load);
      expect(replaceSource).not.toHaveBeenCalled();
      // Said where it is read, too, and not only on a button that cannot be pressed.
      expect(screen.getByText(WHY)).toBeInTheDocument();
    });

    it("can still be read through, step by step", () => {
      onTheKim1();
      fireEvent.click(screen.getByRole("button", { name: /Hello World \(Z80\)/ }));

      fireEvent.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByRole("heading", { name: "Assemble & Run" })).toBeInTheDocument();
    });

    it("lists the tutorials for this processor first, and marks the others", () => {
      onTheKim1();

      const listed = screen.getAllByRole("button").map((button) => button.textContent ?? "");
      expect(listed[0]).toContain("(6502)");
      const z80 = listed.find((text) => text.includes("Hello World (Z80)"))!;
      expect(z80).toContain("Needs a Zilog Z80");
      expect(listed[0]).not.toContain("Needs");
    });

    it("loads the tutorial that is for this processor", () => {
      const replaceSource = onTheKim1();
      fireEvent.click(screen.getAllByRole("button")[0]!);

      const load = screen.getByRole("button", { name: "Load into Editor" });
      expect(load).toBeEnabled();
      fireEvent.click(load);

      expect(replaceSource).toHaveBeenCalledWith(expect.stringContaining("STA $1740"), { fileName: null });
    });
  });

  it("says, of each tutorial, the processor and the machine it is written on", () => {
    useEditorStore.setState({ cpu: "z80" });
    render(<TutorialPanel />);

    const listed = screen.getAllByRole("button").map((button) => button.textContent ?? "");
    expect(listed.find((text) => text.includes("(6502)"))).toMatch(/steps — MOS 6502 — KIM-1/);
    expect(listed.find((text) => text.includes("(8080)"))).toMatch(/steps — Intel 8080 — Altair 8800/);
    expect(listed.find((text) => text.includes("(6800)"))).toMatch(/steps — Motorola 6800 — Heathkit ET-3400/);
  });

  it("loads an 8080 tutorial on an 8085 machine, which runs an 8080's code", () => {
    const replaceSource = jest.fn();
    useEditorStore.setState({ replaceSource, cpu: "i8085", machineId: "sdk85" });
    render(<TutorialPanel />);
    fireEvent.click(screen.getByRole("button", { name: /\(8080\)/ }));

    fireEvent.click(screen.getByRole("button", { name: "Load into Editor" }));

    expect(replaceSource).toHaveBeenCalledWith(expect.stringContaining("OUT 0FFH"), { fileName: null });
  });
});

describe("KeyboardMapPanel", () => {
  // What it shows of each machine is in components/emulator/__tests__/keyboard-map.test.tsx.
  const trs80 = { id: "trs80-model1", name: "TRS-80 Model 1", keyboard: { type: "keyboard-matrix", componentId: "keyboard" } } as unknown as Parameters<typeof KeyboardMapPanel>[0]["machineConfig"];

  it("draws a key per position in the layout", () => {
    const { container } = render(<KeyboardMapPanel machineConfig={trs80} />);

    expect(container.textContent).toContain("Q");
    expect(container.textContent).toContain("Enter");
    expect(container.textContent).toContain("Space");
  });

  it("highlights a key while it is held", () => {
    const { container } = render(<KeyboardMapPanel machineConfig={trs80} />);
    const before = container.innerHTML;

    fireEvent.keyDown(window, { key: "q", code: "KeyQ" });

    expect(container.innerHTML).not.toBe(before);
  });

  it("un-highlights it on release", () => {
    const { container } = render(<KeyboardMapPanel machineConfig={trs80} />);
    const idle = container.innerHTML;

    fireEvent.keyDown(window, { key: "q", code: "KeyQ" });
    fireEvent.keyUp(window, { key: "q", code: "KeyQ" });

    expect(container.innerHTML).toBe(idle);
  });

  it("stops listening once unmounted", () => {
    const { unmount } = render(<KeyboardMapPanel machineConfig={trs80} />);
    unmount();

    // A stray listener writing to an unmounted component's state is the leak
    // this guards against.
    expect(() => fireEvent.keyDown(window, { key: "q", code: "KeyQ" })).not.toThrow();
  });
});

describe("EmulatorControls", () => {
  /** The canvas the controls look for, added to the document. */
  function addDisplayCanvas(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("data-emulator-display", "");
    document.body.appendChild(canvas);
    return canvas;
  }

  afterEach(() => {
    document.querySelectorAll("canvas[data-emulator-display]").forEach((c) => c.remove());
  });

  const errors = () => useToastStore.getState().toasts.filter((toast) => toast.type === "error").map((toast) => toast.message);

  /** A MediaRecorder that records what was asked of it, and a stream with one track to stop. */
  function fakeRecording(supported: string[] = ["video/webm"]) {
    const made: { mimeType?: string; stopped: number }[] = [];
    const track = { stop: jest.fn() };
    class FakeRecorder {
      static isTypeSupported = (type: string) => supported.includes(type);
      state = "inactive";
      onstop: (() => void) | null = null;
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      private readonly record: { mimeType?: string; stopped: number };
      constructor(_stream: MediaStream, options?: { mimeType?: string }) {
        this.record = { mimeType: options?.mimeType, stopped: 0 };
        made.push(this.record);
      }
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.record.stopped += 1;
        this.ondataavailable?.({ data: new Blob(["frame"]) });
        this.onstop?.();
      }
    }
    Object.defineProperty(globalThis, "MediaRecorder", { value: FakeRecorder, configurable: true, writable: true });
    const canvas = addDisplayCanvas();
    (canvas as unknown as { captureStream: () => MediaStream }).captureStream = () => ({ getTracks: () => [track] }) as unknown as MediaStream;
    return { made, track };
  }

  afterEach(() => {
    Object.defineProperty(globalThis, "MediaRecorder", { value: undefined, configurable: true, writable: true });
  });

  /*
   * A screenshot and a recording are of a screen drawn as a picture. Eight of
   * the machines show digits, lamps or terminal text, drawn in the page: on
   * those both buttons were there to press, and answered with an error each
   * time. They are not offered there, and say why.
   */
  describe("where no screen is on the page", () => {
    const WHY = "This machine has no screen to capture: its display is drawn as digits, lamps or text.";
    const shot = () => screen.getByRole("button", { name: "Save Screenshot" });
    const record = () => screen.getByRole("button", { name: "Record Screen" });

    it("offers neither a screenshot nor a recording, and says why", () => {
      render(<EmulatorControls />);

      expect(shot()).toBeDisabled();
      expect(record()).toBeDisabled();
      expect(shot()).toHaveAttribute("title", WHY);
      expect(record()).toHaveAttribute("title", WHY);
    });

    it("does nothing when pressed all the same", () => {
      render(<EmulatorControls />);

      fireEvent.click(shot());
      fireEvent.click(record());

      expect(downloads).toHaveLength(0);
      expect(errors()).toEqual([]);
    });

    it("offers both as soon as a screen is there, and neither again when it goes: a machine switch changes the display", async () => {
      render(<EmulatorControls />);
      expect(shot()).toBeDisabled();

      const canvas = addDisplayCanvas();
      await waitFor(() => expect(shot()).toBeEnabled());
      expect(record()).toBeEnabled();
      expect(shot()).toHaveAttribute("title", "Save screenshot");
      expect(record()).toHaveAttribute("title", "Record screen");

      canvas.remove();
      await waitFor(() => expect(shot()).toBeDisabled());
      expect(record()).toBeDisabled();
    });

    it("keeps the way to stop a recording in hand, though its screen goes", async () => {
      const { made } = fakeRecording();
      render(<EmulatorControls />);
      fireEvent.click(screen.getByTitle("Record screen"));

      document.querySelectorAll("canvas[data-emulator-display]").forEach((c) => c.remove());
      await waitFor(() => expect(shot()).toBeDisabled());

      const stop = screen.getByRole("button", { name: "Stop Recording" });
      expect(stop).toBeEnabled();
      fireEvent.click(stop);
      expect(made).toEqual([{ mimeType: "video/webm", stopped: 1 }]);
      expect(downloads.map((download) => download.name)).toEqual([expect.stringMatching(/^recording-\d+\.webm$/)]);
    });
  });

  describe("beside a machine's own display", () => {
    const MACHINES = path.join(process.cwd(), "src/tools/ide/lib/machines");
    const machine = (id: string) => JSON.parse(readFileSync(path.join(MACHINES, `${id}.json`), "utf8")) as MachineConfig;

    beforeAll(registerAllUiPlugins);
    beforeEach(installScreenCanvas);
    afterEach(uninstallScreenCanvas);

    function beside(id: string) {
      const config = machine(id);
      const Display = displayRegistry.resolve(config.id, config.display?.type)!;
      render(
        <>
          <Display displayBuffer={null} displayConfig={config.display} cpuState={{}} running={false} phosphorType="green" screenScale={1} />
          <EmulatorControls />
        </>,
      );
    }

    it.each(["sbc85", "swtpc6800", "kim1", "mpf1", "sdk85", "et3400", "altair8800", "imsai8080"])("offers neither on the %s, whose display is drawn in the page", async (id) => {
      beside(id);

      await waitFor(() => expect(screen.getByRole("button", { name: "Save Screenshot" })).toBeDisabled());
      expect(screen.getByRole("button", { name: "Record Screen" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Save Screenshot" })).toHaveAttribute("title", expect.stringMatching(/^This machine has no screen to capture/));
    });

    it.each(["trs80-model1", "c64", "apple1"])("offers both on the %s, which has a screen", async (id) => {
      beside(id);

      await waitFor(() => expect(screen.getByRole("button", { name: "Save Screenshot" })).toBeEnabled());
      expect(screen.getByRole("button", { name: "Record Screen" })).toBeEnabled();
    });
  });

  it("downloads a PNG of the screen", async () => {
    const canvas = addDisplayCanvas();
    canvas.toBlob = (callback) => callback(new Blob(["png"], { type: "image/png" }));
    render(<EmulatorControls />);

    fireEvent.click(screen.getByTitle("Save screenshot"));

    await waitFor(() => expect(downloads[0]?.name).toMatch(/^screenshot-\d+\.png$/));
    expect(errors()).toEqual([]);
  });

  it("says so when the canvas yields no picture", async () => {
    const canvas = addDisplayCanvas();
    canvas.toBlob = (callback) => callback(null);
    render(<EmulatorControls />);

    fireEvent.click(screen.getByTitle("Save screenshot"));

    await waitFor(() => expect(errors()).toEqual(["No emulator screen to capture."]));
    expect(downloads).toHaveLength(0);
  });

  it("records the screen and downloads the WebM when stopped", () => {
    const { made, track } = fakeRecording();
    render(<EmulatorControls />);

    fireEvent.click(screen.getByTitle("Record screen"));
    fireEvent.click(screen.getByTitle("Stop recording"));

    expect(made).toEqual([{ mimeType: "video/webm", stopped: 1 }]);
    expect(downloads[0].name).toMatch(/^recording-\d+\.webm$/);
    expect(downloads[0].blob.type).toBe("video/webm");
    // The stream is let go of, so the browser stops capturing the canvas.
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(screen.getByTitle("Record screen")).toBeInTheDocument();
  });

  it("records as MP4 where the browser cannot make a WebM, and names the file for what it is", () => {
    // WebM was asked for by name. Where it cannot be made the constructor
    // throws, and the button did nothing: Safari was one such for years.
    const { made } = fakeRecording(["video/mp4"]);
    render(<EmulatorControls />);

    fireEvent.click(screen.getByTitle("Record screen"));
    fireEvent.click(screen.getByTitle("Stop recording"));

    expect(made).toEqual([{ mimeType: "video/mp4", stopped: 1 }]);
    expect(downloads[0].name).toMatch(/^recording-\d+\.mp4$/);
    expect(downloads[0].blob.type).toBe("video/mp4");
  });

  it("stops the recording and keeps it when the panel goes away mid-recording", () => {
    // Dragging the Emulator tab elsewhere unmounts its controls. The recorder
    // was dropped with them, still running, and what it had recorded was lost.
    const { made, track } = fakeRecording();
    const { unmount } = render(<EmulatorControls />);
    fireEvent.click(screen.getByTitle("Record screen"));

    unmount();

    expect(made).toEqual([{ mimeType: "video/webm", stopped: 1 }]);
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(downloads.map((download) => download.name)).toEqual([expect.stringMatching(/^recording-\d+\.webm$/)]);
  });

  it("stops nothing on the way out when nothing was being recorded", () => {
    const { made } = fakeRecording();
    render(<EmulatorControls />).unmount();

    expect(made).toEqual([]);
    expect(downloads).toEqual([]);
  });

  it.each([
    ["has no MediaRecorder", () => {
      const canvas = addDisplayCanvas();
      (canvas as unknown as { captureStream: () => MediaStream }).captureStream = () => ({ getTracks: () => [] }) as unknown as MediaStream;
    }],
    ["can record neither WebM nor MP4", () => void fakeRecording([])],
  ])("says so when the browser %s, where the button did nothing", (_what, arrange) => {
    arrange();
    render(<EmulatorControls />);

    fireEvent.click(screen.getByTitle("Record screen"));

    expect(errors()).toEqual(["Screen recording is not supported in this browser."]);
    // And the button has not flipped to "Stop recording" and left a dead control.
    expect(screen.getByTitle("Record screen")).toBeInTheDocument();
  });

});

describe("a dock panel that crashes", () => {
  /** A panel that throws until it is told to stop. */
  const fault = { on: true };
  function Panel() {
    if (fault.on) throw new Error("panel exploded");
    return <span>the panel</span>;
  }
  const toasts = () => useToastStore.getState().toasts.map((t) => `${t.type}: ${t.message}`);
  let quiet: jest.SpyInstance;

  beforeEach(() => {
    fault.on = true;
    useToastStore.setState({ toasts: [] });
    quiet = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => quiet.mockRestore());

  it("shows the panel when nothing goes wrong", () => {
    fault.on = false;
    render(
      <PanelBoundary>
        <Panel />
      </PanelBoundary>,
    );

    expect(screen.getByText("the panel")).toBeInTheDocument();
    expect(toasts()).toEqual([]);
  });

  it("is kept to that panel: its place says it crashed and why, and the rest of the dock stands", () => {
    render(
      <>
        <span>another panel</span>
        <PanelBoundary>
          <Panel />
        </PanelBoundary>
      </>,
    );

    expect(screen.getByText("Panel crashed")).toBeInTheDocument();
    expect(screen.getByText("panel exploded")).toBeInTheDocument();
    expect(screen.getByText("another panel")).toBeInTheDocument();
  });

  it("is said in a toast, since a crashed panel is one tab among many", () => {
    render(
      <PanelBoundary>
        <Panel />
      </PanelBoundary>,
    );

    expect(toasts()).toEqual(["error: Panel crashed: panel exploded"]);
  });

  it("comes back on Retry once what broke it is mended, and crashes again if it is not", () => {
    render(
      <PanelBoundary>
        <Panel />
      </PanelBoundary>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(screen.getByText("Panel crashed")).toBeInTheDocument();

    fault.on = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(screen.getByText("the panel")).toBeInTheDocument();
    expect(screen.queryByText("Panel crashed")).toBeNull();
  });
});
