/**
 * Cassette tape image format registry — for container formats that
 * produce pre-timed transitions directly (TZX, Commodore TAP, WAV, CSW, UEF, etc.).
 *
 * A CassetteFormat handles structured container files that already contain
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
  /**
   * Parse a container file into playback transitions. What the format could
   * not play as the tape asks, and played the tape without, it adds to
   * `warnings` in words for whoever loaded the tape.
   */
  toTransitions(data: Uint8Array, clockHz: number, warnings?: string[]): Transition[];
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

  /**
   * Auto-detect: try content first, then fall back to extension.
   *
   * The extension fallback is permissive by default.
   *
   * `strict` makes an extension-only match prove itself against that format's
   * own `detect()`. Without it the converter reported a 147-byte text file
   * named `garbage.tap` as "TAP (Commodore), 127 transitions", despite it
   * lacking the `C64-TAPE-RAW` signature that the format defines and already
   * checks for; and the emulator's deck gave every TRS-80 `.cas` to the Atari
   * reader. Both ask for `strict` now, and a file no format recognises goes
   * to the machine's own encoding.
   */
  detect(data: Uint8Array, filename: string, options?: { strict?: boolean }): CassetteFormat | undefined {
    const byContent = this.detectByContent(data);
    if (byContent) return byContent;

    const byExtension = this.detectByExtension(filename);
    if (!byExtension) return undefined;
    if (options?.strict && !byExtension.detect(data)) return undefined;
    return byExtension;
  }

  getAll(): CassetteFormat[] {
    return [...this.formats.values()];
  }
}

export const cassetteFormatRegistry = new CassetteFormatRegistry();
