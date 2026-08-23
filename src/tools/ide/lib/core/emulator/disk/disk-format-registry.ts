/**
 * Pluggable disk format registry — allows system plugins to register
 * their disk image formats for auto-detection and explicit creation.
 */

import type { DiskImage } from "./types";

export interface DiskFormatPlugin {
  /** Format identifier (e.g. "jv1", "jv3", "dmk") */
  id: string;
  /** File extensions this format handles */
  extensions: string[];
  /** Create a DiskImage from raw file data */
  create(data: Uint8Array): DiskImage;
  /** Return true if the data looks like this format */
  detect(data: Uint8Array): boolean;
  /** Detection priority — higher values are checked first */
  priority: number;
}

class DiskFormatRegistry {
  private formats = new Map<string, DiskFormatPlugin>();

  register(format: DiskFormatPlugin): void {
    this.formats.set(format.id, format);
  }

  /** Create a disk image, using format hint or auto-detection */
  create(data: Uint8Array, formatHint?: string): DiskImage {
    // Try exact format match first
    if (formatHint) {
      const fmt = this.formats.get(formatHint.toLowerCase());
      if (fmt) return fmt.create(data);
    }

    // Auto-detect by trying each format in priority order
    const sorted = [...this.formats.values()].sort((a, b) => b.priority - a.priority);
    for (const fmt of sorted) {
      if (fmt.detect(data)) return fmt.create(data);
    }

    // Last resort: try the lowest priority format
    if (sorted.length > 0) {
      return sorted[sorted.length - 1].create(data);
    }

    throw new Error(`Unknown disk format${formatHint ? `: ${formatHint}` : ""}`);
  }

  getAll(): DiskFormatPlugin[] {
    return [...this.formats.values()];
  }
}

export const diskFormatRegistry = new DiskFormatRegistry();
