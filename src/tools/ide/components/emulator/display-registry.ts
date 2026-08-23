/**
 * Display component registry — maps display types and machine IDs to React components.
 * Resolves: machine-specific override > type-based default > null.
 */

import type { ComponentType } from "react";
import type { DisplayConfig } from "@/tools/ide/lib/types/machine-config";
import type { PhosphorType } from "@/tools/ide/store/display-store";

/** Standard props that every registered display component receives */
export interface DisplayComponentProps {
  displayBuffer: Uint8Array | null;
  displayConfig?: DisplayConfig;
  cpuState: Record<string, unknown>;
  running: boolean;
  phosphorType: PhosphorType;
  screenScale: number;
  characterRomOverride?: Uint8Array | null;
  lowercaseMod?: boolean;
}

export type DisplayComponent = ComponentType<DisplayComponentProps>;

class DisplayRegistry {
  private byType = new Map<string, DisplayComponent>();
  private byMachine = new Map<string, DisplayComponent>();

  /** Register a display component for a display.type value */
  registerType(type: string, component: DisplayComponent): void {
    this.byType.set(type, component);
  }

  /** Register a machine-specific override (takes priority over type-based) */
  registerMachine(machineId: string, component: DisplayComponent): void {
    this.byMachine.set(machineId, component);
  }

  /** Resolve: machine-specific first, then type-based, then null */
  resolve(machineId: string, displayType?: string): DisplayComponent | null {
    return (
      this.byMachine.get(machineId) ??
      (displayType ? this.byType.get(displayType) : null) ??
      null
    );
  }
}

export const displayRegistry = new DisplayRegistry();
