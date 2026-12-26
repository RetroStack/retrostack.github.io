/**
 * Orchestration on the emulator page: what it boots, in what order, and what it tears
 * down. Every case here is a sequencing bug — nothing threw, and the UI looked fine.
 */
import "@/tools/ide/testing/dom-setup";
import { workerMockModule, workerCalls, resetWorkerCalls } from "@/tools/ide/testing/worker-mock";
import { stubGlobal, unstubAllGlobals } from "@/tools/ide/testing/stub-global";
import { render, act, fireEvent, waitFor, screen, within } from "@testing-library/react";
import { IDE_SHORTCUTS } from "@/tools/ide/lib/shortcuts";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

/**
 * Lets one test hand out promises it resolves by hand, to force out-of-order arrival.
 * The switch lives inside the mock factory (which runs as soon as anything requires
 * machine-manifest — the store reset in ./setup already does) and is read back through
 * the mocked module below.
 */
type ManifestSwitch = {
  real: (id: string) => Promise<MachineConfig | null>;
  override: null | ((id: string) => Promise<MachineConfig | null>);
};

jest.mock("@/tools/ide/lib/use-emulator-worker", () => workerMockModule());
jest.mock("@/tools/ide/components/layout/DockableLayout", () => ({ __esModule: true, default: () => null }));
jest.mock("@/tools/ide/lib/machine-manifest", () => {
  const actual = jest.requireActual<typeof import("@/tools/ide/lib/machine-manifest")>(
    "@/tools/ide/lib/machine-manifest",
  );
  const manifestSwitch = { real: actual.loadMachineConfig, override: null };
  return {
    ...actual,
    loadMachineConfig: (id: string) => (manifestSwitch.override ?? manifestSwitch.real)(id),
    manifestSwitch,
  };
});

import * as manifestModule from "@/tools/ide/lib/machine-manifest";
import { Page as Home } from "@/tools/ide/views/Page";

const mockManifest = (manifestModule as unknown as { manifestSwitch: ManifestSwitch }).manifestSwitch;
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { IDE_STORAGE_KEY_PROJECTS } from "@/tools/ide/lib/storage/keys";
import { useToastStore } from "@/tools/ide/store/toast-store";

const SETTINGS_KEY = "retrostack-ide-settings";

/**
 * Every command the page issued, by name: a wrapper's name, or the `type` of what `send`
 * posted. Assertions on plain wrapper names passed vacuously for anything the page sends
 * directly — "reset" is a `send`, so `not.toContain("reset")` could never fail.
 */
const commandsOf = () =>
  workerCalls.map((c) => (c.name === "send" ? (c.args[0] as { type: string }).type : c.name));

/** The commands this suite reasons about; the rest is refresh noise. */
const SEQUENCED = new Set(["reset", "loadSegments", "loadBasicProgram", "start"]);
const sequence = () => commandsOf().filter((name) => SEQUENCED.has(name));

async function renderPage() {
  await act(async () => {
    render(<Home />);
  });
}

beforeEach(() => {
  resetWorkerCalls();
  mockManifest.override = null;
});

describe("machine boot", () => {
  it("says so when the machine's config cannot be loaded", async () => {
    // The config is a chunk of the build. When it failed to load the emulator
    // stayed empty, and the only trace was an unhandled rejection in the console.
    mockManifest.override = () => Promise.reject(new Error("Loading chunk 12 failed"));

    await renderPage();

    await waitFor(() =>
      expect(useToastStore.getState().toasts.map((toast) => toast.message)).toContainEqual(expect.stringMatching(/^Could not load the machine [\w-]+: Loading chunk 12 failed$/)),
    );
    expect(commandsOf()).not.toContain("loadMachine");
  });

  it("boots exactly one machine, and it is the persisted one", async () => {
    // The first render carries the store's DEFAULT machineId; hydrate() replaces it in a
    // later commit. Booting off the unhydrated value meant every page load started the
    // default machine and then started the real one on top of it — two machines, two sets
    // of ROM fetches, and whichever finished last won.
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ cpu: "m6502", syntaxVariant: "m6502-standard", machineId: "c64" }),
    );

    const requested: string[] = [];
    const pending = new Map<string, (config: MachineConfig | null) => void>();
    mockManifest.override = (id) => {
      requested.push(id);
      return new Promise((resolve) => pending.set(id, resolve));
    };

    await renderPage();

    // Not just "one reached the worker" — one config was ever asked for.
    expect(requested).toEqual(["c64"]);

    await act(async () => {
      pending.get("c64")!(await mockManifest.real("c64"));
    });

    const loads = workerCalls.filter((c) => c.name === "loadMachine");
    expect(loads).toHaveLength(1);
    expect(JSON.parse(loads[0].args[0] as string).id).toBe("c64");
  });

  it("ignores a config that resolves after the user has switched away", async () => {
    const pending = new Map<string, (config: MachineConfig | null) => void>();
    mockManifest.override = (id) =>
      new Promise((resolve) => {
        pending.set(id, (config) => resolve(config));
      });

    await renderPage();
    expect(pending.has("trs80-model1")).toBe(true);

    await act(async () => {
      useEditorStore.getState().setMachineId("c64");
    });
    expect(pending.has("c64")).toBe(true);

    // Resolve the newer request first, then let the stale one land on top of it.
    const [trs80Config, c64Config] = await Promise.all([
      mockManifest.real("trs80-model1"),
      mockManifest.real("c64"),
    ]);
    await act(async () => {
      pending.get("c64")!(c64Config);
      pending.get("trs80-model1")!(trs80Config);
    });

    const loads = workerCalls.filter((c) => c.name === "loadMachine");
    expect(loads).toHaveLength(1);
    expect(JSON.parse(loads[0].args[0] as string).id).toBe("c64");
  });
});

describe("the stored projects", () => {
  it("are read as the page starts", async () => {
    const project = { id: "p1", name: "Demo", machineId: "trs80-model1", files: [{ name: "main.asm", content: "NOP" }], mainFile: "main.asm", createdAt: 1, updatedAt: 2 };
    localStorage.setItem(IDE_STORAGE_KEY_PROJECTS, JSON.stringify([project]));

    await renderPage();

    expect(useProjectStore.getState().projects).toEqual([project]);
  });
});

describe("the machine's breakpoints", () => {
  // The machine's hit counts come back into the list the page watches. They are nothing to tell the machine.
  it("are told to the machine when one changes, and not again when only its hit count comes in", async () => {
    await renderPage();
    act(() => useDebuggerStore.getState().addBreakpointAtAddress(0x4000));
    resetWorkerCalls();

    act(() => useDebuggerStore.getState().setBreakpointHits([{ address: 0x4000, count: 3 }]));
    expect(commandsOf()).not.toContain("setBreakpoints");

    act(() => useDebuggerStore.getState().setBreakpointAction(useDebuggerStore.getState().breakpoints[0].id, "log", "A"));
    expect(workerCalls.map((call) => call.args[0])).toContainEqual({ type: "setBreakpoints", breakpoints: [{ address: 0x4000, action: "log", logExpression: "A" }] });
  });
});

describe("build and run", () => {
  beforeEach(async () => {
    await renderPage();
    await waitFor(() => expect(useActionsStore.getState().onBuildAndRun).toBeTruthy());
    act(() => {
      useEditorStore.getState().setSource("NOP\n");
    });
    resetWorkerCalls();
  });

  it("resets before loading the program, not after", () => {
    // machine.reset() clears RAM. Loading the program and *then* resetting erased the
    // program that had just been loaded and started the CPU on an empty machine.
    act(() => {
      useActionsStore.getState().onBuildAndRun!();
    });

    expect(sequence()).toEqual(["reset", "loadSegments", "start"]);
  });

  it("starts without any setTimeout in between", () => {
    // The reset/start pair used to be separated by a 50ms timer. postMessage preserves
    // order, so the delay bought nothing and left a window where the machine was reset
    // but not running.
    jest.useFakeTimers();
    try {
      act(() => {
        useActionsStore.getState().onBuildAndRun!();
      });
      expect(commandsOf()).toContain("start");
    } finally {
      jest.useRealTimers();
    }
  });

  it("loads each segment of the build at its own address", () => {
    act(() => {
      useEditorStore.getState().setSource(".ORG 0x4000\n  NOP\n.ORG 0x0038\n  RET\n");
      useEditorStore.getState().setLoadAddress("");
    });
    resetWorkerCalls();

    act(() => {
      useActionsStore.getState().onAssemble!();
    });

    const [segments] = workerCalls.find((call) => call.name === "loadSegments")!.args as [{ address: number; bytes: Uint8Array }[]];
    expect(segments.map((segment) => [segment.address, [...segment.bytes]])).toEqual([[0x4000, [0x00]], [0x0038, [0xc9]]]);
  });

  it("moves every segment alike when the load address is not where the program starts", () => {
    act(() => {
      useEditorStore.getState().setSource(".ORG 0x4000\n  NOP\n.ORG 0x4100\n  RET\n");
      useEditorStore.getState().setLoadAddress("0x5000");
    });
    resetWorkerCalls();

    act(() => {
      useActionsStore.getState().onAssemble!();
    });

    const [segments] = workerCalls.find((call) => call.name === "loadSegments")!.args as [{ address: number; bytes: Uint8Array }[]];
    expect(segments.map((segment) => segment.address)).toEqual([0x5000, 0x5100]);
  });

  describe("the load address", () => {
    /** Build `source` with `loadAddress` in the field, from a clean slate. */
    function build(source: string, loadAddress: string) {
      act(() => {
        useEditorStore.getState().setSource(source);
        useEditorStore.getState().setLoadAddress(loadAddress);
        useToastStore.setState({ toasts: [] });
      });
      resetWorkerCalls();
      act(() => {
        useActionsStore.getState().onAssemble!();
      });
    }
    /** Where each segment went, or null when nothing was loaded. */
    const loadedAt = () => {
      const call = workerCalls.find((c) => c.name === "loadSegments");
      return call ? (call.args[0] as { address: number }[]).map((segment) => segment.address) : null;
    };
    const toasts = () => useToastStore.getState().toasts.map((toast) => toast.message);
    const problems = () => useEditorStore.getState().errors.map((e) => [e.severity, e.line, e.message]);

    it.each([
      ["$5000", 0x5000],
      ["5000h", 0x5000],
      ["0x5000", 0x5000],
      ["20480", 0x5000],
    ])("is read as the assembler reads a number: %s", (typed, address) => {
      // The field said "(hex)" and read decimal unless it began 0x. "$5000" and
      // "5000h" were not numbers to it, and the program went in at its origin.
      build(".ORG 0x4000\n  NOP\n", typed);

      expect(loadedAt()).toEqual([address]);
    });

    it.each([
      ["C000", "it was dropped, and the program went in at its origin"],
      ["12abc", "the program went in at 12"],
    ])("stops the build when it is %s, where %s", (typed) => {
      build(".ORG 0x4000\n  NOP\n", typed);

      const message = `Load address "${typed}" is not a number. Write 0xC000, $C000, C000h or 49152.`;
      expect(loadedAt()).toBeNull();
      expect(toasts()).toEqual([message]);
      expect(problems()).toEqual([["error", 0, message]]);
      expect(useEditorStore.getState().assemblyResult).toMatchObject({ success: false });
    });

    it("says so when the program is loaded somewhere it was not assembled for", () => {
      // A literal ORG other than the load address: every segment is moved, and
      // the jumps inside still point where the program was assembled for.
      build(".ORG 0x0400\n  JP 0x0400\n", "0x0200");

      const message =
        "Assembled for 0x0400 but loaded at 0x0200, the load address: its jumps and data addresses still point at 0x0400. Use {$ORG} as the origin, or set the load address to 0x0400.";
      expect(loadedAt()).toEqual([0x0200]);
      expect(toasts()).toContain(message);
      // It is in the Problems panel too, and in what an agent reads of the build.
      expect(problems()).toEqual([["warning", 0, message]]);
      expect(useEditorStore.getState().assemblyResult).toMatchObject({ success: true });
    });

    it.each([
      ["the origin is the load address", "0x4000"],
      ["the origin is {$ORG}", "0x5000"],
      ["no load address is given", ""],
    ])("says nothing of it when %s", (_when, typed) => {
      build(typed === "0x5000" ? ".ORG {$ORG}\n  NOP\n" : ".ORG 0x4000\n  NOP\n", typed);

      expect(problems()).toEqual([]);
      expect(toasts()).toEqual(["Assembled (1 byte)"]);
    });
  });

  it("does not touch the machine when the build fails", () => {
    act(() => {
      useEditorStore.getState().setSource("THIS IS NOT AN INSTRUCTION\n");
    });
    resetWorkerCalls();

    act(() => {
      useActionsStore.getState().onBuildAndRun!();
    });

    expect(commandsOf()).not.toContain("reset");
    expect(commandsOf()).not.toContain("loadSegments");
    expect(commandsOf()).not.toContain("start");
  });
});

describe("run in BASIC mode", () => {
  it("compiles, loads and starts", async () => {
    // Run read assemblyResult regardless of editor mode, and the BASIC path never sets
    // it — so Run and F5 silently did nothing for every BASIC program.
    await renderPage();
    await waitFor(() => expect(useActionsStore.getState().onRun).toBeTruthy());
    act(() => {
      useEditorStore.getState().setEditorMode("basic");
    });
    resetWorkerCalls();

    act(() => {
      useActionsStore.getState().onRun!();
    });

    expect(sequence()).toEqual(["loadBasicProgram", "start"]);
  });
});

describe("the ROM dialog's Cancel", () => {
  const loadedMachines = () => workerCalls.filter((c) => c.name === "loadMachine").map((c) => (JSON.parse(c.args[0] as string) as MachineConfig).id);

  afterEach(unstubAllGlobals);

  it("goes back to the machine that was working", async () => {
    // The machine being switched to was already written down as the last
    // working one by the time its ROMs turned out to be missing. Cancel then
    // had nowhere to go back to: it closed the dialog on a machine that cannot
    // boot, and the next page load put the dialog straight back up.
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ cpu: "i8080", syntaxVariant: "i8080-intel", machineId: "altair8800" }));
    stubGlobal("fetch", jest.fn(async () => ({ ok: false, status: 404 }) as Response));
    await renderPage();
    await waitFor(() => expect(loadedMachines()).toEqual(["altair8800"]));
    // The worker's answer: the Altair is up, and needs no ROM.
    await act(async () => {
      useEmulatorStore.setState({ loadedMachineId: "altair8800", missingRoms: [] });
    });

    // The KIM-1's monitor is in no repository.
    await act(async () => {
      useEditorStore.getState().switchMachine("kim1", "m6502", "m6502-standard");
    });
    await waitFor(() => expect(loadedMachines()).toEqual(["altair8800", "kim1"]));
    await act(async () => {
      useEmulatorStore.setState({ loadedMachineId: "kim1", missingRoms: ["monitor"] });
    });

    const cancel = await screen.findByRole("button", { name: "Cancel" });
    await act(async () => {
      cancel.click();
    });

    expect(useEditorStore.getState().machineId).toBe("altair8800");
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("goes back to a machine whose ROMs were found, as well as to one that needs none", async () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ cpu: "m6502", syntaxVariant: "m6502-standard", machineId: "apple1" }));
    // The Apple I's two ROMs are there; nothing else is.
    stubGlobal(
      "fetch",
      jest.fn(async (url: string) =>
        (url.includes("apple1")
          ? { ok: true, headers: { get: () => "application/octet-stream" }, arrayBuffer: async () => new Uint8Array(256).buffer }
          : { ok: false, status: 404 }) as unknown as Response,
      ),
    );
    await renderPage();
    await waitFor(() => expect(loadedMachines()).toEqual(["apple1"]));
    const apple1 = JSON.parse(workerCalls.find((c) => c.name === "loadMachine")!.args[0] as string) as MachineConfig;
    await act(async () => {
      useEmulatorStore.setState({ loadedMachineId: "apple1", missingRoms: apple1.roms.map((rom) => rom.componentId) });
    });
    await waitFor(() => expect(workerCalls.filter((c) => c.name === "loadRomBuffer").length).toBe(apple1.roms.length));

    await act(async () => {
      useEditorStore.getState().switchMachine("kim1", "m6502", "m6502-standard");
    });
    await waitFor(() => expect(loadedMachines()).toEqual(["apple1", "kim1"]));
    await act(async () => {
      useEmulatorStore.setState({ loadedMachineId: "kim1", missingRoms: ["monitor"] });
    });
    const cancel = await screen.findByRole("button", { name: "Cancel" });
    await act(async () => {
      cancel.click();
    });

    expect(useEditorStore.getState().machineId).toBe("apple1");
  });
});

describe("keyboard shortcuts", () => {
  it("steps out of a frame on Shift+F11 without also single-stepping", async () => {
    // The handler was a flat if-chain, so Shift+F11 matched both the F11 arm and the
    // Shift+F11 arm: every "step out" also executed one instruction.
    await renderPage();
    resetWorkerCalls();

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "F11", shiftKey: true }));
    });

    expect(commandsOf()).toEqual(["stepOut"]);
  });

  it("single-steps on a bare F11", async () => {
    await renderPage();
    resetWorkerCalls();

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "F11" }));
    });

    expect(commandsOf()).toEqual(["step"]);
  });

  /*
   * Step is one BASIC line while the BASIC Debug panel is in front. The
   * toolbar's button had that branch and F11 went straight to the
   * instruction step; and nothing said which panel was in front, so the
   * button never took it either.
   */
  describe("F11 in a BASIC program", () => {
    const MAP = [
      { basicLineNumber: 10, editorLine: 1, memoryAddress: 0x42e9, memorySize: 8 },
      { basicLineNumber: 20, editorLine: 2, memoryAddress: 0x42f1, memorySize: 8 },
    ];
    async function inBasic(panelInFront: string | null) {
      await renderPage();
      await waitFor(() => expect(useEditorStore.getState().basicDialect).toBeTruthy());
      act(() => {
        useEditorStore.getState().setEditorMode("basic");
        useDebuggerStore.setState({ basicSourceMap: MAP, activeDebugPanel: panelInFront });
      });
      resetWorkerCalls();
    }
    afterEach(() => act(() => useDebuggerStore.setState({ basicSourceMap: null, activeDebugPanel: null, basicBreakpoints: [] })));

    it("steps one line while the BASIC Debug panel is in front", async () => {
      await inBasic("basic-debug");

      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "F11" }));
      });

      expect(workerCalls.map((call) => call.args[0])).toEqual([{ type: "stepBasicLine", lineNumberAddress: 0x40a2, lineNumbers: [10, 20] }]);
    });

    it("steps one instruction while another panel is", async () => {
      await inBasic(null);

      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "F11" }));
      });

      expect(commandsOf()).toEqual(["step"]);
    });

    // The gutter toggled breakpoints that were sent nowhere.
    it("tells the machine of a BASIC breakpoint when the gutter sets one, and when it is taken away", async () => {
      await inBasic(null);

      act(() => useDebuggerStore.getState().toggleBasicBreakpoint(20));
      act(() => useDebuggerStore.getState().toggleBasicBreakpoint(20));

      expect(workerCalls.map((call) => call.args[0])).toEqual([
        { type: "setBasicBreakpoints", lineNumberAddress: 0x40a2, lines: [20] },
        { type: "setBasicBreakpoints", lineNumberAddress: 0x40a2, lines: [] },
      ]);
    });
  });
});

/**
 * Ctrl+B from inside the editor.
 *
 * Monaco stops propagation of the keystrokes it recognises, and the page's
 * shortcut handler was a bubble-phase window listener — so the tool's primary
 * action, advertised in the status bar, the Output placeholder, the shortcuts
 * modal and the README, did nothing from the one place the user types. Ctrl+
 * Shift+B, F5, F10 and F11 all bubbled through fine, which is what made it look
 * like the shortcut worked.
 */
describe("shortcuts reach the page from inside the editor", () => {
  /**
   * A stand-in for Monaco: an element that swallows keydown on the way up.
   * Returns a dispatcher that fires from inside it.
   */
  function monacoLike() {
    const host = document.createElement("div");
    host.className = "monaco-editor";
    document.body.appendChild(host);
    host.addEventListener("keydown", (e) => e.stopPropagation());
    return {
      press: (init: KeyboardEventInit) => {
        act(() => {
          host.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ...init }));
        });
      },
      cleanup: () => host.remove(),
    };
  }

  /** The page, with a machine up and a source that assembles. */
  async function readyPage() {
    await renderPage();
    await waitFor(() => expect(useActionsStore.getState().onBuildAndRun).toBeTruthy());
    act(() => {
      useEditorStore.getState().setSource("NOP\n");
    });
  }

  it("assembles on Ctrl+B typed in the editor", async () => {
    await readyPage();
    const editor = monacoLike();
    resetWorkerCalls();

    editor.press({ key: "b", ctrlKey: true });

    // Assemble loads the program into the machine without starting it.
    expect(sequence()).toContain("loadSegments");
    expect(sequence()).not.toContain("start");
    editor.cleanup();
  });

  it("builds and runs on Ctrl+Shift+B typed in the editor", async () => {
    await readyPage();
    const editor = monacoLike();
    resetWorkerCalls();

    editor.press({ key: "B", ctrlKey: true, shiftKey: true });

    expect(sequence()).toEqual(["reset", "loadSegments", "start"]);
    editor.cleanup();
  });

  /*
   * Ctrl+S was caught and thrown away: it kept the browser's "save this web
   * page" away and did nothing else, in an editor where everybody presses it.
   * It opens the toolbar's Save prompt, which is what asks before writing
   * over a saved program.
   */
  describe("Ctrl+S", () => {
    /** Press it on the window; true when the page kept the browser from acting on it. */
    const pressOnPage = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ctrlKey: true, ...init });
      act(() => {
        window.dispatchEvent(event);
      });
      return event.defaultPrevented;
    };
    const savePrompts = () => screen.queryAllByRole("heading", { name: "Save Program" }).length;

    it("opens the Save prompt when typed in the editor", async () => {
      await readyPage();
      const editor = monacoLike();
      expect(savePrompts()).toBe(0);

      editor.press({ key: "s", ctrlKey: true, cancelable: true });

      expect(savePrompts()).toBe(1);
      editor.cleanup();
    });

    it("opens it from anywhere on the page, and keeps the browser's own Save away", async () => {
      await readyPage();

      expect(pressOnPage({ key: "s" })).toBe(true);

      expect(savePrompts()).toBe(1);
    });

    it("opens it with Caps Lock on", async () => {
      await readyPage();

      expect(pressOnPage({ key: "S" })).toBe(true);

      expect(savePrompts()).toBe(1);
    });

    it("opens one prompt however often it is pressed, and none over another dialog", async () => {
      await readyPage();
      pressOnPage({ key: "s" });
      pressOnPage({ key: "s" });
      expect(savePrompts()).toBe(1);

      // Close it, open the shortcuts sheet, and press again: the sheet is what is open.
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(savePrompts()).toBe(0);
      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true }));
      });
      expect(pressOnPage({ key: "s" })).toBe(true);
      expect(savePrompts()).toBe(0);
    });

    it("leaves Ctrl+Shift+S to the download it has always been", async () => {
      await readyPage();
      // jsdom has no object URLs; the download makes one for the file it hands over,
      // and lets go of it on the next turn of the clock.
      const made: Blob[] = [];
      const released = jest.fn();
      Object.assign(URL, { createObjectURL: (blob: Blob) => (made.push(blob), "blob:test"), revokeObjectURL: released });
      try {
        pressOnPage({ key: "S", shiftKey: true });

        expect(savePrompts()).toBe(0);
        expect(made).toHaveLength(1);
        await waitFor(() => expect(released).toHaveBeenCalledWith("blob:test"));
      } finally {
        Reflect.deleteProperty(URL, "createObjectURL");
        Reflect.deleteProperty(URL, "revokeObjectURL");
      }
    });

    it("says there is no binary when Ctrl+Shift+E is pressed before anything is built", async () => {
      // The key did nothing, and nothing said why.
      await readyPage();
      useEditorStore.setState({ assemblyResult: null });
      useToastStore.setState({ toasts: [] });

      pressOnPage({ key: "E", shiftKey: true });

      expect(useToastStore.getState().toasts.map((toast) => `${toast.type}: ${toast.message}`)).toEqual([
        "info: There is no binary to download yet. Assemble the program first.",
      ]);
    });
  });

  it("builds without a toast when auto-assemble does it, and still shows the problems", async () => {
    // A second after each edit, with the line half typed: every pause left an error toast that stayed.
    await readyPage();
    act(() => {
      useEditorStore.setState({ autoAssemble: true, assemblyResult: null });
      useToastStore.setState({ toasts: [] });
    });

    act(() => {
      useEditorStore.getState().setSource("  THIS IS NOT AN INSTRUCTION\n");
    });

    await waitFor(() => expect(useEditorStore.getState().assemblyResult?.success).toBe(false), { timeout: 4000 });
    expect(useEditorStore.getState().errors).not.toHaveLength(0);
    expect(useToastStore.getState().toasts).toEqual([]);
    act(() => useEditorStore.setState({ autoAssemble: false }));
  });

  it("still works from outside the editor", async () => {
    await readyPage();
    resetWorkerCalls();

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "b", ctrlKey: true }));
    });

    expect(sequence()).toContain("loadSegments");
  });
});

describe("action registry lifetime", () => {
  it("clears its callbacks when the page unmounts", async () => {
    // The store is a module singleton and outlives the page. Stale callbacks keep the
    // machine config, the last assembled binary and a terminated worker alive, and any
    // component reading the store still renders its buttons as live.
    let unmount: () => void = () => {};
    await act(async () => {
      unmount = render(<Home />).unmount;
    });
    await waitFor(() => expect(useActionsStore.getState().onRun).toBeTruthy());

    act(() => unmount());

    const actions = useActionsStore.getState();
    expect(actions.onRun).toBeNull();
    expect(actions.onAssemble).toBeNull();
    expect(actions.onBuildAndRun).toBeNull();
    expect(actions.send).toBeNull();
  });
});

describe("held keys are released when input can no longer reach the machine", () => {
  const releaseAllCalls = () =>
    workerCalls.filter((c) => c.name === "send" && (c.args[0] as { type: string })?.type === "releaseAllKeys");

  async function renderBootedPage() {
    await renderPage();
    await waitFor(() => expect(commandsOf()).toContain("loadMachine"));
    await waitFor(() => expect(useEmulatorStore.getState().runState).toBeDefined());
    resetWorkerCalls();
  }

  it("on window blur and when the page is hidden", async () => {
    await renderBootedPage();
    await act(async () => { window.dispatchEvent(new Event("blur")); });
    expect(releaseAllCalls()).toHaveLength(1);

    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    expect(releaseAllCalls()).toHaveLength(2);
  });

  it("when the machine stops running (pause, breakpoint, step)", async () => {
    await renderBootedPage();
    await act(async () => { useEmulatorStore.setState({ runState: "running" }); });
    resetWorkerCalls();
    await act(async () => { useEmulatorStore.setState({ runState: "paused" }); });
    expect(releaseAllCalls()).toHaveLength(1);
  });
});

describe("a character set chosen from a bank that is not there", () => {
  afterEach(() => useMachineOptionsStore.setState({ charRom: null }));

  it("is said once, by the file's name, and the choice is left as it is", async () => {
    // /roms is the user's to fill. Nothing was said, and the screen went blank.
    const warned = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    await renderPage();
    await waitFor(() => expect(commandsOf()).toContain("loadMachine"));

    // As the Config panel's choice of a character set does.
    await act(async () => {
      useMachineOptionsStore.getState().setCharRom({ mode: "named", bits: 0, named: 1 });
    });

    await waitFor(() =>
      expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual([expect.stringMatching(/\/roms\/trs80-charrom-bank\.bin could not be loaded/)]),
    );
    expect(useMachineOptionsStore.getState().charRom).toEqual({ mode: "named", bits: 0, named: 1 });
    warned.mockRestore();
  });
});

describe("the ? that opens the shortcuts sheet", () => {
  const keyDowns = () => workerCalls.filter((c) => c.name === "send" && (c.args[0] as { type: string })?.type === "keyDown");
  const sheet = () => screen.queryByText("Keyboard Shortcuts");

  /** "?" as the browser delivers it to whatever has the focus. */
  const press = (target: EventTarget = document.body) => {
    const event = new KeyboardEvent("keydown", { key: "?", bubbles: true, cancelable: true });
    act(() => {
      target.dispatchEvent(event);
    });
    return event;
  };

  async function renderBootedPage() {
    await renderPage();
    await waitFor(() => expect(commandsOf()).toContain("loadMachine"));
    await waitFor(() => expect(useEmulatorStore.getState().runState).toBeDefined());
    resetWorkerCalls();
  }

  it("goes to the machine while the machine runs: it is PRINT on a TRS-80", async () => {
    // The page took it at the window before anything else saw it, so the
    // running machine never got a ? and the sheet opened over it instead.
    await renderBootedPage();
    await act(async () => {
      useEmulatorStore.setState({ runState: "running" });
    });
    resetWorkerCalls();

    press();

    expect(keyDowns().length).toBeGreaterThan(0);
    expect(sheet()).toBeNull();
  });

  it("opens the sheet when nothing is taking keys, and closes it again", async () => {
    await renderBootedPage();

    press();
    expect(sheet()).not.toBeNull();

    press();
    expect(sheet()).toBeNull();
  });

  it("opens the sheet the other editors have, with every IDE shortcut on it", async () => {
    // The IDE drew a sheet of its own in its own modal: no tip, another
    // button, another layout from the character and binary editors' sheets.
    await renderBootedPage();

    press();

    const dialog = screen.getByRole("dialog", { name: "Keyboard Shortcuts" });
    expect(within(dialog).getByRole("button", { name: "Got it" })).toBeInTheDocument();
    for (const group of IDE_SHORTCUTS) {
      expect(within(dialog).getByRole("heading", { name: group.category })).toBeInTheDocument();
      for (const item of group.items) {
        const row = within(dialog).getByText(item.action).parentElement!;
        expect([item.action, row.querySelector("kbd")?.textContent]).toEqual([item.action, item.keys]);
      }
    }

    fireEvent.click(within(dialog).getByRole("button", { name: "Got it" }));
    expect(sheet()).toBeNull();
  });

  it("is a character in a field somebody is typing in", async () => {
    await renderBootedPage();
    const field = document.createElement("input");
    document.body.appendChild(field);

    const typed = press(field);

    expect(typed.defaultPrevented).toBe(false);
    expect(sheet()).toBeNull();
    field.remove();
  });

  it("closes the open sheet whatever else would have taken it", async () => {
    await renderBootedPage();
    press();
    expect(sheet()).not.toBeNull();
    await act(async () => {
      useEmulatorStore.setState({ runState: "running" });
    });
    resetWorkerCalls();

    press();

    expect(sheet()).toBeNull();
    expect(keyDowns()).toEqual([]);
  });
});

describe("keys pressed while the machine runs", () => {
  const sentKeys = (type: "keyDown" | "keyUp") =>
    workerCalls.filter((c) => c.name === "send" && (c.args[0] as { type: string })?.type === type).map((c) => (c.args[0] as { key: string }).key);

  const press = (key: string, target: EventTarget, type: "keydown" | "keyup" = "keydown") => {
    const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true });
    act(() => {
      target.dispatchEvent(event);
    });
    return event;
  };

  async function renderRunningPage() {
    await renderPage();
    await waitFor(() => expect(commandsOf()).toContain("loadMachine"));
    await act(async () => {
      useEmulatorStore.setState({ runState: "running" });
    });
    resetWorkerCalls();
  }

  const added: HTMLElement[] = [];
  const add = <T extends HTMLElement>(element: T, parent: HTMLElement = document.body) => {
    parent.appendChild(element);
    added.push(element);
    return element;
  };
  afterEach(() => {
    for (const element of added.splice(0)) element.remove();
  });

  it("reach the machine from the page", async () => {
    await renderRunningPage();

    const typed = press("a", document.body);

    expect(sentKeys("keyDown")).toEqual(["a"]);
    expect(typed.defaultPrevented).toBe(true);
  });

  it("stay in a field somebody is typing in", async () => {
    // Every key went to the machine and was taken from the page: a name typed
    // into Save As, or a breakpoint's condition, arrived with letters missing.
    await renderRunningPage();
    const field = add(document.createElement("input"));

    const typed = ["s", "a", "v", "e", " ", "1", "Enter", "Backspace"].map((key) => press(key, field));

    expect(sentKeys("keyDown")).toEqual([]);
    expect(typed.map((event) => event.defaultPrevented)).toEqual(typed.map(() => false));
  });

  it("stay in a dialog, and stay off the machine while one is open", async () => {
    await renderRunningPage();
    const dialog = add(document.createElement("div"));
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    const ok = add(document.createElement("button"), dialog);

    const inDialog = press("Enter", ok);
    const behindIt = press("a", document.body);

    expect(sentKeys("keyDown")).toEqual([]);
    expect([inDialog.defaultPrevented, behindIt.defaultPrevented]).toEqual([false, false]);
  });

  it("press a button somebody tabbed to, on Space and Enter, and go to the machine otherwise", async () => {
    await renderRunningPage();
    const button = add(document.createElement("button"));
    button.focus();

    const pressed = [press("Enter", button), press(" ", button)];
    press("a", button);

    expect(pressed.map((event) => event.defaultPrevented)).toEqual([false, false]);
    expect(sentKeys("keyDown")).toEqual(["a"]);
  });

  it("are let go on the machine wherever they are let go on the page", async () => {
    // A key held on the machine and released in a field would stay down for good.
    await renderRunningPage();
    const field = add(document.createElement("input"));
    press("a", document.body);

    press("a", field, "keyup");

    expect(sentKeys("keyUp")).toEqual(["a"]);
  });
});
