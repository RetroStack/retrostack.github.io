/**
 * Disk image format detection and factory.
 * Delegates to the pluggable DiskFormatRegistry.
 */
import type { DiskImage } from "./types";
import { diskFormatRegistry } from "./disk-format-registry";

/**
 * Create a DiskImage from raw data, using the format hint or auto-detection.
 */
export function createDiskImage(data: Uint8Array, format: string): DiskImage {
  return diskFormatRegistry.create(data, format);
}
