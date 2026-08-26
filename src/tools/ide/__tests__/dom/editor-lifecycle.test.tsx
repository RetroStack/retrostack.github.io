/**
 * Reproducers for the two data-loss blockers.
 *
 * Both were silent: nothing threw, nothing was logged, and the user only discovered the
 * loss on a later reload. Each test below fails against the pre-fix behaviour.
 */
import "./setup";
import { useEffect } from "react";
import { render, act } from "@testing-library/react";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useAutoSave } from "@/tools/ide/lib/auto-save";
import { saveSource, saveSettings } from "@/tools/ide/lib/persistence";
import { resetStorageReports } from "@/tools/ide/lib/storage-report";
import type { CpuType, MachineConfig } from "@/tools/ide/lib/types/machine-config";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { encodeShareUrl } from "@/tools/ide/lib/url-share";

const SETTINGS_KEY = "retro-asm-ide:settings";
const srcKey = (id: string) => `retro-asm-ide:source:${id}`;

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

  it("does not flush a clean buffer", () => {
    useEditorStore.getState().hydrate();
    useEditorStore.setState({ machineId: "trs80-model1", source: "UNTOUCHED", dirty: false });
    useEditorStore.getState().switchMachine("c64", "m6502", "m6502-standard");
    expect(localStorage.getItem(srcKey("trs80-model1"))).toBeNull();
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

    it("applies a payload already sitting in the hash", () => {
      window.location.hash = shareHash("FROM THE HASH");

      expect(useEditorStore.getState().applyShareFromUrl()).toBe(true);
      expect(useEditorStore.getState().source).toBe("FROM THE HASH");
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
