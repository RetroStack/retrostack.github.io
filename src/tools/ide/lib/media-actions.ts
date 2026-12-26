/**
 * What the cassette deck and the floppy drives do with a tape or a disk:
 * name it in its store, then tell the machine; and take a disk back out of
 * the machine as a file. The two panels and the agent's tools all act
 * through here.
 *
 * @module tools/ide/lib/media-actions
 */

import { quoteName } from "@/core/agent/lib/confirmText";
import { triggerDownload } from "@/core/lib/download";
import { errorMessage } from "@/core/lib/errors";
import { createDiskImage } from "@/tools/ide/lib/core/emulator/disk/detect";
import { ensureRegistered as ensureDiskFormats } from "@/tools/ide/lib/disk-converter/convert";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { blankDisk, diskFormatFromName, emptyDrive, type BlankDiskFormat } from "@/tools/ide/lib/blank-disk";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import type { WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { WorkerRequest } from "@/tools/ide/lib/worker-requests";

type DeckCommand = Extract<WorkerRequest, { type: "cassetteLoad" | "cassetteStop" | "cassetteRewind" }>;

/** Ask the deck to do something, and put what it then holds where its panel reads it. Rejects with the machine's reason. */
async function askDeck(command: DeckCommand): Promise<Extract<WorkerEvent, { type: "cassetteState" }>> {
  const request = useActionsStore.getState().request;
  if (!request) throw new Error("No machine is running.");
  const answer = await request(command);
  if (answer.type !== "cassetteState") throw new Error(answer.type === "error" ? answer.message : `The emulator answered ${answer.type}.`);
  useCassetteStore.getState().setTransport(answer.mode, answer.position, answer.length, answer.clockHz);
  return answer;
}

/**
 * Puts a tape in the deck, and waits for the machine to have read it: the
 * deck then names it, with what its reader left out of it. Rejects with the
 * machine's reason where the tape could not be read, and the deck is as it was.
 */
export async function loadCassette(name: string, bytes: Uint8Array): Promise<void> {
  const data = (bytes.buffer as ArrayBuffer).slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const { warnings = [] } = await askDeck({ type: "cassetteLoad", data, filename: name });
  const deck = useCassetteStore.getState();
  deck.setFileName(name);
  deck.setWarnings(warnings);
}

/** Stops the tape where it is, and leaves it in the deck. A recording is ended, and what was recorded is handed over. */
export async function stopCassette(): Promise<void> {
  await askDeck({ type: "cassetteStop" });
}

/** Winds the tape back to its start and plays it from there. */
export async function rewindCassette(): Promise<void> {
  await askDeck({ type: "cassetteRewind" });
}

/** Takes the tape out of the deck. */
export function ejectCassette(): void {
  useActionsStore.getState().onCassetteEject?.();
  useCassetteStore.getState().setFileName(null);
}

/**
 * Why a file cannot go in a drive, in words for whoever chose it; null when it
 * can. It is read here as the machine would read it, so that a file that is no
 * disk is refused before the drive is given its name.
 */
export function diskProblem(name: string, bytes: Uint8Array, format: string = diskFormatFromName(name)): string | null {
  ensureDiskFormats();
  try {
    createDiskImage(bytes, format);
    return null;
  } catch (e) {
    return `Could not load ${quoteName(name)}: ${errorMessage(e)}`;
  }
}

/**
 * Puts a disk image in a drive, read in the format its name says unless one is
 * given. False, with a toast that says why, for a file that is no disk: the
 * drive keeps what it held, under the name it had.
 */
export function loadDisk(drive: number, name: string, bytes: Uint8Array, format: string = diskFormatFromName(name)): boolean {
  const problem = diskProblem(name, bytes, format);
  if (problem) {
    useToastStore.getState().addToast(problem, "error");
    return false;
  }
  useDiskStore.getState().setFileName(drive, name);
  useActionsStore.getState().onDiskLoad?.(drive, bytes, format);
  return true;
}

/** Takes the disk out of a drive. */
export function ejectDisk(drive: number): void {
  useActionsStore.getState().onDiskEject?.(drive);
  useDiskStore.getState().setFileName(drive, null);
}

/**
 * The disk in a drive as the machine holds it now, with what a program wrote
 * to it, under the name the drive shows. Rejects with the machine's reason
 * for a drive with no disk.
 */
export async function readDisk(drive: number): Promise<{ name: string; bytes: Uint8Array }> {
  const save = useActionsStore.getState().onDiskSave;
  if (!save) throw new Error("No machine is running.");
  const bytes = await save(drive);
  // A disk the drive has no name for is named for its drive; `.dsk` is read by its content.
  return { name: useDiskStore.getState().drives[drive]?.fileName ?? `drive${drive}.dsk`, bytes };
}

/** Downloads the disk in a drive. False, with a toast that says why, when the machine has none to give. */
export async function downloadDisk(drive: number): Promise<boolean> {
  try {
    const { name, bytes } = await readDisk(drive);
    triggerDownload(new Blob([new Uint8Array(bytes)], { type: "application/octet-stream" }), name);
    return true;
  } catch (e) {
    useToastStore.getState().addToast(`Could not download the disk in drive ${drive}: ${errorMessage(e)}`, "error");
    return false;
  }
}

/**
 * A blank disk into the first empty drive: which drive, and the name it was
 * given. Null when every drive holds a disk; none is put over another.
 */
export function createBlankDisk(format: BlankDiskFormat, tracks: number): { drive: number; name: string } | null {
  const drive = emptyDrive(useDiskStore.getState().drives);
  if (drive === null) return null;
  const { data, name } = blankDisk(format, tracks);
  loadDisk(drive, name, data, format);
  return { drive, name };
}
