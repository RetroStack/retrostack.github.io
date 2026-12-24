/**
 * What the cassette deck and the floppy drives do with a tape or a disk:
 * name it in its store, then tell the machine. The two panels and the agent's
 * tools all act through here.
 *
 * @module tools/ide/lib/media-actions
 */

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

/** Puts a disk image in a drive, read in the format its name says unless one is given. */
export function loadDisk(drive: number, name: string, bytes: Uint8Array, format: string = diskFormatFromName(name)): void {
  useDiskStore.getState().setFileName(drive, name);
  useActionsStore.getState().onDiskLoad?.(drive, bytes, format);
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
