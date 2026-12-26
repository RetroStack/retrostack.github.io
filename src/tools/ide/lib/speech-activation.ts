/**
 * A machine an agent starts, with a speech synthesiser plugged in, on a page
 * nobody has clicked.
 *
 * An agent's call is no click, and a browser plays a page no sound until
 * someone has clicked it. The machine runs all the same, so the call that
 * started it is not failed: it is told that the speech is waiting, in the
 * word `ide_get_state` uses of the machine's other sound, and the user is
 * asked for the click.
 */

import { activationRequest, hasStickyActivation } from "@/core/agent/lib/activation";
import { peripheralRegistry } from "@/tools/ide/lib/core/peripheral-registry";
import { getEnabledPeripherals } from "@/tools/ide/lib/peripherals";
import { useToastStore } from "@/tools/ide/store/toast-store";

/** What a call that started such a machine adds to what it returns. */
export interface SpeechHeldBack {
  audio: "needs-user-gesture";
  note: string;
}

const WHAT = "play the machine's speech";

/** What to say of this machine's speech, having started it: null where it has none, or where it will be heard. */
export function speechHeldBack(machineId: string): SpeechHeldBack | null {
  if (hasStickyActivation()) return null;
  const enabled = getEnabledPeripherals(machineId);
  // Only what fits the machine is ever plugged into it, whatever is on record.
  if (!peripheralRegistry.getForMachine(machineId).some((peripheral) => peripheral.category === "speech" && enabled.has(peripheral.id))) return null;
  // One standing request, however often the machine is started.
  useToastStore.getState().addToast(activationRequest(WHAT), "info", { key: "speech-activation" });
  return {
    audio: "needs-user-gesture",
    note: "The browser plays the machine's speech only after the user has clicked the page. The machine runs meanwhile, and what it says is not heard: ask them to click anywhere on the page.",
  };
}
