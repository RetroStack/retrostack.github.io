/**
 * Reproducers for the two data-loss blockers.
 *
 * Both were silent: nothing threw, nothing was logged, and the user only discovered the
 * loss on a later reload. Each test below fails against the pre-fix behaviour.
 */
import "@/tools/ide/testing/dom-setup";
import { useEffect } from "react";
import { render, act } from "@testing-library/react";
import { useEditorStore, WELCOME_BASIC_SOURCE } from "@/tools/ide/store/editor-store";
import { leaveBasicWithoutDialect } from "@/tools/ide/lib/editor-mode";
import { useAutoSave } from "@/tools/ide/lib/auto-save";
import { saveSource } from "@/tools/ide/lib/persistence";
import { resetStorageReports } from "@/tools/ide/lib/storage-report";
import type { CpuType, MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { encodeShareUrl } from "@/tools/ide/lib/url-share";

const SETTINGS_KEY = "retrostack-ide-settings";
const srcKey = (id: string) => `retrostack-ide-source:${id}`;

/** Minimal host for the auto-save effects, standing in for page.tsx. */
function AutoSaveHost() {
  useAutoSave();
  return null;
}

/**
 * Mirrors page.tsx's real mount sequence: a hydrate effect and useAutoSave in the same
 * component. This is the arrangement the blockers lived in — passive effects flush in
 * registration order, so whichever writes first wins.
 */
function PageLikeHost() {
  useEffect(() => {
    useEditorStore.getState().hydrate();
  }, []);
  useAutoSave();
  return null;
}

beforeEach(() => {
  resetStorageReports();
});

describe("hydration ordering (BLOCKER 1)", () => {
  it("does not overwrite stored settings with defaults before reading them", () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ cpu: "m6502", syntaxVariant: "m6502-standard", machineId: "c64" }),
    );
    localStorage.setItem(srcKey("c64"), "; C64 PROGRAM\n");

    // Record the order of accesses to the settings key while mounting the page-like host.
    // This pins the ordering property itself, independent of any particular value:
    // the first thing that touches the settings key must be a read.
    const order: string[] = [];
    const realGet = Storage.prototype.getItem;
    const realSet = Storage.prototype.setItem;
    const getSpy = jest
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(function (this: Storage, k: string) {
        if (k === SETTINGS_KEY) order.push("get");
        return realGet.call(this, k);
      });
    const setSpy = jest
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(function (this: Storage, k: string, v: string) {
        if (k === SETTINGS_KEY) order.push("set");
        return realSet.call(this, k, v);
      });

    try {
      render(<PageLikeHost />);
      expect(order.length).toBeGreaterThan(0);
      expect(order[0]).toBe("get");
    } finally {
      getSpy.mockRestore();
      setSpy.mockRestore();
    }
  });

  it("restores the stored machine and its source rather than booting to the default", () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ cpu: "m6502", syntaxVariant: "m6502-standard", machineId: "c64" }),
    );
    localStorage.setItem(srcKey("c64"), "; C64 PROGRAM\n");

    render(<PageLikeHost />);

    const s = useEditorStore.getState();
    expect(s.machineId).toBe("c64");
    expect(s.source).toBe("; C64 PROGRAM\n");
    // And the stored record survived the mount.
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).machineId).toBe("c64");
  });

  it("ignores a stored machine id the build no longer ships", () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ cpu: "z80", syntaxVariant: "z80-zilog", machineId: "ghost-machine" }),
    );
    useEditorStore.getState().hydrate();
    expect(useEditorStore.getState().machineId).toBe("trs80-model1");
  });

  it("writes nothing to storage before hydrate() has run", () => {
    // The `hydrated` flag, not effect ordering, is the actual guarantee.
    render(<AutoSaveHost />);
    expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
  });
});

describe("machine switching (BLOCKER 2)", () => {
  it("writes the outgoing source under the OUTGOING machine's key", () => {
    saveSource("trs80-model1", "OLD TRS80");
    saveSource("c64", "C64 SOURCE");
    useEditorStore.getState().hydrate();

    useEditorStore.setState({ machineId: "trs80-model1", source: "EDITED", dirty: true });
    useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard");

    // Flush is synchronous — no debounce window in which the wrong key could win.
    expect(localStorage.getItem(srcKey("trs80-model1"))).toBe("EDITED");
    expect(localStorage.getItem(srcKey("c64"))).toBe("C64 SOURCE");
    expect(useEditorStore.getState().source).toBe("C64 SOURCE");
    expect(useEditorStore.getState().dirty).toBe(false);
  });

  it("does not let a pending debounce retarget the new machine's key", () => {
    jest.useFakeTimers();
    try {
      saveSource("c64", "C64 SOURCE");
      useEditorStore.getState().hydrate();
      render(<AutoSaveHost />);

      // act() so the store change actually flushes into the effect — without it the
      // debounce is never armed and the assertion would pass vacuously.
      act(() => {
        useEditorStore.setState({ machineId: "trs80-model1", source: "EDITED", dirty: true });
      });
      act(() => {
        useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard");
      });
      act(() => {
        jest.advanceTimersByTime(2000);
      });

      // This is the exact byte the old code destroyed.
      expect(localStorage.getItem(srcKey("c64"))).toBe("C64 SOURCE");
      // ...and the outgoing edit did land, under its own key.
      expect(localStorage.getItem(srcKey("trs80-model1"))).toBe("EDITED");
    } finally {
      jest.useRealTimers();
    }
  });

  it("aborts the switch when the outgoing program cannot be saved", () => {
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", source: "PRECIOUS", dirty: true });

    const spy = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      const ok = useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard");
      expect(ok).toBe(false);
      // Staying put is the correct outcome: never trade a write failure for silent loss.
      expect(useEditorStore.getState().machineId).toBe("trs80-model1");
      expect(useEditorStore.getState().source).toBe("PRECIOUS");
    } finally {
      spy.mockRestore();
    }
  });

  it("says so in one toast, each time the switch is tried", () => {
    // Two toasts said it between them, and the first was said only once: a
    // second try gave "machine not switched" with no reason.
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", source: "PRECIOUS", dirty: true });
    useToastStore.setState({ toasts: [] });
    const said = "Browser storage is full. The current program was not saved, so the machine was not switched. Delete saved programs (Load ▸ ×) or export your work to free space.";

    const spy = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard");
      expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual([said]);

      useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard");
      expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual([said, said]);
    } finally {
      spy.mockRestore();
    }
  });

  it("does not flush a clean buffer", () => {
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", source: "UNTOUCHED", dirty: false });
    useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard");
    expect(localStorage.getItem(srcKey("trs80-model1"))).toBeNull();
  });
});

describe("what a switch or a replacement leaves behind (both buffers)", () => {
  // The flush that guarded a machine switch covered the assembly buffer only,
  // and nothing guarded a replacement at all. Each case below lost or
  // misfiled something without a word.
  const basicKey = (id: string) => `retrostack-ide-basic-source:${id}`;

  it("saves the outgoing BASIC program under the outgoing machine's key", () => {
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", basicSource: "10 REM TRS-80", basicDirty: true });

    useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard");

    // It used to clear `basicDirty` and move on: the last half second of typing was gone.
    expect(localStorage.getItem(basicKey("trs80-model1"))).toBe("10 REM TRS-80");
    expect(localStorage.getItem(basicKey("c64"))).toBeNull();
  });

  it("shows the incoming machine its own BASIC program, never the outgoing one's", () => {
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", basicSource: "10 REM TRS-80", basicDirty: false });

    // The C64 has nothing stored. It kept showing the TRS-80's program, and
    // the first edit saved that under the C64's key.
    useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard");
    expect(useEditorStore.getState().basicSource).toBe(WELCOME_BASIC_SOURCE);

    localStorage.setItem(basicKey("trs80-model1"), "10 REM STORED");
    useEditorStore.getState().switchMachine("trs80-model1", "z80", "z80-zilog");
    expect(useEditorStore.getState().basicSource).toBe("10 REM STORED");
  });

  it("stays put when the outgoing BASIC program cannot be saved", () => {
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", basicSource: "10 REM PRECIOUS", basicDirty: true });
    const spy = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    try {
      expect(useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard")).toBe(false);
      expect(useEditorStore.getState().machineId).toBe("trs80-model1");
      expect(useEditorStore.getState().basicSource).toBe("10 REM PRECIOUS");
      expect(useEditorStore.getState().basicDirty).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it("writes an edit made just before the buffer is replaced", () => {
    // Loading an example, a saved file or a tutorial step inside the 500 ms
    // debounce: the pending write was cancelled and the edit never stored.
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", source: "; TYPED A MOMENT AGO", dirty: true });

    useEditorStore.getState().replaceSource("; AN EXAMPLE");

    expect(localStorage.getItem(srcKey("trs80-model1"))).toBe("; TYPED A MOMENT AGO");
    expect(useEditorStore.getState().source).toBe("; AN EXAMPLE");
    expect(useEditorStore.getState().dirty).toBe(false);
  });

  it("does the same for the BASIC buffer", () => {
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", basicSource: "10 REM TYPED", basicDirty: true });

    useEditorStore.getState().replaceBasicSource("10 REM EXAMPLE");

    expect(localStorage.getItem(basicKey("trs80-model1"))).toBe("10 REM TYPED");
    expect(useEditorStore.getState().basicSource).toBe("10 REM EXAMPLE");
  });

  it("brings the other machine's BASIC along when a saved file or a share moves the editor there", () => {
    localStorage.setItem(basicKey("c64"), "10 REM C64");
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", basicSource: "10 REM TRS-80", basicDirty: true });

    expect(useEditorStore.getState().openNamedSource("demo", "; C64 FILE", "c64")).toBe(true);
    expect(useEditorStore.getState().basicSource).toBe("10 REM C64");
    // The TRS-80's program was written before the editor left it.
    expect(localStorage.getItem(basicKey("trs80-model1"))).toBe("10 REM TRS-80");

    useEditorStore.setState({ basicSource: "10 REM C64, EDITED", basicDirty: true });
    expect(
      useEditorStore.getState().applyShare({ source: "; SHARED", machineId: "trs80-model1", cpu: "z80", syntax: "z80-zilog" }),
    ).toBe(true);
    expect(useEditorStore.getState().basicSource).toBe("10 REM TRS-80");
    expect(localStorage.getItem(basicKey("c64"))).toBe("10 REM C64, EDITED");
  });

  it("writes nothing before hydrate has read what is stored", () => {
    saveSource("trs80-model1", "STORED");
    useEditorStore.setState({ source: "DEFAULT", dirty: true });

    useEditorStore.getState().replaceSource("; AN EXAMPLE");

    expect(localStorage.getItem(srcKey("trs80-model1"))).toBe("STORED");
  });
});

describe("a machine that has no BASIC", () => {
  it("puts the editor back in assembly when the machine's config says so", () => {
    // Switching from a machine with BASIC to one without, in BASIC mode: the
    // editor stayed in a mode whose Build does nothing and says nothing.
    useEditorStore.setState({ machineId: "c64", editorMode: "basic" });

    leaveBasicWithoutDialect({ id: "c64", basicDialect: undefined } as unknown as MachineConfig);

    expect(useEditorStore.getState().editorMode).toBe("assembly");
  });

  it("leaves BASIC mode alone on a machine that has BASIC", () => {
    useEditorStore.setState({ machineId: "trs80-model1", editorMode: "basic" });

    leaveBasicWithoutDialect({ id: "trs80-model1", basicDialect: "trs80-level2" } as unknown as MachineConfig);

    expect(useEditorStore.getState().editorMode).toBe("basic");
  });

  it("ignores a config for a machine the editor has already left", () => {
    useEditorStore.setState({ machineId: "trs80-model1", editorMode: "basic" });

    leaveBasicWithoutDialect({ id: "c64", basicDialect: undefined } as unknown as MachineConfig);

    expect(useEditorStore.getState().editorMode).toBe("basic");
  });
});

describe("dirty semantics", () => {
  it("survives an assemble, so edits shortly before one are still written", () => {
    // setAssemblyResult used to clear `dirty`, which made the auto-save effect
    // early-return and its cleanup cancel the armed timer — losing the edit entirely.
    useEditorStore.getState().hydrate();
    useEditorStore.getState().setSource("TYPED");
    expect(useEditorStore.getState().dirty).toBe(true);

    useEditorStore.getState().setAssemblyResult({
      success: true,
      cpu: "z80",
      binary: new Uint8Array(),
      origin: 0,
      segments: [],
      symbols: new Map(),
      errors: [],
      sourceMap: [],
    });

    expect(useEditorStore.getState().dirty).toBe(true);
  });

  it("is cleared by a successful autosave, not by assembling", () => {
    jest.useFakeTimers();
    try {
      useEditorStore.getState().hydrate();
      render(<AutoSaveHost />);
      act(() => {
        useEditorStore.getState().setSource("TYPED");
      });
      act(() => {
        jest.advanceTimersByTime(2000);
      });
      expect(localStorage.getItem(srcKey("trs80-model1"))).toBe("TYPED");
      expect(useEditorStore.getState().dirty).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it("replaceSource does not mark the buffer dirty", () => {
    useEditorStore.getState().hydrate();
    useEditorStore.getState().replaceSource("LOADED FROM FILE", { fileName: "prog.asm" });
    expect(useEditorStore.getState().dirty).toBe(false);
    expect(useEditorStore.getState().fileName).toBe("prog.asm");
  });
});

describe("share links", () => {
  it("rejects a share naming an unknown machine", () => {
    const ok = useEditorStore.getState().applyShare({
      source: "X",
      machineId: "not-a-machine",
      cpu: "z80",
      syntax: "z80-zilog",
    });
    expect(ok).toBe(false);
    expect(useEditorStore.getState().source).not.toBe("X");
  });

  it("applies a valid share without marking it dirty", () => {
    const ok = useEditorStore.getState().applyShare({
      source: "SHARED",
      machineId: "c64",
      cpu: "m6502",
      syntax: "m6502-standard",
    });
    expect(ok).toBe(true);
    expect(useEditorStore.getState().source).toBe("SHARED");
    expect(useEditorStore.getState().dirty).toBe(false);
    expect(useEditorStore.getState().fileName).toBe("shared");
  });

  /**
   * A link pasted into a tab that already has the IDE open.
   *
   * `hydrate` reads the hash once and returns early on `hydrated` afterwards, and
   * nothing listened for the hash changing — so the address bar changed and the
   * editor did not. Opening the same link in a new tab worked, which is what
   * made it look like the feature was fine.
   */
  describe("applyShareFromUrl", () => {
    /** Put a share payload in the address bar and hand back the hash. */
    function shareHash(source: string, machineId = "c64") {
      const url = encodeShareUrl({
        source,
        machineId,
        cpu: "m6502",
        syntax: "m6502-standard",
      });
      return new URL(url).hash;
    }

    afterEach(() => {
      window.history.replaceState(null, "", window.location.pathname);
    });

    it("keeps the machine's other stored program when a link is what the page opens on", () => {
      // The link's machine was the default one, so nothing counted as arriving
      // anywhere and neither stored program was read. The BASIC buffer showed
      // the welcome text, and the first edit to it replaced the stored program.
      localStorage.setItem("retrostack-ide-basic-source:trs80-model1", "10 REM MY STORED BASIC");
      window.location.hash = new URL(
        encodeShareUrl({ source: "; SHARED", machineId: "trs80-model1", cpu: "z80", syntax: "z80-zilog" }),
      ).hash;

      useEditorStore.getState().hydrate();

      expect(useEditorStore.getState()).toMatchObject({ source: "; SHARED", basicSource: "10 REM MY STORED BASIC" });
    });

    it("opens a BASIC link on the BASIC buffer, with the machine's stored assembly program beside it", () => {
      saveSource("trs80-model1", "; MY STORED ASSEMBLY");
      window.location.hash = new URL(
        encodeShareUrl({
          source: "",
          machineId: "trs80-model1",
          cpu: "z80",
          syntax: "z80-zilog",
          mode: "basic",
          basicSource: "10 REM SHARED",
        }),
      ).hash;

      useEditorStore.getState().hydrate();

      expect(useEditorStore.getState()).toMatchObject({
        editorMode: "basic",
        basicSource: "10 REM SHARED",
        source: "; MY STORED ASSEMBLY",
      });
    });

    it("applies a payload already sitting in the hash", () => {
      window.location.hash = shareHash("FROM THE HASH");

      expect(useEditorStore.getState().applyShareFromUrl()).toBe(true);
      expect(useEditorStore.getState().source).toBe("FROM THE HASH");
    });

    it("says what editing the shared program replaces, without the machine's id", () => {
      // "your c64 program": the id the link carries, where the page shows the machine by its name.
      window.location.hash = shareHash("FROM THE HASH");

      useEditorStore.getState().applyShareFromUrl();

      expect(useToastStore.getState().toasts.at(-1)).toMatchObject({
        message: "Loaded the shared program. Editing it will replace the program you had for this machine.",
        type: "info",
      });
    });

    it("works after hydrate has already run", () => {
      useEditorStore.setState({ hydrated: true });
      window.location.hash = shareHash("PASTED LATER");

      expect(useEditorStore.getState().applyShareFromUrl()).toBe(true);
      expect(useEditorStore.getState().source).toBe("PASTED LATER");
    });

    it("clears the hash once the payload has been taken", () => {
      window.location.hash = shareHash("TAKEN");

      useEditorStore.getState().applyShareFromUrl();

      expect(window.location.hash).toBe("");
    });

    it("leaves a rejected link in the address bar", () => {
      // The hash used to be cleared first, so a link naming an unknown machine
      // reported the error and then erased the evidence: the user could not read
      // it, correct it or pass it on, and a refresh silently did nothing.
      const hash = shareHash("UNREACHABLE", "not-a-machine");
      window.location.hash = hash;
      const before = useEditorStore.getState().source;

      expect(useEditorStore.getState().applyShareFromUrl()).toBe(false);
      expect(window.location.hash).toBe(hash);
      expect(useEditorStore.getState().source).toBe(before);
    });

    // A link cut short was read as no link at all: the page opened on the program
    // from before, and nothing said a link had been tried and had failed.
    it("says a link that will not decode is damaged, and leaves it in the address bar", () => {
      const whole = shareHash("CUT SHORT");
      const damaged = whole.slice(0, whole.length - 9);
      window.location.hash = damaged;
      const before = useEditorStore.getState().source;

      expect(useEditorStore.getState().applyShareFromUrl()).toBe(false);

      expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ message: "This share link is damaged or incomplete. Your program is unchanged.", type: "error" });
      expect(window.location.hash).toBe(damaged);
      expect(useEditorStore.getState().source).toBe(before);
    });

    it("says nothing when there is no share in the hash", () => {
      const toasts = useToastStore.getState().toasts.length;
      window.location.hash = "#something-else";
      useEditorStore.getState().applyShareFromUrl();
      expect(useToastStore.getState().toasts).toHaveLength(toasts);
    });

    it("does nothing when there is no share in the hash", () => {
      window.location.hash = "#something-else";

      expect(useEditorStore.getState().applyShareFromUrl()).toBe(false);
      expect(window.location.hash).toBe("#something-else");
    });
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("flush on page hide (the only copy lives in localStorage)", () => {
  it("writes a dirty assembly buffer on pagehide before the debounce fires", () => {
    jest.useFakeTimers();
    try {
      useEditorStore.getState().hydrate();
      render(<AutoSaveHost />);
      act(() => {
        useEditorStore.setState({ machineId: "trs80-model1", source: "LAST KEYSTROKE", dirty: true });
      });
      act(() => {
        window.dispatchEvent(new Event("pagehide"));
      });
      expect(localStorage.getItem(srcKey("trs80-model1"))).toBe("LAST KEYSTROKE");
      expect(useEditorStore.getState().dirty).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it("writes dirty assembly and BASIC buffers when the page becomes hidden", async () => {
    jest.useFakeTimers();
    try {
      useEditorStore.getState().hydrate();
      render(<AutoSaveHost />);
      act(() => {
        useEditorStore.setState({
          machineId: "trs80-model1",
          source: "ASM EDIT", dirty: true,
          basicSource: "10 PRINT", basicDirty: true,
        });
      });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
      const { loadSource, loadBasicSource } = await import("@/tools/ide/lib/persistence");
      expect(loadSource("trs80-model1")).toBe("ASM EDIT");
      expect(loadBasicSource("trs80-model1")).toBe("10 PRINT");
      expect(useEditorStore.getState().dirty).toBe(false);
      expect(useEditorStore.getState().basicDirty).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it("writes nothing for a clean buffer", () => {
    useEditorStore.getState().hydrate();
    render(<AutoSaveHost />);
    const setSpy = jest.spyOn(Storage.prototype, "setItem");
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    const sourceWrites = setSpy.mock.calls.filter(([k]) => String(k).includes(":source:"));
    setSpy.mockRestore();
    expect(sourceWrites).toEqual([]);
  });
});

describe("binding the machine config", () => {
  /** Only the fields bindToMachineConfig reads; the rest of a MachineConfig is irrelevant here. */
  const configFor = (id: string, basicDialect?: string) => ({ id, basicDialect }) as MachineConfig;

  it("takes the BASIC dialect from the config, and drops it when the machine changes", () => {
    useEditorStore.getState().bindToMachineConfig(configFor("trs80-model1", "trs80-l2"));
    expect(useEditorStore.getState().basicDialect).toBe("trs80-l2");

    expect(useEditorStore.getState().switchMachine("apple1", "m6502", "m6502-standard")).toBe(true);
    expect(useEditorStore.getState().basicDialect).toBeNull();

    useEditorStore.getState().bindToMachineConfig(configFor("apple1"));
    expect(useEditorStore.getState().basicDialect).toBeNull();
  });

  it("ignores a config for a machine the editor has already left", () => {
    // The config import is async; a slow one for the previous machine must not win.
    useEditorStore.getState().bindToMachineConfig(configFor("c64", "c64-v2"));
    expect(useEditorStore.getState().basicDialect).toBeNull();
  });
});

describe("cpu and syntax validation on every entry point", () => {
  const configFor = (id: string, cpu: CpuType, defaultSyntax: SyntaxVariant) =>
    ({ id, cpu, defaultSyntax }) as MachineConfig;
  const TRS80 = configFor("trs80-model1", "z80", "z80-zilog");
  const C64 = configFor("c64", "m6510", "m6502-standard");
  const store = () => useEditorStore.getState();

  it("reconciles a stored cpu that is not the machine's once the config binds", () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ cpu: "m6502", syntaxVariant: "m6502-standard", machineId: "trs80-model1" }),
    );
    store().hydrate();
    store().bindToMachineConfig(TRS80);
    expect(store()).toMatchObject({ cpu: "z80", syntaxVariant: "z80-zilog" });
  });

  it("keeps a stored syntax variant the machine's cpu supports", () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ cpu: "z80", syntaxVariant: "z80-modern", machineId: "trs80-model1" }),
    );
    store().hydrate();
    store().bindToMachineConfig(TRS80);
    expect(store()).toMatchObject({ cpu: "z80", syntaxVariant: "z80-modern" });
  });

  it("moves a stored 8085 board off the 8080's syntax, the only one it used to have", () => {
    // Under that syntax the board assembled with the 8080's instruction table.
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ cpu: "i8085", syntaxVariant: "i8080-intel", machineId: "sdk85" }));
    store().hydrate();
    store().bindToMachineConfig(configFor("sdk85", "i8085", "i8085-intel"));
    expect(store()).toMatchObject({ machineId: "sdk85", cpu: "i8085", syntaxVariant: "i8085-intel" });
  });

  it("falls back to the machine default for a shared link naming an unknown syntax", () => {
    expect(store().applyShare({ source: "NOP", machineId: "trs80-model1", cpu: "z80", syntax: "nope" })).toBe(true);
    store().bindToMachineConfig(TRS80);
    expect(store()).toMatchObject({ cpu: "z80", syntaxVariant: "z80-zilog", source: "NOP" });
  });

  it("rejects opening a saved file that names a machine the build does not ship", () => {
    const { machineId, source } = store();
    expect(store().openNamedSource("old", "NOP", "ghost-machine")).toBe(false);
    expect(store()).toMatchObject({ machineId, source });
    expect(useToastStore.getState().toasts.at(-1)?.message).toMatch(/ghost-machine/);
  });

  it("rebinds cpu and syntax when a saved file moves the editor to another machine", () => {
    // A 6502 file opened under a Z80 machine used to keep assembling as Z80.
    expect(store().openNamedSource("c64 demo", "LDA #1", "c64")).toBe(true);
    store().bindToMachineConfig(C64);
    expect(store()).toMatchObject({ machineId: "c64", cpu: "m6510", syntaxVariant: "m6502-standard" });
  });

  it("keeps a valid stored triple across a cold reload", () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ cpu: "m6510", syntaxVariant: "m6502-dasm", machineId: "c64" }),
    );
    store().hydrate();
    expect(store()).toMatchObject({ machineId: "c64", cpu: "m6510", syntaxVariant: "m6502-dasm" });
    store().bindToMachineConfig(C64);
    expect(store()).toMatchObject({ machineId: "c64", cpu: "m6510", syntaxVariant: "m6502-dasm" });
  });
});
