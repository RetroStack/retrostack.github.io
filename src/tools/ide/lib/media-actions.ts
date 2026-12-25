/**
 * What the cassette deck and the floppy drives do with a tape or a disk:
 * name it in its store, then tell the machine. The two panels and the agent's
 * tools all act through here.
 *
 * @module tools/ide/lib/media-actions
 */

import { quoteName } from "@/core/agent/lib/confirmText";
import { errorMessage } from "@/core/lib/errors";
import { createDiskImage } from "@/tools/ide/lib/core/emulator/disk/detect";
import { ensureRegistered as ensureDiskFormats } from "@/tools/ide/lib/disk-converter/convert";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { blankDisk, diskFormatFromName, emptyDrive, type BlankDiskFormat } from "@/tools/ide/lib/blank-disk";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";

/** Puts a tape in the deck. */
export function loadCassette(name: string, bytes: Uint8Array): void {
  useCassetteStore.getState().setFileName(name);
  useActionsStore.getState().onCassetteLoad?.(bytes, name);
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
