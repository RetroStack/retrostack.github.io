/**
 * Cassette tape image format registry — for container formats that
 * produce pre-timed transitions directly (TZX, Commodore TAP, WAV, CSW, UEF, etc.).
 *
 * Unlike CassetteCodec (which converts raw bytes ↔ FSK transitions),
 * CassetteFormat handles structured container files that already contain
 * timing or pulse data.
 */

import type { Transition } from "./cassette-tape";

export interface CassetteFormat {
  /** Format identifier (e.g. "tzx", "tap-c64", "wav") */
  id: string;
  /** Human-readable name */
  name: string;
  /** File extensions this format handles (e.g. [".tzx", ".tap"]) */
  extensions: string[];
  /** Detection priority — higher values checked first (resolves extension collisions) */
  priority: number;
  /** Return true if the data matches this format's magic bytes / structure */
  detect(data: Uint8Array): boolean;
  /** Parse a container file into playback transitions */
  toTransitions(data: Uint8Array, clockHz: number): Transition[];
  /** Serialize transitions back to this container format (optional) */
  fromTransitions?(transitions: Transition[], clockHz: number): Uint8Array;
}

class CassetteFormatRegistry {
  private formats = new Map<string, CassetteFormat>();

  register(format: CassetteFormat): void {
    this.formats.set(format.id, format);
  }

  get(id: string): CassetteFormat | undefined {
    return this.formats.get(id);
  }

  /** Find a format by file extension (returns highest-priority match) */
  detectByExtension(filename: string): CassetteFormat | undefined {
    const ext = "." + (filename.split(".").pop()?.toLowerCase() ?? "");
    const matches: CassetteFormat[] = [];
    for (const fmt of this.formats.values()) {
      if (fmt.extensions.includes(ext)) matches.push(fmt);
    }
    matches.sort((a, b) => b.priority - a.priority);
    return matches[0];
  }

  /** Find a format by inspecting file content (magic bytes) */
  detectByContent(data: Uint8Array): CassetteFormat | undefined {
    const matches: CassetteFormat[] = [];
    for (const fmt of this.formats.values()) {
      if (fmt.detect(data)) matches.push(fmt);
    }
    matches.sort((a, b) => b.priority - a.priority);
    return matches[0];
  }

  /** Auto-detect: try content first, then fall back to extension */
  detect(data: Uint8Array, filename: string): CassetteFormat | undefined {
    return this.detectByContent(data) ?? this.detectByExtension(filename);
  }

  getAll(): CassetteFormat[] {
    return [...this.formats.values()];
  }
}

export const cassetteFormatRegistry = new CassetteFormatRegistry();
