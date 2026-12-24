/**
 * Shared display adapters — type-based defaults and machine overrides
 * for display types that aren't owned by a specific system plugin.
 */

import React from "react";
import { displayRegistry } from "./display-registry";
import type { DisplayComponentProps } from "./display-registry";
import { PHOSPHOR_COLORS } from "./phosphor-colors";
import type { PhosphorType } from "@/tools/ide/store/display-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { pressFrontPanelButton, setFrontPanelSwitches } from "@/tools/ide/lib/front-panel";

// Lazy imports for code splitting
import FrontPanel, { FRONT_PANEL_LOOKS, type FrontPanelLook } from "./FrontPanel";
import TrainerDisplay from "./TrainerDisplay";
import { TRAINER_CONFIGS, type TrainerConfig } from "./trainer-configs";
import Sbc85Terminal from "./Sbc85Terminal";
import SwtpcTerminal from "./SwtpcTerminal";

function phosphor(type: PhosphorType) {
  return PHOSPHOR_COLORS[type] ?? PHOSPHOR_COLORS.green;
}

// --- Front panel adapters ---

/** A front panel's lamps and switches from the frame, and its switches' way back to the machine. */
const frontPanel = (p: DisplayComponentProps) => ({
  addressLeds: Number(p.cpuState.addressBus ?? 0),
  dataLeds: Number(p.cpuState.dataBus ?? 0),
  statusLeds: Number(p.cpuState.statusLeds ?? 0),
  running: p.running,
  switches: Number(p.cpuState.panelSwitches ?? 0),
  onSwitches: setFrontPanelSwitches,
  onButton: pressFrontPanelButton,
});

/** The adapter for a machine with a front panel, painted as that machine's. */
const frontPanelAdapter = (look: FrontPanelLook) =>
  function FrontPanelAdapter(p: DisplayComponentProps) {
    return React.createElement(FrontPanel, { look, ...frontPanel(p) });
  };

const FRONT_PANEL_ADAPTERS = Object.fromEntries(Object.entries(FRONT_PANEL_LOOKS).map(([id, look]) => [id, frontPanelAdapter(look)]));

// --- Seven-segment adapters ---

/** A keypad's buttons: the key goes to the machine as a host key does, for as long as the button is held. */
const keypad = {
  onKeyDown: (code: number, label: string) => useActionsStore.getState().send?.({ type: "keyDown", key: label, code }),
  onKeyUp: (code: number, label: string) => useActionsStore.getState().send?.({ type: "keyUp", key: label, code }),
};

/** The adapter for a trainer: its digits from the frame, on that trainer's display and keypad. */
const trainerAdapter = (config: TrainerConfig) =>
  function TrainerAdapter(p: DisplayComponentProps) {
    const digits = (p.cpuState.displayDigits as number[]) ?? null;
    return React.createElement(TrainerDisplay, { digits, ...config, ...keypad });
  };

const TRAINER_ADAPTERS = Object.fromEntries(Object.entries(TRAINER_CONFIGS).map(([id, config]) => [id, trainerAdapter(config)]));

// --- Terminal adapters ---

function TerminalAdapter(p: DisplayComponentProps) {
  const ph = phosphor(p.phosphorType);
  return React.createElement(Sbc85Terminal, {
    displayBuffer: p.displayBuffer,
    cursorX: Number(p.cpuState.cursorX ?? 0),
    cursorY: Number(p.cpuState.cursorY ?? 0),
    textColor: ph.textColor,
    glowColor: ph.glowColor,
  });
}

function SwtpcAdapter(p: DisplayComponentProps) {
  const ph = phosphor(p.phosphorType);
  return React.createElement(SwtpcTerminal, {
    displayBuffer: p.displayBuffer,
    cursorX: Number(p.cpuState.cursorX ?? 0),
    cursorY: Number(p.cpuState.cursorY ?? 0),
    textColor: ph.textColor,
    glowColor: ph.glowColor,
  });
}

let registered = false;

export function registerSharedDisplayAdapters(): void {
  if (registered) return;
  registered = true;

  // Type-based defaults (reuse adapters — no separate function needed)
  displayRegistry.registerType("seven-segment", TRAINER_ADAPTERS.mpf1!);
  displayRegistry.registerType("front-panel", FRONT_PANEL_ADAPTERS.altair8800!);
  displayRegistry.registerType("terminal", TerminalAdapter);

  // Machine-specific overrides for shared hardware: every front panel and trainer in the two tables, by its machine id
  for (const [id, adapter] of Object.entries(FRONT_PANEL_ADAPTERS)) displayRegistry.registerMachine(id, adapter);
  for (const [id, adapter] of Object.entries(TRAINER_ADAPTERS)) displayRegistry.registerMachine(id, adapter);
  displayRegistry.registerMachine("sbc85", TerminalAdapter);
  displayRegistry.registerMachine("swtpc6800", SwtpcAdapter);
}
