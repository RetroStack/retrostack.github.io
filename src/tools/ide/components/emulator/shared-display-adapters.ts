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
import AltairPanel from "./AltairPanel";
import ImsaiPanel from "./ImsaiPanel";
import Mpf1Display from "./Mpf1Display";
import Sdk85Display from "./Sdk85Display";
import Kim1Display from "./Kim1Display";
import Et3400Display from "./Et3400Display";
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

function AltairAdapter(p: DisplayComponentProps) {
  return React.createElement(AltairPanel, frontPanel(p));
}

function ImsaiAdapter(p: DisplayComponentProps) {
  return React.createElement(ImsaiPanel, frontPanel(p));
}

// --- Seven-segment adapters ---

/** A keypad's buttons: the key goes to the machine as a host key does, for as long as the button is held. */
const keypad = {
  onKeyDown: (code: number, label: string) => useActionsStore.getState().send?.({ type: "keyDown", key: label, code }),
  onKeyUp: (code: number, label: string) => useActionsStore.getState().send?.({ type: "keyUp", key: label, code }),
};

function Mpf1Adapter(p: DisplayComponentProps) {
  const digits = (p.cpuState.displayDigits as number[]) ?? null;
  return React.createElement(Mpf1Display, { digits, ...keypad });
}

function Sdk85Adapter(p: DisplayComponentProps) {
  const digits = (p.cpuState.displayDigits as number[]) ?? null;
  return React.createElement(Sdk85Display, { digits, ...keypad });
}

function Kim1Adapter(p: DisplayComponentProps) {
  const digits = (p.cpuState.displayDigits as number[]) ?? null;
  return React.createElement(Kim1Display, { digits, ...keypad });
}

function Et3400Adapter(p: DisplayComponentProps) {
  const digits = (p.cpuState.displayDigits as number[]) ?? null;
  return React.createElement(Et3400Display, { digits, ...keypad });
}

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
  displayRegistry.registerType("seven-segment", Mpf1Adapter);
  displayRegistry.registerType("front-panel", AltairAdapter);
  displayRegistry.registerType("terminal", TerminalAdapter);

  // Machine-specific overrides for shared hardware
  displayRegistry.registerMachine("altair8800", AltairAdapter);
  displayRegistry.registerMachine("imsai8080", ImsaiAdapter);
  displayRegistry.registerMachine("mpf1", Mpf1Adapter);
  displayRegistry.registerMachine("sdk85", Sdk85Adapter);
  displayRegistry.registerMachine("kim1", Kim1Adapter);
  displayRegistry.registerMachine("et3400", Et3400Adapter);
  displayRegistry.registerMachine("sbc85", TerminalAdapter);
  displayRegistry.registerMachine("swtpc6800", SwtpcAdapter);
}
