"use client";

import { useEffect } from "react";
import { createTypist } from "@/tools/ide/lib/type-keys";
import type { KeyboardHandler, WorkerSender } from "@/tools/ide/lib/keyboard-handler";
import type { KeyboardConfig } from "@/tools/ide/lib/types/machine-config";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

/**
 * Lets the page's controls type on the machine: the emulator's Keyboard
 * control, for a phone or a tablet, whose on-screen keyboard has no keys the
 * window hears go down.
 *
 * Offered while the machine has a keyboard that takes text. A front panel
 * takes none: it is worked by its switches.
 */
export function useMachineTyping(keyboard: KeyboardConfig | undefined, handler: KeyboardHandler | null, worker: WorkerSender): void {
  useEffect(() => {
    if (!handler || !keyboard || keyboard.type === "front-panel") return;
    const typist = createTypist(handler, worker);
    useActionsStore.getState().register({
      onTypeText: (text) => {
        // Keys reach the machine only while it runs, as those pressed on a keyboard do.
        if (useEmulatorStore.getState().runState === "running") typist.type(text);
      },
    });
    return () => {
      // What was still to be typed was for this machine, not the next.
      typist.stop();
      useActionsStore.getState().register({ onTypeText: null });
    };
  }, [keyboard, handler, worker]);
}
