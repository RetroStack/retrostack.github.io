import { create } from "zustand";
import type { JoystickSwitches } from "@/tools/ide/lib/core/emulator/components/peripherals/trs80-joystick";

/** A stick nobody holds. */
export const RELEASED: JoystickSwitches = { up: false, down: false, left: false, right: false, fire: false };

interface JoystickState {
  /** What is held now: by the on-screen stick, a gamepad or an agent. The machine is told the same. */
  held: JoystickSwitches;
  setHeld: (held: JoystickSwitches) => void;
  /** Let go of everything, as a machine that has just been loaded has. */
  release: () => void;
}

export const useJoystickStore = create<JoystickState>((set) => ({
  held: RELEASED,
  setHeld: (held) => set({ held }),
  release: () => set({ held: RELEASED }),
}));
