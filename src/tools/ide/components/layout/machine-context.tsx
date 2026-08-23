"use client";

import { createContext, useContext } from "react";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

/**
 * The machine props the emulator and config panels need.
 *
 * These used to be closed over by DockableLayout's `factory`, which is why the factory had
 * to list `[props]` as its dependency and therefore changed identity on every render of
 * the page — including every keystroke in the editor, since page.tsx subscribes to the
 * source. Memoising the factory on its own would have been worse than the churn: the
 * panels receive their machineConfig THROUGH that closure, so a `[]` dependency list would
 * have frozen them on whatever config existed when the layout first mounted.
 *
 * Routing the props through context instead is what makes the memoisation safe. The panels
 * re-render when the context value changes; the factory never has to.
 */
export interface MachineContextValue {
  machineId: string;
  machineConfig: MachineConfig | null;
  charRomOverride: Uint8Array | null;
  lowercaseMod: boolean;
  onConfigRomChange: (componentId: string, data: Uint8Array) => void;
  onCharRomChange: (data: Uint8Array | null) => void;
  onLowercaseModChange: (v: boolean) => void;
}

const MachineContext = createContext<MachineContextValue | null>(null);

export const MachineProvider = MachineContext.Provider;

export function useMachineContext(): MachineContextValue {
  const value = useContext(MachineContext);
  if (!value) {
    throw new Error("useMachineContext must be used inside a MachineProvider");
  }
  return value;
}
