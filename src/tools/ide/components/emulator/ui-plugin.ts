/**
 * UI plugin manifest — the display half of a system plugin.
 *
 * Split out of HardwarePlugin so that src/core no longer has to import the display
 * registry to describe a machine. Everything here is main-thread React; nothing in the
 * worker can reach it.
 */

import type { ComponentType } from "react";
import type { DisplayComponent } from "./display-registry";
import { displayRegistry } from "./display-registry";
import { registerPanel } from "./panel-registry";

export interface UiPlugin {
  /** Matches the id of the HardwarePlugin it belongs to */
  id: string;

  /** Machine-specific display overrides (highest priority) */
  machines?: { machineId: string; adapter: DisplayComponent }[];

  /** Type-based display defaults (e.g. "terminal", "seven-segment") */
  types?: { type: string; adapter: DisplayComponent }[];

  /** Dockable panels, resolved by DockableLayout for ids outside the built-in PANEL_IDS */
  panels?: { id: string; label: string; component: ComponentType }[];
}

export function registerUiPlugin(plugin: UiPlugin): void {
  for (const { machineId, adapter } of plugin.machines ?? []) {
    displayRegistry.registerMachine(machineId, adapter);
  }
  for (const { type, adapter } of plugin.types ?? []) {
    displayRegistry.registerType(type, adapter);
  }
  for (const { id, label, component } of plugin.panels ?? []) {
    registerPanel(id, component, label);
  }
}
