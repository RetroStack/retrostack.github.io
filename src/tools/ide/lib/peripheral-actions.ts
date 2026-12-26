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
import { useToastStore } from "@/tools/ide/store/toast-store";
import { useWaferStore } from "@/tools/ide/store/wafer-store";
import { triggerDownload } from "@/core/lib/download";
import { errorMessage } from "@/core/lib/errors";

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

/** The sizes a blank wafer is offered in, in kilobytes. */
export const WAFER_KILOBYTES = [4, 8, 16, 32, 64] as const;

/** What the drive says it holds, put where the panel reads it, under the name it goes by. */
function waferNow(answer: Extract<WorkerEvent, { type: "waferState" }>, fileName: string | null): void {
  useWaferStore.getState().setWafer(answer.loaded && fileName !== null ? { fileName, length: answer.length, writeProtected: answer.writeProtected } : null);
}

/** Put a wafer in the Stringy Floppy. Rejects with the machine's reason, and names nothing, where it is refused. */
export async function loadWafer(name: string, bytes: Uint8Array, writeProtect = false): Promise<void> {
  // A copy: the machine keeps what it is sent, and the caller's bytes stay the caller's.
  waferNow(await ask({ type: "waferLoad", data: bytes.slice().buffer as ArrayBuffer, writeProtect }, "waferState"), name);
}

/** Put a blank wafer of so many kilobytes in the drive: the name it was given. */
export async function newWafer(kilobytes: number): Promise<string> {
  const name = `wafer-${kilobytes}k.bin`;
  waferNow(await ask({ type: "waferBlank", size: kilobytes * 1024 }, "waferState"), name);
  return name;
}

/** Take the wafer out of the drive. */
export async function ejectWafer(): Promise<void> {
  waferNow(await ask({ type: "waferEject" }, "waferState"), null);
}

/** The wafer as the machine holds it now, with what a program wrote to it, under the name the drive shows. */
export async function readWafer(): Promise<{ name: string; bytes: Uint8Array }> {
  const { data } = await ask({ type: "waferSave" }, "waferData");
  return { name: useWaferStore.getState().fileName ?? "wafer.bin", bytes: new Uint8Array(data) };
}

/** Downloads the wafer. False, with a toast that says why, when the machine has none to give. */
export async function downloadWafer(): Promise<boolean> {
  try {
    const { name, bytes } = await readWafer();
    triggerDownload(new Blob([new Uint8Array(bytes)], { type: "application/octet-stream" }), name);
    return true;
  } catch (e) {
    useToastStore.getState().addToast(`Could not download the wafer: ${errorMessage(e)}`, "error");
    return false;
  }
}

/**
 * A peripheral was taken out of the machine: what the page held for it goes
 * too. The one plugged in next starts with nothing held and no wafer.
 */
export function forgetPeripheral(peripheralId: string): void {
  if (peripheralId === "trs80-joystick") useJoystickStore.getState().release();
  if (peripheralId === "stringy-floppy") useWaferStore.getState().reset();
}
