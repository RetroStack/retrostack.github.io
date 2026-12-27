/**
 * Pure conversion logic for the tape format converter.
 * No React dependencies — can be called from store actions.
 */

import { errorMessage } from "@/core/lib/errors";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { cassetteFormatRegistry } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { registerAllCassetteFormats } from "@/tools/ide/lib/core/emulator/cassette/formats";
import { wavFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/wav";
import { cswFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/csw";
import { casFile } from "@/tools/ide/lib/core/emulator/components/trs80/cas-encoding";
import { casTrs80Format } from "./cas-trs80-format";
import { encodingAdapters, getEncodingAdapter } from "./encoding-adapters";
import { DATA_IMAGE_FORMATS, DEFAULT_PARSE_CLOCK, FORMAT_TO_ENCODING, REFERENCE_CLOCKS } from "./constants";
import type { CheckedDecode } from "@/tools/ide/lib/core/emulator/cassette/encodings/checked-decode";

// Ensure formats are registered (idempotent)
let formatsRegistered = false;
export function ensureFormatsRegistered(): void {
  if (formatsRegistered) return;
  registerAllCassetteFormats();
  formatsRegistered = true;
}

/** Detect format and parse input file to transitions */
export function detectAndParse(data: Uint8Array, filename: string): {
  formatId: string;
  formatName: string;
  transitions: Transition[];
  clockHz: number;
  /** What the format's reader could not play as the tape asks, and played the tape without. */
  warnings: string[];
} | { error: string } {
  ensureFormatsRegistered();

  // `strict`: a file the user has just dropped in, not a tape they have chosen
  // to mount. An extension-only match has to prove itself, or any file named
  // `.tap` came back as "TAP (Commodore), 127 transitions" and converted.
  // The TRS-80's own .cas is the converter's to read, and is tried last: the other
  // tapes named .cas say what they are in their first bytes.
  const format = cassetteFormatRegistry.detect(data, filename, { strict: true }) ?? (casTrs80Format.detect(data) ? casTrs80Format : undefined);
  if (!format) {
    // With what it does read, by each format's short name: CAS, TZX, WAV.
    const reads = [...new Set(cassetteFormatRegistry.getAll().map((known) => known.name.split(" ")[0]))].sort();
    return { error: `Unrecognized file format: ${filename}. This converter reads ${reads.slice(0, -1).join(", ")} and ${reads.at(-1)} tapes.` };
  }

  // Use the implied encoding's clock if available, else default
  const impliedEncoding = FORMAT_TO_ENCODING[format.id];
  const clockHz = impliedEncoding
    ? (REFERENCE_CLOCKS[impliedEncoding]?.clockHz ?? DEFAULT_PARSE_CLOCK)
    : DEFAULT_PARSE_CLOCK;

  try {
    const warnings: string[] = [];
    const transitions = format.toTransitions(data, clockHz, warnings);
    // A file that is its format and holds no signal: a WAV of silence, or one
    // whose sound is compressed, which is not read, or a UEF that did not inflate. It was opened as a tape of no
    // transitions, and Convert & Download saved a file of no bytes. The
    // emulator refuses the same file, in these words.
    if (transitions.length === 0) {
      return { error: `"${filename}" was detected as ${format.name} but decoded to no audio.` };
    }
    return {
      formatId: format.id,
      formatName: format.name,
      transitions,
      clockHz,
      warnings,
    };
  } catch (e) {
    return { error: `Failed to parse ${format.name}: ${errorMessage(e)}` };
  }
}

/** Convert transitions to WAV file bytes */
export function transitionsToWav(transitions: Transition[], clockHz: number): Uint8Array {
  return wavFormat.fromTransitions!(transitions, clockHz);
}

/** Convert transitions to CSW file bytes */
export function transitionsToCsw(transitions: Transition[], clockHz: number): Uint8Array {
  return cswFormat.fromTransitions!(transitions, clockHz);
}

/** Decode transitions using a specific encoding → raw bytes: `decodeTape`'s, without what it says of them. */
export function decodeWithEncoding(
  transitions: Transition[],
  encodingId: string,
  clockHz: number,
): Uint8Array | { error: string } {
  const decoded = decodeTape(transitions, encodingId, clockHz);
  return "error" in decoded ? decoded : decoded.bytes;
}

/**
 * Decode transitions with an encoding, with what the tape's own checks say
 * of the result: a checksum that fails, bytes that fail their parity,
 * records taken from their second copy. An encoding with nothing to check by
 * has no problems to give.
 */
export function decodeTape(transitions: Transition[], encodingId: string, clockHz: number): CheckedDecode | { error: string } {
  const adapter = getEncodingAdapter(encodingId);
  if (!adapter) return { error: `Unknown encoding: ${encodingId}` };

  try {
    return adapter.decodeChecked?.(transitions, clockHz) ?? { bytes: adapter.decode(transitions, clockHz), problems: [] };
  } catch (e) {
    return { error: `Decode failed with ${adapter.name}: ${errorMessage(e)}` };
  }
}

/**
 * What a tape decoded to, as a file: a TRS-80 tape as the .cas an emulator
 * loads, with the leader and sync byte the decoder took off; any other as
 * the bytes themselves.
 */
export function decodedFile(bytes: Uint8Array, encodingId: string): { bytes: Uint8Array; extension: "cas" | "bin" } {
  return encodingId === "trs80-cas" ? { bytes: casFile(bytes), extension: "cas" } : { bytes, extension: "bin" };
}

/** Re-encode raw bytes for a target system → transitions at target clock */
export function reEncode(
  rawBytes: Uint8Array,
  targetEncodingId: string,
): { transitions: Transition[]; clockHz: number } | { error: string } {
  const adapter = getEncodingAdapter(targetEncodingId);
  if (!adapter) return { error: `Unknown encoding: ${targetEncodingId}` };

  try {
    const transitions = adapter.encode(rawBytes, adapter.referenceClockHz);
    return { transitions, clockHz: adapter.referenceClockHz };
  } catch (e) {
    return { error: `Encode failed with ${adapter.name}: ${errorMessage(e)}` };
  }
}

/** Get the implied source encoding for a detected format */
export function getImpliedEncoding(formatId: string): string | null {
  return FORMAT_TO_ENCODING[formatId] ?? null;
}

/**
 * The bytes a tape file holds with no encoding to read them by: the file
 * itself, where its format is its data (`DATA_IMAGE_FORMATS`). Null for a
 * recording, which shows nothing until an encoding is chosen.
 */
export function heldData(formatId: string | null, file: Uint8Array | null): Uint8Array | null {
  return formatId !== null && DATA_IMAGE_FORMATS.has(formatId) ? file : null;
}

/** Estimate duration in seconds from transitions and clock */
export function estimateDuration(transitions: Transition[], clockHz: number): number {
  if (transitions.length === 0 || clockHz === 0) return 0;
  return transitions[transitions.length - 1].tState / clockHz;
}

/** Format duration as m:ss or h:mm:ss */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  if (m < 60) return `${m}m ${s.toString().padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${(m % 60).toString().padStart(2, "0")}m`;
}

/** Get all encoding adapters */
export { encodingAdapters };
