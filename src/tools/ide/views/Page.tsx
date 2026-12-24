"use client";

import "@/tools/ide/styles/ide.css";
import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Toolbar from "@/tools/ide/components/ui/Toolbar";
import { ToolLayout } from "@/layout/ToolLayout";
import { useScreensaverInhibit } from "@/core/screensaver/hooks/useScreensaverInhibit";
import StatusBar from "@/tools/ide/components/ui/StatusBar";
import RomUploadDialog from "@/tools/ide/components/ui/RomUploadDialog";
import KeyboardShortcutsModal from "@/tools/ide/components/ui/KeyboardShortcutsModal";
import ToastContainer from "@/tools/ide/components/ui/ToastContainer";
import DockableLayout from "@/tools/ide/components/layout/DockableLayout";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { isHelpKeyTarget, isMachineKey } from "@/tools/ide/lib/shortcuts";
import { lineAddresses } from "@/tools/ide/lib/breakpoint-lines";
import { useDebuggerStore, setWriteMemory, setRefreshMemory, setReadMemory } from "@/tools/ide/store/debugger-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { useEmulatorWorker } from "@/tools/ide/lib/use-emulator-worker";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { relocateSegments } from "@/tools/ide/lib/core/assembler/segments";
import { compileBasic } from "@/tools/ide/lib/core/basic/basic-compiler";
import { getDialect } from "@/tools/ide/lib/core/basic/dialects";
import { expandMacros, buildMacroVars } from "@/tools/ide/lib/macro-expand";
import { loadedElsewhere, notALoadAddress, resolveLoadAddress } from "@/tools/ide/lib/load-address";
import { parseNum } from "@/tools/ide/lib/parse-num";
import type { AssemblerResult } from "@/tools/ide/lib/types/assembler";
import { useAutoSave } from "@/tools/ide/lib/auto-save";
import { downloadBuiltBinary, downloadProgram, showOpenedProgram } from "@/tools/ide/lib/programs";
import { loadMachineRoms } from "@/tools/ide/lib/rom-loader";
import { createKeyboardHandler } from "@/tools/ide/lib/keyboard-handler";
import { leaveBasicWithoutDialect } from "@/tools/ide/lib/editor-mode";
import { useToastStore } from "@/tools/ide/store/toast-store";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { getCpu } from "@/tools/ide/lib/cpu/registry";
import { loadMachineConfig } from "@/tools/ide/lib/machine-manifest";
import { charRomForChoice, loadCharRomBank, type CharRomBank } from "@/tools/ide/lib/char-rom-bank";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { AgentPrograms, type IdeAgentState } from "@/tools/ide/views/ideAgentState";
import { useIdeDebugAgentTools } from "@/tools/ide/views/useIdeDebugAgentTools";
import { useIdeDeviceAgentTools } from "@/tools/ide/views/useIdeDeviceAgentTools";
import { useIdeFileAgentTools } from "@/tools/ide/views/useIdeFileAgentTools";
import { useIdeProgramAgentTools } from "@/tools/ide/views/useIdeProgramAgentTools";
import { errorMessage } from "@/core/lib/errors";

export function Page() {
  const router = useRouter();
  const { source, machineId, assemblyResult, setAssemblyResult, setAssembling } = useEditorStore();
  const hydrated = useEditorStore((s) => s.hydrated);
  const runState = useEmulatorStore((s) => s.runState);

  // A running emulator is not an idle page - someone is watching it. Without
  // this the screensaver drops over a machine mid-run after five minutes.
  useScreensaverInhibit("ide-emulator", runState === "running");
  const missingRoms = useEmulatorStore((s) => s.missingRoms);
  const worker = useEmulatorWorker();
  const [machineConfig, setMachineConfig] = useState<MachineConfig | null>(null);
  // The build reads the machine through this, so a build right after a switch uses the new one.
  const machineConfigRef = useRef<MachineConfig | null>(null);
  useEffect(() => {
    machineConfigRef.current = machineConfig;
  }, [machineConfig]);
  const [dialogMissing, setDialogMissing] = useState<string[]>([]);
  const [lowercaseMod, setLowercaseMod] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const romLoadAttempted = useRef(false);
  // The last machine that came up with every required ROM present, so cancelling
  // the ROM dialog has somewhere to go back to. Seeded from the machine that is
  // already loaded, which is the one the user was using before the switch.
  const lastGoodMachine = useRef<MachineConfig | null>(null);

  // Read persisted state back BEFORE auto-save is registered. Effect order alone is not
  // the guarantee — the store's `hydrated` flag is — but registering hydrate first means
  // the flag flips in the same commit, so nothing is skipped on the first pass.
  useEffect(() => {
    useEditorStore.getState().hydrate();
    // Only a link to a BASIC program, read from the address bar, has put the
    // editor in BASIC mode by now: nothing else is in that mode on arrival.
    if (useEditorStore.getState().editorMode === "basic") showOpenedProgram();
  }, []);

  // A share link pasted into a tab that already has the IDE open. `hydrate` runs
  // once and returns early afterwards, so without this the address bar changed
  // and nothing else did — the link only worked in a fresh tab.
  useEffect(() => {
    const onHashChange = () => {
      if (useEditorStore.getState().applyShareFromUrl()) showOpenedProgram();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // Auto-save
  useAutoSave();

  // Auto-assemble on source change (when enabled)
  const autoAssembleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const unsub = useEditorStore.subscribe((state, prevState) => {
      if (!state.autoAssemble) return;
      if (state.source !== prevState.source || state.basicSource !== prevState.basicSource) {
        if (autoAssembleTimerRef.current) clearTimeout(autoAssembleTimerRef.current);
        autoAssembleTimerRef.current = setTimeout(() => {
          useActionsStore.getState().onAssemble?.();
        }, 1000);
      }
    });
    return () => { unsub(); if (autoAssembleTimerRef.current) clearTimeout(autoAssembleTimerRef.current); };
  }, []);

  // Load machine when machineId changes.
  //
  // Gated on `hydrated`: the first render carries the store's DEFAULT machineId, and
  // hydrate() replaces it in a later commit — so without the gate every page load booted
  // the default machine, then booted the persisted one on top of it. Two machines per
  // load, and the first one's ROM fetches raced the second one's.
  // The per-machine UI state resets in the same render that carries the new machineId
  // (previous-value pattern) rather than one commit later from the effect.
  const [resetForMachine, setResetForMachine] = useState<string | null>(null);
  if (hydrated && resetForMachine !== machineId) {
    setResetForMachine(machineId);
    setDialogMissing([]);
    setLowercaseMod(false);
  }
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    romLoadAttempted.current = false;
    useMachineOptionsStore.getState().resetForMachine();
    loadMachineConfig(machineId).then((config) => {
      // The config import is async, so a fast second switch can resolve out of order and
      // hand the worker the machine the user just navigated away from.
      if (cancelled || !config) return;
      setMachineConfig(config);
      useEditorStore.getState().bindToMachineConfig(config);
      if (config.programLoad?.address) {
        useEditorStore.getState().setDefaultLoadAddress(String(config.programLoad.address));
      }
      worker.loadMachine(JSON.stringify(config));
    }).catch((e) => {
      // The config is a chunk of the build, which can fail to load after a deploy or offline.
      if (!cancelled) useToastStore.getState().addToast(`Could not load the machine ${machineId}: ${errorMessage(e)}`, "error");
    });
    return () => { cancelled = true; };
  }, [machineId, hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  // A machine without BASIC cannot show the BASIC editor, however the editor
  // came to be in that mode: a machine switch, a saved program or a share link.
  const editorMode = useEditorStore((s) => s.editorMode);
  useEffect(() => {
    if (machineConfig) leaveBasicWithoutDialect(machineConfig);
  }, [machineConfig, editorMode]);

  // The character set chosen from the machine's bank, once the bank has loaded.
  const charRomChoice = useMachineOptionsStore((s) => s.charRom);
  const charRomBank = machineConfig?.display?.characterRomBank;
  const [loadedBank, setLoadedBank] = useState<{ bank: CharRomBank; data: Uint8Array | null } | null>(null);
  const wantsBank = charRomChoice !== null;
  useEffect(() => {
    if (!wantsBank || !charRomBank || loadedBank?.bank === charRomBank) return;
    let cancelled = false;
    void loadCharRomBank(charRomBank).then((data) => {
      if (cancelled) return;
      setLoadedBank({ bank: charRomBank, data });
      // Said once for the bank: the choice stays, and the machine's own set is what is drawn.
      if (!data) useToastStore.getState().addToast(`The character sets in /roms/${charRomBank.file ?? ""} could not be loaded. The machine's own set is shown.`, "error");
    });
    return () => { cancelled = true; };
  }, [wantsBank, charRomBank, loadedBank]);
  const charRomOverride = useMemo(
    () => (charRomBank && loadedBank?.bank === charRomBank ? charRomForChoice(loadedBank.data, charRomBank, charRomChoice) : null),
    [charRomBank, loadedBank, charRomChoice],
  );

  // When worker reports missing ROMs, try auto-loading from IndexedDB/fetch
  useEffect(() => {
    if (missingRoms.length === 0 || !machineConfig || romLoadAttempted.current) return;
    romLoadAttempted.current = true;

    loadMachineRoms(machineConfig, (componentId, data) => {
      worker.loadRomBuffer(componentId, data);
    })
      .then((report) => {
        // Every ROM it asked for was found: this machine works.
        if (report.missing.length === 0) lastGoodMachine.current = machineConfig;
        setDialogMissing(report.missing);
        // A ROM that came back as an HTML error page or an empty body is not "missing" —
        // it is misconfigured, and saying so is more useful than an upload prompt.
        for (const problem of report.errors) {
          useToastStore.getState().addToast(problem, "error");
        }
      })
      .catch((e) => {
        useToastStore
          .getState()
          .addToast(`ROM loading failed: ${errorMessage(e)}`, "error");
      });
  }, [missingRoms, machineConfig, worker]);

  // Remember the last machine that came up complete. This is what "Cancel" in the
  // ROM dialog returns to, so a user who wandered into a ROM-gated machine lands
  // back on a working one rather than on a machine that cannot boot.
  //
  // A machine has come up complete once the worker has loaded it and asked for
  // no ROM (here), or once every ROM it asked for was found (above). It used to
  // be written down as soon as its config arrived, before anything was known
  // about its ROMs - so by the time the dialog opened, the machine to go back
  // to was the one the dialog was about, and Cancel went nowhere.
  const loadedMachineId = useEmulatorStore((s) => s.loadedMachineId);
  useEffect(() => {
    if (machineConfig && loadedMachineId === machineConfig.id && missingRoms.length === 0) {
      lastGoodMachine.current = machineConfig;
    }
  }, [machineConfig, loadedMachineId, missingRoms]);

  /**
   * Leave a machine whose ROMs are not available.
   *
   * The dialog is dismissed either way — that is the point, it used to have no
   * exit at all. Reverting the machine on top of that matters because `machineId`
   * is persisted: without it, the next page load re-selects the ROM-gated machine
   * and puts the dialog straight back up.
   */
  const handleRomDialogCancel = useCallback(() => {
    setDialogMissing([]);
    const previous = lastGoodMachine.current;
    if (previous && previous.id !== machineId) {
      useEditorStore.getState().switchMachine(previous.id, previous.cpu, previous.defaultSyntax);
    }
  }, [machineId]);

  /**
   * Assemble (or compile) the current buffer and push the result into the worker.
   *
   * `resetFirst` resets the machine AFTER a successful build and BEFORE the program is
   * loaded. Order matters: machine.reset() clears RAM, so Build & Run used to load the
   * program and then immediately erase it, starting the CPU on an empty machine. Doing it
   * here rather than in the caller also means a failed build resets nothing.
   *
   * Returns whether the build succeeded, so callers can decide whether to start.
   *
   * Everything it builds from is read when it runs, not when it was created: the source,
   * syntax and load address from the editor store and the machine from a ref. A build
   * called straight after the source or machine changed - in the same tick, as an agent
   * does - would otherwise assemble what the last render saw.
   */
  const buildAndLoad = useCallback((resetFirst: boolean): boolean => {
    const editorState = useEditorStore.getState();
    const { source, syntaxVariant } = editorState;

    if (editorState.editorMode === "basic") {
      // --- BASIC compilation path ---
      setAssembling(true);
      const dialect = editorState.basicDialect ? getDialect(editorState.basicDialect) : undefined;
      if (!dialect) {
        setAssembling(false);
        // Reached in the moment between a machine switch and its config
        // arriving, or on a machine with no BASIC. It used to return in silence.
        useToastStore.getState().addToast("Nothing was built: this machine has no BASIC, or it is still loading.", "error");
        return false;
      }
      const result = compileBasic(editorState.basicSource, dialect.id);
      editorState.setBasicCompileResult(result);
      setAssembling(false);

      if (!result.success) {
        useToastStore.getState().addToast(`BASIC: ${result.errors.filter((e) => e.severity === "error").length} error(s)`, "error");
      }

      if (result.success && result.binary.length > 0) {
        useToastStore.getState().addToast(`BASIC compiled (${result.binary.length} bytes)`, "success");
        // Store BASIC source map for debugging
        useDebuggerStore.getState().setBasicSourceMap(result.sourceMap);

        if (resetFirst) worker.send({ type: "reset" });
        worker.send({
          type: "loadBasicProgram",
          binary: result.binary.buffer as ArrayBuffer,
          address: result.loadAddress,
          patches: result.systemPatches,
          autoRun: false,
        });

        // Refresh debug panels
        const dbg = useDebuggerStore.getState();
        worker.send({
          type: "readMemory",
          address: dbg.memoryViewAddress,
          length: dbg.memoryViewSize,
          space: dbg.activeAddressSpace,
        });
        worker.send({ type: "refreshDebugInfo" });
      }
      return result.success;
    } else {
      // --- Assembly compilation path ---
      // A load address that is not a number stops the build. It used to be
      // dropped without a word, and the program went in at its origin - or,
      // for one that began with digits, at whatever those digits were.
      if (resolveLoadAddress(editorState.loadAddress, 0) === null) {
        const message = notALoadAddress(editorState.loadAddress);
        setAssemblyResult({
          success: false,
          binary: new Uint8Array(0),
          origin: 0,
          segments: [],
          sourceMap: [],
          symbols: new Map(),
          errors: [{ message, line: 0, severity: "error" }],
          cpu: editorState.cpu,
        });
        useToastStore.getState().addToast(message, "error");
        return false;
      }
      setAssembling(true);
      const vars = buildMacroVars(editorState.loadAddress, machineConfigRef.current);
      const expandedSource = expandMacros(source, vars);
      const assembled = assemble(expandedSource, syntaxVariant);
      const effectiveAddress = resolveLoadAddress(editorState.loadAddress, assembled.origin) ?? assembled.origin;
      // Loaded anywhere but at its origin, the program is moved whole and nothing
      // inside it is. That is a warning of the build: in Problems, and in what an
      // agent reads of it, as well as said once here.
      const elsewhere =
        assembled.success && assembled.binary.length > 0 && effectiveAddress !== assembled.origin
          ? loadedElsewhere(assembled.origin, effectiveAddress)
          : null;
      const result: AssemblerResult = elsewhere
        ? { ...assembled, errors: [...assembled.errors, { message: elsewhere, line: 0, severity: "warning" }] }
        : assembled;
      setAssemblyResult(result);

      if (!result.success) {
        // Errors only: the count used to take the warnings in with them.
        useToastStore.getState().addToast(`Assembly: ${result.errors.filter((e) => e.severity === "error").length} error(s)`, "error");
      }

      if (result.success && result.binary.length > 0) {
        // A warning is something that assembled, and not as written: say there are some, the Problems panel has them.
        const warnings = result.errors.filter((e) => e.severity === "warning").length;
        useToastStore.getState().addToast(`Assembled (${result.binary.length} bytes)${warnings > 0 ? `, ${warnings} warning${warnings === 1 ? "" : "s"}` : ""}`, "success");
        if (elsewhere) useToastStore.getState().addToast(elsewhere, "info");
        if (resetFirst) worker.send({ type: "reset" });
        // Each segment at its own address. A load address other than the origin moves them all alike.
        worker.loadSegments(relocateSegments(result.segments, result.origin, effectiveAddress));

        // Refresh memory panel and disassembly to reflect newly loaded program
        const dbg = useDebuggerStore.getState();
        worker.send({
          type: "readMemory",
          address: dbg.memoryViewAddress,
          length: dbg.memoryViewSize,
          space: dbg.activeAddressSpace,
        });
        worker.send({ type: "refreshDebugInfo" });

        // Re-resolve breakpoint addresses from the new sourceMap
        useDebuggerStore.getState().resolveAddresses(lineAddresses(result.sourceMap));
      }
      return result.success;
    }
  }, [setAssembling, setAssemblyResult, worker]);

  const handleAssemble = useCallback(() => { buildAndLoad(false); }, [buildAndLoad]);

  const handleRun = useCallback(() => {
    const currentRunState = useEmulatorStore.getState().runState;
    // Run in BASIC mode used to read assemblyResult, which the BASIC path never sets — so
    // it always saw a stale (usually absent) result and returned without starting.
    if (currentRunState === "stopped" && !buildAndLoad(false)) return;
    worker.start();
  }, [buildAndLoad, worker]);

  const handleBuildAndRun = useCallback(() => {
    if (!buildAndLoad(true)) return;
    worker.start();
  }, [buildAndLoad, worker]);

  const handlePowerToggle = useCallback(() => {
    const currentRunState = useEmulatorStore.getState().runState;
    worker.send({ type: "reset" });
    // postMessage preserves order, so the worker processes the reset before the start.
    // The 50ms setTimeout this replaces was a guess, and it left a window in which the
    // machine was reset but not yet running.
    if (currentRunState === "stopped") worker.start();
  }, [worker]);

  const handleRomUploaded = useCallback(
    (componentId: string, data: Uint8Array) => {
      worker.loadRomBuffer(componentId, data);
      setDialogMissing((prev) => prev.filter((id) => id !== componentId));
    },
    [worker],
  );

  const handleConfigRomChange = useCallback(
    (componentId: string, data: Uint8Array) => {
      worker.loadRomBuffer(componentId, data);
    },
    [worker],
  );

  // Register writeMemory + refreshMemory callbacks for the memory panel
  useEffect(() => {
    setWriteMemory((address: number, data: number[]) => {
      const s = useDebuggerStore.getState();
      worker.send({ type: "debugWriteMemory", address, data, space: s.activeAddressSpace });
      worker.send({ type: "readMemory", address: s.memoryViewAddress, length: s.memoryViewSize, space: s.activeAddressSpace });
    });
    setRefreshMemory(() => {
      const s = useDebuggerStore.getState();
      worker.send({ type: "readMemory", address: s.memoryViewAddress, length: s.memoryViewSize, space: s.activeAddressSpace });
    });
    setReadMemory(async (address: number, length: number) => {
      const answer = await worker.request({ type: "readMemory", address, length, space: useDebuggerStore.getState().activeAddressSpace });
      if (answer.type !== "memoryData") throw new Error(answer.type === "error" ? answer.message : "The machine did not answer with memory.");
      return new Uint8Array(answer.data);
    });
    return () => {
      setWriteMemory(null);
      setRefreshMemory(null);
      setReadMemory(null);
    };
  }, [worker]);

  // Sync fullSpeed from display store to worker
  useEffect(() => {
    const unsub = useDisplayStore.subscribe((state) => {
      worker.send({ type: "setThrottle", enabled: !state.fullSpeed });
    });
    return unsub;
  }, [worker]);

  // Set cpuEndianness, request memory map, set named regions when machine config changes
  useEffect(() => {
    if (!machineConfig) return;
    try {
      const cpuDef = getCpu(machineConfig.cpu);
      useDebuggerStore.getState().setCpuEndianness(cpuDef.endianness);
    } catch {
      // CPU not registered yet, default is fine
    }
    worker.send({ type: "getMemoryMap" });
    worker.send({ type: "getAddressSpaces" });
    // Which machines can drive a terminal: only those carrying a serial device.
    // Four of the fifteen do.
    useEmulatorStore.getState().setHasSerial(
      (machineConfig.components ?? []).some((c) =>
        /serial|uart|acia|sio|6850|8251/i.test(c.type ?? ""),
      ),
    );

    if (machineConfig.memoryRegions) {
      useDebuggerStore.getState().setNamedRegions(
        machineConfig.memoryRegions.map((r) => ({
          label: r.label,
          address: parseNum(r.start),
        }))
      );
    } else {
      useDebuggerStore.getState().setNamedRegions([]);
    }
  }, [machineConfig, worker]);

  // Sync breakpoints to worker whenever they change
  useEffect(() => {
    let prev = useDebuggerStore.getState().breakpoints;
    const unsub = useDebuggerStore.subscribe((state) => {
      if (state.breakpoints !== prev) {
        prev = state.breakpoints;
        worker.send({
          type: "setBreakpoints",
          breakpoints: state.breakpoints
            .filter((bp) => bp.enabled && bp.address >= 0)
            .map((bp) => ({ address: bp.address, condition: bp.condition, action: bp.action, logExpression: bp.logExpression })),
        });
      }
    });
    return unsub;
  }, [worker]);

  // Sync watchpoints to worker
  useEffect(() => {
    let prev = useDebuggerStore.getState().watchpoints;
    const unsub = useDebuggerStore.subscribe((state) => {
      if (state.watchpoints !== prev) {
        prev = state.watchpoints;
        worker.send({
          type: "setWatchpoints",
          watchpoints: state.watchpoints
            .filter((wp) => wp.enabled)
            .map((wp) => ({ address: wp.address, size: wp.size, type: wp.type })),
        });
      }
    });
    return unsub;
  }, [worker]);

  // Register actions in shared store
  useEffect(() => {
    useActionsStore.getState().register({
      onAssemble: handleAssemble,
      onRun: handleRun,
      onPause: () => worker.send({ type: "pause" }),
      onStep: worker.step,
      onStepOver: worker.stepOver,
      onStepOut: worker.stepOut,
      onMachineReset: machineConfig?.resetType === "cpu-reset"
        ? () => worker.send({ type: "cpuReset" })
        : () => worker.send({ type: "nmi" }),
      onPowerToggle: handlePowerToggle,
      onBuildAndRun: handleBuildAndRun,
      onCassetteLoad: worker.loadCassette,
      onCassetteRecord: () => worker.send({ type: "cassetteRecord" }),
      onCassetteStop: () => worker.send({ type: "cassetteStop" }),
      onCassetteEject: () => worker.send({ type: "cassetteEject" }),
      onDiskLoad: worker.loadDisk,
      onDiskEject: (drive) => worker.send({ type: "diskEject", drive }),
      send: worker.send,
    });
  }, [handleAssemble, handleRun, handleBuildAndRun, handlePowerToggle, worker, machineConfig]);

  // Clear them on unmount only. The actions store is a module singleton and outlives this
  // page: without this an unmounted page's callbacks stay reachable, holding the machine
  // config, the last assembled binary and a terminated worker, and every component that
  // reads the store still renders its buttons as live.
  //
  // Separate from the effect above deliberately — putting the cleanup there would null the
  // whole store on every dependency change (which includes every keystroke, via
  // handleAssemble) and flicker the toolbar disabled between the two commits.
  useEffect(() => () => useActionsStore.getState().unregister(), []);

  // Keyboard shortcuts
  useEffect(() => {
    /** Take the keystroke: the app is handling it, so nothing else should. */
    const claim = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "B") {
        claim(e);
        handleBuildAndRun();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "b") {
        claim(e);
        handleAssemble();
      }
      if (e.key === "F5") {
        claim(e);
        if (useEmulatorStore.getState().runState === "running") worker.send({ type: "pause" });
        else handleRun();
      }
      // Shift first, and exclusive: an if-chain matched Shift+F11 twice, so "step out"
      // also single-stepped.
      if (e.key === "F11") {
        claim(e);
        if (e.shiftKey) worker.stepOut();
        else worker.step();
      }
      if (e.key === "F10") {
        claim(e);
        worker.stepOver();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && !e.shiftKey) {
        // Not claimed: the browser's save dialog is kept away, and the editor
        // still gets the keystroke. Save is the toolbar's prompt, which asks
        // before writing over a saved program; with a dialog already open the
        // key opens nothing over it.
        e.preventDefault();
        if (!document.querySelector('[aria-modal="true"]')) useActionsStore.getState().onSaveSource?.();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "S") {
        claim(e);
        downloadProgram();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "E") {
        claim(e);
        downloadBuiltBinary();
      }
      // "?" is the help key only where it is not a character on its way
      // somewhere: not in a field, the editor or the terminal, and not while a
      // machine with a keyboard runs - there it is the machine's (PRINT, on a
      // TRS-80), and this listener used to take it first. An open sheet closes
      // on it wherever it is pressed.
      const machineTakesKeys =
        useEmulatorStore.getState().runState === "running" && machineConfig?.keyboard !== undefined && machineConfig.keyboard.type !== "front-panel";
      if (e.key === "?" && (shortcutsOpen || (isHelpKeyTarget(e.target) && !machineTakesKeys))) {
        claim(e);
        setShortcutsOpen(!shortcutsOpen);
      }
    };
    // Capture phase, and each branch claims the event.
    //
    // Monaco stops propagation of the keystrokes it recognises, so a bubble-phase
    // window listener never saw Ctrl+B or Ctrl+Shift+E while the editor had
    // focus — which is to say the tool's primary action, advertised in the
    // status bar, the Output placeholder, the shortcuts modal and the README,
    // did nothing from the one place the user actually types. Ctrl+Shift+B, F5,
    // F10 and F11 were unaffected, which is what made it look intermittent.
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [handleAssemble, handleBuildAndRun, handleRun, worker, source, machineId, assemblyResult, machineConfig, shortcutsOpen]);

  // Machine keyboard input forwarding (config-driven). One handler instance serves both
  // directions, so the synthetic Shift a matrix handler presses is released by the same
  // object that pressed it.
  const keyboardHandler = useMemo(
    () => (machineConfig?.keyboard ? createKeyboardHandler(machineConfig.keyboard) : null),
    [machineConfig],
  );

  // Presses only reach the machine while it runs…
  useEffect(() => {
    if (runState !== "running" || !keyboardHandler) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isMachineKey(e)) return;
      keyboardHandler.handleKeyDown(e, worker);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [runState, keyboardHandler, worker]);

  // …but releases must always get through, or a key held across a pause or breakpoint
  // stays latched in the emulated matrix until the next reset.
  useEffect(() => {
    if (!keyboardHandler) return;
    const handleKeyUp = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.(".monaco-editor")) return;
      keyboardHandler.handleKeyUp(e, worker);
    };
    window.addEventListener("keyup", handleKeyUp);
    return () => window.removeEventListener("keyup", handleKeyUp);
  }, [keyboardHandler, worker]);

  // The browser delivers no keyup for keys held while the window loses focus, so let go of
  // everything on blur and when the page is hidden.
  useEffect(() => {
    if (!keyboardHandler) return;
    const releaseAll = () => worker.send({ type: "releaseAllKeys" });
    const onVisibilityChange = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [keyboardHandler, worker]);

  // Leaving the running state (pause, breakpoint, step) stops the worker draining
  // releases, so whatever is held at that moment is released explicitly.
  useEffect(() => {
    if (!keyboardHandler || runState === "running") return;
    worker.send({ type: "releaseAllKeys" });
  }, [runState, keyboardHandler, worker]);

  const [agentPrograms] = useState(() => new AgentPrograms());
  const agentState: IdeAgentState = {
    worker,
    machineConfig,
    keyboardHandler,
    lowercaseMod,
    setLowercaseMod,
    romsAsked: dialogMissing,
    romUploaded: handleRomUploaded,
    romChosen: handleConfigRomChange,
    push: router.push,
    programs: agentPrograms,
  };
  useIdeProgramAgentTools(agentState);
  useIdeFileAgentTools(agentState);
  useIdeDebugAgentTools(agentState);
  useIdeDeviceAgentTools(agentState);

  return (
    <ToolLayout
      title="Assembly IDE"
      toolName="Assembly IDE"
      toolNameShort="IDE"
      /*
       * The IDE brings its own toolbar rather than passing `toolbar` items - see
       * the commit that moved its chrome onto the shared components. `ToolLayout`
       * sizes `tool-canvas` as `100dvh - header - toolbar` on the assumption it
       * rendered that toolbar itself, so without this override there would be a
       * toolbar's height of dead space below the status bar.
       */
      className="ide-root flex flex-col !h-[calc(100dvh-var(--header-height))]"
    >
      <Toolbar />

      {/* Main dockable layout */}
      <div className="flex-1 min-h-0 relative">
        <DockableLayout
          machineId={machineId}
          machineConfig={machineConfig}
          charRomOverride={charRomOverride}
          lowercaseMod={lowercaseMod}
          onConfigRomChange={handleConfigRomChange}
          onLowercaseModChange={setLowercaseMod}
        />
      </div>

      <StatusBar machineConfig={machineConfig} />

      {/* ROM Upload Dialog */}
      {machineConfig && dialogMissing.length > 0 && (
        <RomUploadDialog
          config={machineConfig}
          missingRoms={dialogMissing}
          onRomLoaded={handleRomUploaded}
          onCancel={handleRomDialogCancel}
        />
      )}

      {shortcutsOpen && (
        <KeyboardShortcutsModal onClose={() => setShortcutsOpen(false)} />
      )}

      <ToastContainer />
    </ToolLayout>
  );
}
