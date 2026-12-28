/**
 * The IDE's device and workspace tools: the screen, terminal, printer and
 * BASIC output, the keyboard, tapes, disks, machine states, the machine's
 * configuration and ROMs, settings, panels and layouts.
 *
 * @module tools/ide/views/useIdeDeviceAgentTools
 */

import { quoteName } from "@/core/agent/lib/confirmText";
import { useRef } from "react";
import { useAgentLeaveGuard } from "@/core/agent/hooks/useAgentLeaveGuard";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { fileOutput, pageText, readFileArgument } from "@/core/agent/lib/files";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { IDE_DEVICE_SPECS } from "@/tools/ide/lib/agent/ide/specs";
import { FRONT_PANEL_BUTTONS, isFrontPanelButton, pressFrontPanelButton, setFrontPanelSwitches } from "@/tools/ide/lib/front-panel";
import { keypadCode, keypadLabels } from "@/tools/ide/lib/keypads";
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { clearUserRom, romSizeNote, saveUserRom } from "@/tools/ide/lib/rom-loader";
import { romForChoice } from "@/tools/ide/lib/rom-choice";
import { frontPanelText, screenText } from "@/tools/ide/lib/screen-text";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { getRefreshMemory, useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { BUILT_IN_PRESETS, useDisplayStore } from "@/tools/ide/store/display-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useLayoutStore, isReservedLayoutName } from "@/tools/ide/store/layout-store";
import { useMachineOptionsStore } from "@/tools/ide/store/machine-options-store";
import { usePrinterStore } from "@/tools/ide/store/printer-store";
import { useTerminalStore } from "@/tools/ide/store/terminal-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { expectAnswer, hex, loadedMachine, type IdeAgentState } from "@/tools/ide/views/ideAgentState";
import { errorMessage } from "@/core/lib/errors";
import { createBlankDisk, ejectCassette, ejectDisk, loadCassette, loadDisk, diskProblem, readDisk, rewindCassette, stopCassette } from "@/tools/ide/lib/media-actions";
import { ejectWafer, holdJoystick, loadWafer, newWafer, printScreen, readWafer } from "@/tools/ide/lib/peripheral-actions";
import { useWaferStore } from "@/tools/ide/store/wafer-store";
import { getEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import { useJoystickStore } from "@/tools/ide/store/joystick-store";
import { useLatest } from "@/core/hooks/useLatest";
import { typeCharacter } from "@/tools/ide/lib/type-keys";
import { terminalTextBytes } from "@/tools/ide/lib/terminal-keys";

/** What an agent is asked before leaving with edits the autosave has not written yet. */
const LEAVE_WARNING = {
  title: "Leave the IDE?",
  message: "The last edits to the program are not saved yet and will be lost.",
  confirmLabel: "Leave",
};

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new AgentToolError("aborted", "Typing was cancelled."));
    });
  });
}

const cassetteNow = () => {
  const c = useCassetteStore.getState();
  // As the deck shows them: time, to a tenth of a second. Not known until the machine has said how fast its clock runs.
  const seconds = (ticks: number) => (c.clockHz > 0 ? Math.round((ticks / c.clockHz) * 10) / 10 : null);
  return {
    mode: c.mode,
    position: c.position,
    length: c.length,
    positionSeconds: seconds(c.length > 0 ? Math.min(c.position, c.length) : c.position),
    lengthSeconds: seconds(c.length),
    tape: c.fileName,
    // What the tape's reader left out of it, as the deck says under the tape.
    warnings: c.warnings,
    hasRecording: c.recordedData !== null,
  };
};

/** Why a tape did not go in: the file is one the machine cannot read as a tape, or there is no deck to put it in. */
const tapeRefused = (e: unknown): never => {
  const reason = errorMessage(e);
  throw new AgentToolError(/^Could not load |decoded to no audio/.test(reason) ? "invalid-input" : "conflict", reason);
};

/** The deck's own reason for not doing what was asked: no machine, or a machine with no deck. */
const deckRefused = (e: unknown): never => {
  throw new AgentToolError("conflict", errorMessage(e));
};

const drivesNow = () => useDiskStore.getState().drives.map((d) => ({ drive: d.drive, disk: d.fileName, loaded: d.loaded, track: d.track, active: d.active }));

export function useIdeDeviceAgentTools(state: IdeAgentState): void {
  const hydrated = useEditorStore((s) => s.hydrated);
  const unsaved = useEditorStore((s) => s.dirty || s.basicDirty);
  const latest = useLatest(state);
  /**
   * A state call that was let through without the question, because the page
   * listed no state in its slot: the tool, and the slot. The page's list can
   * be behind the machine's, so the call looks again before it writes.
   */
  const letThrough = useRef<string | null>(null);

  /** Whether to ask about a slot: it holds a state, or the machine's slots are not known yet and any of them may. */
  const mayHoldState = (tool: string, slot: string): boolean => {
    const slots = useEmulatorStore.getState().stateSlots;
    const ask = slots === null || slots.includes(slot);
    letThrough.current = ask ? null : `${tool}:${slot}`;
    return ask;
  };

  /**
   * The machine's slots as the worker has them now. A call that was let
   * through unasked for a slot that turns out to hold a state is refused: the
   * page is told of the slot, so the same call is asked about next time.
   */
  const slotsNow = async (tool: string, slot: string): Promise<string[]> => {
    const listed = expectAnswer(await latest.current.worker.request({ type: "listStates" }), "stateList");
    const unasked = letThrough.current === `${tool}:${slot}`;
    letThrough.current = null;
    if (unasked && listed.slots.includes(slot)) {
      useEmulatorStore.getState().setStateSlots(listed.slots);
      throw new AgentToolError("conflict", `The state "${slot}" was not listed when this call was checked, and is there now. Call again, and the user is asked first.`);
    }
    return listed.slots;
  };

  // Navigating away unmounts the page inside the autosave's debounce.
  useAgentLeaveGuard(unsaved, LEAVE_WARNING);

  // The machine's slots are the session's to learn: it lists them once the
  // states kept from earlier visits are back in the machine. They were listed
  // here as soon as the machine was up, before that, and a slot that held a
  // kept state read as empty.

  useAgentTools(
    IDE_DEVICE_SPECS,
    {
      ide_read_output: ({ device, offset, limit }) => {
        const s = latest.current;
        switch (device) {
          case "screen": {
            const config = loadedMachine(s);
            const shown = screenText({ display: config.display, buffer: s.worker.screen(), cpuState: useEmulatorStore.getState().cpuState, lowercaseMod: s.lowercaseMod });
            if (shown.kind !== "text") return shown;
            return { kind: "text", cols: shown.cols, rows: shown.rows, cursor: shown.cursor ?? null, ...pageText(shown.lines.join("\n"), { offset, limit }) };
          }
          case "terminal": {
            if (!useEmulatorStore.getState().hasSerial) throw new AgentToolError("conflict", "This machine has no serial terminal.");
            const terminal = useTerminalStore.getState().terminal;
            return { cursor: { x: terminal.cursorX, y: terminal.cursorY }, ...pageText(terminal.getScreen().join("\n"), { offset, limit }) };
          }
          case "printer":
            return pageText(usePrinterStore.getState().text, { offset, limit });
          case "basic_output":
            return pageText(useEditorStore.getState().basicLog.join("\n"), { offset, limit });
        }
      },

      ide_print_screen: async () => {
        loadedMachine(latest.current);
        let text: string;
        try {
          text = await printScreen();
        } catch (e) {
          // The one reason there is: the peripheral is not on this machine.
          throw new AgentToolError("conflict", `${errorMessage(e)} ide_configure_machine plugs a peripheral in.`);
        }
        return { text, lines: text.split("\n").length };
      },

      ide_set_joystick: (switches) => {
        loadedMachine(latest.current);
        if (!getEnabledPeripherals(useEditorStore.getState().machineId).has("trs80-joystick")) {
          throw new AgentToolError("conflict", "The Joystick Interface is not plugged in. ide_configure_machine plugs a peripheral in.");
        }
        holdJoystick(switches);
        return { held: useJoystickStore.getState().held };
      },

      ide_clear_output: {
        run: ({ device }) => {
          if (device === "printer") usePrinterStore.getState().clear();
          else if (device === "terminal") {
            if (!useEmulatorStore.getState().hasSerial) throw new AgentToolError("conflict", "This machine has no serial terminal.");
            useTerminalStore.getState().clear();
          } else useEditorStore.getState().clearBasicLog();
          return { cleared: device };
        },
        // Asked only where there is something to lose.
        needsConfirm: ({ device }) => {
          if (device === "printer") return usePrinterStore.getState().text.length > 0;
          if (device === "terminal") return useTerminalStore.getState().terminal.getScreen().some((row) => row.trim() !== "");
          return useEditorStore.getState().basicLog.length > 0;
        },
      },

      ide_type_keys: async ({ text, keys, switches, holdMs, to }, ctx) => {
        const s = latest.current;
        const config = loadedMachine(s);
        if (to === "terminal") {
          if (!useEmulatorStore.getState().hasSerial) throw new AgentToolError("conflict", "This machine has no serial terminal.");
          if (text === undefined || keys !== undefined || switches !== undefined) throw new AgentToolError("invalid-input", "The terminal takes text alone: it has no keypad and no switches.");
          // The Terminal panel's own way out, which the page wires once the emulator is up.
          const send = useTerminalStore.getState().sendInput;
          if (!send) throw new AgentToolError("conflict", "The emulator is not up yet.");
          // As the panel's keys: down the serial line at once, running or not. What is sent waits in the machine's receiver.
          const { bytes, typed, skipped } = terminalTextBytes(text);
          for (const byte of bytes) send(byte);
          return { typed, skipped };
        }
        if (text === undefined && keys === undefined && switches === undefined) throw new AgentToolError("invalid-input", "Give the text to type, the keys to press, or a front panel's switches.");
        if (config.keyboard?.type === "front-panel") {
          if (text !== undefined) throw new AgentToolError("conflict", "This machine is driven from its front panel, which takes no typed text: set its switches with switches and work its control switches with keys.");
          // Every label is looked up before anything is pressed: half a sequence is worse than none.
          const buttons = (keys ?? []).filter(isFrontPanelButton);
          const unknown = (keys ?? []).filter((label) => !isFrontPanelButton(label));
          if (unknown.length > 0) throw new AgentToolError("invalid-input", `This panel has no switch ${unknown.join(", ")}. Its control switches are ${FRONT_PANEL_BUTTONS.join(", ")}.`);
          // As the panel's own switches do.
          if (switches !== undefined) setFrontPanelSwitches(switches);
          for (const button of buttons) pressFrontPanelButton(button);
          // The worker takes commands in order, so its answer to this one comes once all of that is done.
          const answer = await s.worker.request({ type: "frontPanel", action: "read" });
          if (answer.type !== "frontPanelState") throw new AgentToolError("failed", "The front panel did not answer.");
          return { typed: buttons.length, skipped: [], lamps: frontPanelText(answer) };
        }
        if (switches !== undefined) throw new AgentToolError("conflict", "This machine has no front panel: switches is for the Altair and the IMSAI.");
        if (!s.keyboardHandler) throw new AgentToolError("conflict", "This machine has no keyboard.");
        // Every label is looked up before any key is pressed: half a sequence is worse than none.
        const labels = keypadLabels(config.id);
        if (keys && labels.length === 0) throw new AgentToolError("conflict", "This machine has no keypad; type on its keyboard with text.");
        const presses: { label: string; code: number }[] = [];
        const unknown: string[] = [];
        for (const label of keys ?? []) {
          const code = keypadCode(config.id, label);
          if (code === undefined) unknown.push(label);
          else presses.push({ label, code });
        }
        if (unknown.length > 0) throw new AgentToolError("invalid-input", `This keypad has no key ${unknown.join(", ")}. Its keys are ${labels.join(", ")}.`);
        if (useEmulatorStore.getState().runState !== "running") throw new AgentToolError("conflict", "The machine reads keys only while it runs; start it with ide_control run.");
        const hold = holdMs ?? 60;
        const skipped: string[] = [];
        let typed = 0;
        for (const { label, code } of presses) {
          // As the keypad's own button does, held long enough for the machine to scan it.
          latest.current.worker.send({ type: "keyDown", key: label, code });
          await sleep(hold, ctx.signal);
          latest.current.worker.send({ type: "keyUp", key: label, code });
          await sleep(hold, ctx.signal);
          typed++;
        }
        for (const char of text ?? "") {
          const handler = latest.current.keyboardHandler;
          if (!handler) break;
          // As the page's own Keyboard control types: the key held long enough for the machine to scan it.
          if (await typeCharacter(handler, latest.current.worker, char, () => sleep(hold, ctx.signal))) typed++;
          else skipped.push(char);
        }
        return { typed, skipped: [...new Set(skipped)] };
      },

      ide_use_cassette: async ({ op, file }) => {
        loadedMachine(latest.current);
        // As the deck says where it would be shown.
        if (!useEmulatorStore.getState().hasCassette) throw new AgentToolError("conflict", "This machine has no cassette interface.");
        if (op === "load") {
          if (!file) throw new AgentToolError("invalid-input", "load needs file.");
          const { name, bytes } = await readFileArgument(file);
          // The machine reads the tape before the deck names it: a tape it cannot read is refused in its words.
          await loadCassette(name, bytes).catch(tapeRefused);
        } else if (op === "record") useActionsStore.getState().onCassetteRecord?.();
        else if (op === "stop") await stopCassette().catch(deckRefused);
        else if (op === "rewind") {
          // As the deck's Rewind is offered: for a tape, and not while one is being recorded.
          const deck = useCassetteStore.getState();
          if (deck.fileName === null) throw new AgentToolError("conflict", "The deck holds no tape.");
          if (deck.mode === "recording") throw new AgentToolError("conflict", "The deck is recording. Stop it first.");
          await rewindCassette().catch(deckRefused);
        } else ejectCassette();
        return cassetteNow();
      },

      ide_use_disk: async ({ op, drive, file, format, tracks, download }) => {
        loadedMachine(latest.current);
        // As the panel says where the drives would be shown.
        if (!useEmulatorStore.getState().hasDisk) throw new AgentToolError("conflict", "This machine has no floppy drives.");
        if (op === "new") {
          const made = createBlankDisk(format ?? "jv1", Number(tracks ?? "35"));
          if (made === null) throw new AgentToolError("conflict", "Every drive holds a disk; eject one first.");
          return { drive: made.drive, disk: made.name, drives: drivesNow() };
        }
        if (drive === undefined) throw new AgentToolError("invalid-input", `${op} needs drive.`);
        if (op === "load") {
          if (!file) throw new AgentToolError("invalid-input", "load needs file.");
          const { name, bytes } = await readFileArgument(file);
          // A file that is no disk is refused in the words the page uses, and nothing is loaded.
          const problem = diskProblem(name, bytes);
          if (problem) throw new AgentToolError("invalid-input", problem);
          loadDisk(drive, name, bytes);
        } else if (op === "save") {
          // As the drive's Download reads it: the machine's own bytes, under the drive's name.
          const disk = await readDisk(drive).catch((e: unknown) => {
            throw new AgentToolError("failed", errorMessage(e));
          });
          return { drive, ...(await fileOutput(disk.bytes, { name: disk.name, download })) };
        } else ejectDisk(drive);
        return { drives: drivesNow() };
      },

      ide_use_wafer: async ({ op, file, writeProtect, kilobytes, download }) => {
        loadedMachine(latest.current);
        // The drive's own reasons: it is not plugged in, it holds no wafer, or the wafer is no size one has.
        const refused = (e: unknown): never => {
          const reason = errorMessage(e);
          if (reason.startsWith("A wafer holds")) throw new AgentToolError("invalid-input", reason);
          throw new AgentToolError("conflict", reason.includes("not plugged in") ? `${reason} ide_configure_machine plugs a peripheral in.` : reason);
        };
        if (op === "load") {
          if (!file) throw new AgentToolError("invalid-input", "load needs file.");
          const { name, bytes } = await readFileArgument(file);
          await loadWafer(name, bytes, writeProtect).catch(refused);
        } else if (op === "new") {
          await newWafer(kilobytes ?? 16).catch(refused);
        } else if (op === "save") {
          // As the panel's Download reads it: the machine's own bytes, under the name the drive shows.
          const wafer = await readWafer().catch(refused);
          return fileOutput(wafer.bytes, { name: wafer.name, download });
        } else {
          await ejectWafer().catch(refused);
        }
        const wafer = useWaferStore.getState();
        return { wafer: wafer.fileName === null ? null : { name: wafer.fileName, bytes: wafer.length, writeProtected: wafer.writeProtected } };
      },

      ide_save_state: {
        run: async ({ slot }) => {
          loadedMachine(latest.current);
          await slotsNow("save", slot);
          // As Save State does, so the BASIC output logs it.
          expectAnswer(await latest.current.worker.request({ type: "saveState", slotName: slot }, { apply: true }), "stateSaved");
          return { saved: slot };
        },
        // Until the machine's slots are known, any slot may hold a state.
        needsConfirm: ({ slot }) => mayHoldState("save", slot),
      },

      ide_delete_state: {
        run: async ({ slot }) => {
          loadedMachine(latest.current);
          if (!(await slotsNow("delete", slot)).includes(slot)) throw new AgentToolError("not-found", `There is no saved state "${slot}"; ide_get_reference with kind states lists them.`);
          // As Delete State does, so the page says it and the browser lets go of it.
          expectAnswer(await latest.current.worker.request({ type: "deleteState", slotName: slot }, { apply: true }), "stateDeleted");
          return { deleted: slot };
        },
        // Asked only of a slot that may hold a state: until the slots are known, any may.
        needsConfirm: ({ slot }) => mayHoldState("delete", slot),
      },

      ide_load_state: async ({ slot }) => {
        loadedMachine(latest.current);
        expectAnswer(await latest.current.worker.request({ type: "loadState", slotName: slot }, { apply: true }), "stateLoaded");
        const emulator = useEmulatorStore.getState();
        return { loaded: slot, pc: emulator.pc === null ? null : hex(emulator.pc) };
      },

      ide_configure_machine: ({ peripherals, charRom, rom, lowercaseMod }) => {
        const s = latest.current;
        const config = loadedMachine(s);
        const options = useMachineOptionsStore.getState();
        for (const { id } of peripherals ?? []) {
          if (!peripheralRegistry.getForMachine(config.id).some((p) => p.id === id)) {
            throw new AgentToolError("not-found", `${config.name} has no peripheral ${id}; ide_get_reference with kind configuration lists them.`);
          }
        }
        const bank = config.display?.characterRomBank;
        if (charRom) {
          if (!bank) throw new AgentToolError("invalid-input", `${config.name} has no other character sets.`);
          const toggleMask = (bank.toggles ?? []).reduce((mask, t) => mask | (1 << t.bit), 0);
          const bits = charRom.bits ?? 0;
          if (charRom.mode === "combinations" && (!toggleMask || (bits & ~toggleMask) !== 0)) {
            throw new AgentToolError("invalid-input", "bits must be made of the toggles' bits; ide_get_reference with kind configuration lists them.");
          }
          if (charRom.mode === "named" && !(bank.named ?? []).some((n) => n.slot === charRom.named)) {
            throw new AgentToolError("invalid-input", "named must be one of the named sets' slots.");
          }
        }
        const romSource = rom ? config.roms.find((r) => r.componentId === rom.component) : undefined;
        if (rom && (!romSource || rom.alternative >= (romSource.alternatives?.length ?? 0))) {
          throw new AgentToolError("invalid-input", `${rom.component} has no alternative ${rom.alternative}.`);
        }
        if (lowercaseMod !== undefined && config.display?.type !== "video-ram") throw new AgentToolError("invalid-input", "Only a video-RAM machine has a lowercase mod.");

        for (const { id, enabled } of peripherals ?? []) options.setPeripheral(config.id, id, enabled);
        if (charRom) {
          // As the panel does: Default is the named mode's machine set.
          const current = options.charRom;
          options.setCharRom(
            charRom.mode === "default"
              ? { mode: "named", bits: current?.bits ?? 0, named: -1 }
              : { mode: charRom.mode, bits: charRom.bits ?? current?.bits ?? 0, named: charRom.mode === "named" ? (charRom.named ?? -1) : -1 },
          );
        }
        if (rom && romSource) {
          options.setRomChoice(rom.component, rom.alternative);
          const chosen = romForChoice(romSource, rom.component, rom.alternative);
          if (chosen) s.romChosen(chosen.componentId, chosen.data);
        }
        if (lowercaseMod !== undefined) s.setLowercaseMod(lowercaseMod);
        return { configured: true };
      },

      ide_load_rom: {
        run: async ({ component, file, restoreDefault }) => {
          const s = latest.current;
          const config = loadedMachine(s);
          if (!config.roms.some((r) => r.componentId === component)) throw new AgentToolError("not-found", `${config.name} has no ROM ${component}.`);
          if (restoreDefault) {
            const restored = await clearUserRom(config, component);
            if (restored) latest.current.romUploaded(component, restored);
            return { component, restored: restored !== null };
          }
          if (!file) throw new AgentToolError("invalid-input", "Give file, or restoreDefault: true.");
          const { bytes } = await readFileArgument(file);
          // As the ROM dialog does: kept for next time where it can be, loaded either way.
          try {
            await saveUserRom(config.id, component, bytes);
          } catch (e) {
            useToastStore.getState().addToast(`${component} loaded, but could not be saved for next time: ${errorMessage(e)}`, "error");
          }
          latest.current.romUploaded(component, bytes);
          const note = romSizeNote(config, component, bytes.length);
          return { component, size: bytes.length, ...(note ? { note } : {}) };
        },
        // A ROM the machine is still asking for replaces nothing.
        needsConfirm: ({ component, restoreDefault }) => restoreDefault === true || !latest.current.romsAsked.includes(component),
      },

      ide_set_settings: ({ fontSize, screenScale, phosphor, crtEffects, screenReaderText, preset, turbo, trackPC, executionLog }) => {
        const display = useDisplayStore.getState();
        if (preset !== undefined) display.applyPreset(BUILT_IN_PRESETS.find((p) => p.name === preset)!);
        if (fontSize !== undefined) display.setFontSize(fontSize);
        if (screenScale !== undefined) display.setScreenScale(screenScale);
        if (phosphor !== undefined) display.setPhosphorType(phosphor);
        if (crtEffects !== undefined) display.setCrtEffects(crtEffects);
        if (screenReaderText !== undefined) display.setScreenReaderText(screenReaderText);
        if (turbo !== undefined) display.setFullSpeed(turbo);
        const debug = useDebuggerStore.getState();
        if (trackPC !== undefined) debug.setTrackPC(trackPC);
        if (executionLog !== undefined) debug.setExecutionLogEnabled(executionLog);
        const now = useDisplayStore.getState();
        const debugNow = useDebuggerStore.getState();
        return {
          fontSize: now.fontSize,
          screenScale: now.screenScale,
          phosphor: now.phosphorType,
          crtEffects: now.crtEffects,
          screenReaderText: now.screenReaderText,
          turbo: now.fullSpeed,
          trackPC: debugNow.trackPC,
          executionLog: debugNow.executionLogEnabled,
        };
      },

      ide_set_view: ({ open, toggle, layout, reset, memoryAddress, memorySpace, disassemblyAddress }) => {
        const layoutStore = useLayoutStore.getState();
        if (layout !== undefined && layout !== "Default" && !layoutStore.configs.some((c) => c.name === layout)) {
          throw new AgentToolError("not-found", `There is no layout ${quoteName(layout)}.`);
        }
        const debug = useDebuggerStore.getState();
        if (memorySpace !== undefined && !debug.addressSpaces.some((space) => space.id === memorySpace)) {
          throw new AgentToolError("invalid-input", `This machine has no address space ${memorySpace}.`);
        }
        if (reset) layoutStore.resetLayout();
        if (layout !== undefined) useLayoutStore.getState().loadConfig(layout);
        if (toggle === "debug") useLayoutStore.getState().toggleDebugPanels();
        if (toggle === "emulator") useLayoutStore.getState().toggleEmulatorPanels();
        for (const id of open ?? []) {
          // As the View menu does: add it where it is missing, then bring it forward.
          if (!useLayoutStore.getState().getVisiblePanelIds().includes(id)) useLayoutStore.getState().addPanel(id);
          useLayoutStore.getState().selectPanel(id);
        }
        if (memorySpace !== undefined) {
          debug.setActiveAddressSpace(memorySpace);
          debug.setMemoryViewAddress(0);
        }
        if (memoryAddress !== undefined) debug.setMemoryViewAddress(memoryAddress);
        if (memorySpace !== undefined || memoryAddress !== undefined) getRefreshMemory()?.();
        if (disassemblyAddress !== undefined) latest.current.worker.send({ type: "getDisassembly", address: disassemblyAddress, count: 40 });
        return { panels: useLayoutStore.getState().getVisiblePanelIds(), layout: useLayoutStore.getState().activeConfigName };
      },

      ide_manage_layout: {
        run: ({ op, name }) => {
          const layoutStore = useLayoutStore.getState();
          if (op === "save") {
            if (isReservedLayoutName(name)) throw new AgentToolError("invalid-input", "Default is the built-in layout; save under another name.");
            layoutStore.saveConfigAs(name);
          } else {
            if (!layoutStore.configs.some((c) => c.name === name)) throw new AgentToolError("not-found", `There is no layout ${quoteName(name)}.`);
            layoutStore.deleteConfig(name);
          }
          return { layouts: useLayoutStore.getState().configs.map((c) => c.name) };
        },
        needsConfirm: ({ op, name }) => op === "delete" || useLayoutStore.getState().configs.some((c) => c.name === name),
      },

      ide_go_to: ({ page }) => navigateAfterCall(latest.current.push, `/tools/${page}/`),
    },
    { ready: hydrated && state.machineConfig !== null },
  );
}
