/**
 * Dockable panels contributed by UI plugins, keyed by panel id.
 *
 * DockableLayout's factory renders the built-in PANEL_IDS itself and asks this registry
 * for any other id, so a peripheral's panel is rendered without the layout knowing it
 * exists. The hardware side (PeripheralPlugin.panel, worker-safe) only names the panel;
 * a UiPlugin's `panels` entry is where that name meets a React component.
 */

import type { ComponentType } from "react";

const panels = new Map<string, { component: ComponentType; label: string }>();

export function registerPanel(id: string, component: ComponentType, label: string): void {
  panels.set(id, { component, label });
}

export function resolvePanel(id: string): ComponentType | undefined {
  return panels.get(id)?.component;
}

export function panelLabel(id: string): string | undefined {
  return panels.get(id)?.label;
}
