/**
 * Disk image format detection and factory.
 * Delegates to the pluggable DiskFormatRegistry.
 */
import type { DiskImage } from "./types";
import { diskFormatRegistry } from "./disk-format-registry";

/**
 * Create a DiskImage from raw data, using the format hint or auto-detection.
 *
 * JV1 has no header, so its format takes anything, which is how a real JV1
 * image is read at all. It is also how any file mounted: a page of text went
 * into the drive as a disk of no tracks. Nothing in the bytes tells the two
 * apart; the result does. A disk with no tracks is not a disk.
 */
export function createDiskImage(data: Uint8Array, format: string): DiskImage {
  const disk = diskFormatRegistry.create(data, format);
  if (disk.tracks === 0) {
    const read = diskFormatRegistry.getAll().map((known) => known.id.toUpperCase()).sort();
    throw new Error(`The file holds no tracks, so it is not a disk image. ${read.slice(0, -1).join(", ")} and ${read.at(-1)} images are read.`);
  }
  return disk;
}
