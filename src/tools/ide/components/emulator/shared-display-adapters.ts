/**
 * Shared display adapters — type-based defaults and machine overrides
 * for display types that aren't owned by a specific system plugin.
 */

import React from "react";
import { displayRegistry } from "./display-registry";
import type { DisplayComponentProps } from "./display-registry";
import { PHOSPHOR_COLORS } from "./phosphor-colors";
import type { PhosphorType } from "@/tools/ide/store/display-store";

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

function AltairAdapter(p: DisplayComponentProps) {
  return React.createElement(AltairPanel, {
    addressLeds: Number(p.cpuState.addressBus ?? 0),
    dataLeds: Number(p.cpuState.dataBus ?? 0),
    statusLeds: Number(p.cpuState.statusLeds ?? 0),
    running: p.running,
  });
}

function ImsaiAdapter(p: DisplayComponentProps) {
  return React.createElement(ImsaiPanel, {
    addressLeds: Number(p.cpuState.addressBus ?? 0),
    dataLeds: Number(p.cpuState.dataBus ?? 0),
    statusLeds: Number(p.cpuState.statusLeds ?? 0),
    running: p.running,
  });
}

// --- Seven-segment adapters ---

function Mpf1Adapter(p: DisplayComponentProps) {
  const digits = (p.cpuState.displayDigits as number[]) ?? null;
  return React.createElement(Mpf1Display, { digits });
}

function Sdk85Adapter(p: DisplayComponentProps) {
  const digits = (p.cpuState.displayDigits as number[]) ?? null;
  return React.createElement(Sdk85Display, { digits });
}

function Kim1Adapter(p: DisplayComponentProps) {
  const digits = (p.cpuState.displayDigits as number[]) ?? null;
  return React.createElement(Kim1Display, { digits });
}

function Et3400Adapter(p: DisplayComponentProps) {
  const digits = (p.cpuState.displayDigits as number[]) ?? null;
  return React.createElement(Et3400Display, { digits });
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
