/**
 * Orchestration on the emulator page: what it boots, in what order, and what it tears
 * down. Every case here is a sequencing bug — nothing threw, and the UI looked fine.
 */
import "./setup";
import { workerMockModule, workerCalls, resetWorkerCalls } from "./helpers/worker-mock";
import { render, act, waitFor, screen } from "@testing-library/react";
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
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

const SETTINGS_KEY = "retro-asm-ide:settings";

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
