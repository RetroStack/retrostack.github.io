/**
 * What is done to a peripheral by hand. Its panel's buttons and the agent's
 * tools both act through here, so a peripheral is worked one way.
 *
 * @module tools/ide/lib/peripheral-actions
 */

import type { WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { WorkerRequest } from "@/tools/ide/lib/worker-requests";
import type { JoystickSwitches } from "@/tools/ide/lib/core/emulator/components/peripherals/trs80-joystick";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { RELEASED, useJoystickStore } from "@/tools/ide/store/joystick-store";

/** Ask the machine, and take the answer of the kind expected. Any other answer is the machine's reason. */
async function ask<T extends WorkerEvent["type"]>(command: WorkerRequest, expected: T): Promise<Extract<WorkerEvent, { type: T }>> {
  const request = useActionsStore.getState().request;
  if (!request) throw new Error("No machine is running.");
  const answer = await request(command);
  if (answer.type !== expected) throw new Error(answer.type === "error" ? answer.message : `The emulator answered ${answer.type}.`);
  return answer as Extract<WorkerEvent, { type: T }>;
}

/**
 * Print what the screen shows onto the printer's paper, as the Screen Printer
 * does. Answers with the text printed; the machine puts it on the paper the
 * way it puts anything a printer prints.
 */
export async function printScreen(): Promise<string> {
  return (await ask({ type: "screenCapture" }, "screenCaptured")).text;
}

/**
 * Hold or let go of the joystick's switches: those named, the rest as they
 * were. The on-screen stick, a gamepad and the agent's tool all hold it
 * through here, so the panel shows what any of them holds. The machine is
 * told the whole stick, and only when something changed.
 */
export function holdJoystick(change: Partial<JoystickSwitches>): void {
  const { held, setHeld } = useJoystickStore.getState();
  const next = { ...held };
  for (const which of Object.keys(RELEASED) as (keyof JoystickSwitches)[]) {
    if (change[which] !== undefined) next[which] = change[which];
  }
  if ((Object.keys(RELEASED) as (keyof JoystickSwitches)[]).every((which) => next[which] === held[which])) return;
  setHeld(next);
  useActionsStore.getState().send?.({ type: "joystickState", ...next });
}
