/**
 * Display adapters for the three systems that own their own screen.
 *
 * These used to live in src/core/emulator/components/{trs80,apple1,c64}/plugin.tsx,
 * alongside the hardware factories. That put React inside src/core, so the emulator worker
 * — which imports the same bootstrap — pulled the entire main-thread render tree into its
 * bundle for components it can never render.
 */

import React from "react";
import type { DisplayComponentProps } from "./display-registry";
import type { UiPlugin } from "./ui-plugin";
import Trs80Screen from "./Trs80Screen";
import Apple1Screen from "./Apple1Screen";
import C64Screen from "./C64Screen";

function Trs80Adapter(p: DisplayComponentProps) {
  return React.createElement(Trs80Screen, {
    displayBuffer: p.displayBuffer,
    lowercaseMod: p.lowercaseMod ?? false,
    characterRom: p.characterRomOverride,
    scale: p.screenScale,
    phosphorType: p.phosphorType,
    wideMode: Boolean(p.cpuState.wideMode),
  });
}

function Apple1Adapter(p: DisplayComponentProps) {
  return React.createElement(Apple1Screen, {
    displayBuffer: p.displayBuffer,
    cursorX: Number(p.cpuState.cursorX ?? 0),
    cursorY: Number(p.cpuState.cursorY ?? 0),
    running: p.running,
    scale: p.screenScale,
    phosphorType: p.phosphorType,
  });
}

function C64Adapter(p: DisplayComponentProps) {
  return React.createElement(C64Screen, {
    displayBuffer: p.displayBuffer,
    borderColor: Number(p.cpuState.borderColor ?? 14),
    backgroundColor: Number(p.cpuState.backgroundColor ?? 6),
  });
}

// Keyed by `display.type`, so a machine JSON that declares the type renders without a
// per-machine pin here. The Apple 1 keeps its pin: its type is "terminal", but its screen
// is not the shared terminal adapter.
export const trs80UiPlugin: UiPlugin = {
  id: "trs80",
  types: [{ type: "video-ram", adapter: Trs80Adapter }],
};

export const apple1UiPlugin: UiPlugin = {
  id: "apple1",
  machines: [{ machineId: "apple1", adapter: Apple1Adapter }],
};

export const c64UiPlugin: UiPlugin = {
  id: "c64",
  types: [{ type: "vic-ii", adapter: C64Adapter }],
};
