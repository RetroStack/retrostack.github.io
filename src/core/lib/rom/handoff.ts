/**
 * ROM Handoff Protocol
 *
 * The contracts for passing ROM bytes between pages within one tab:
 *
 * - A file picked on the binary editor's landing page or library is staged for
 *   its edit page (`setPendingFile` / `takePendingFile`).
 * - A detected character-ROM region is sent from the binary editor to the
 *   character editor's binary-import route (`setCharacterEditorNavData` /
 *   `getCharacterEditorNavData`), which opens it as a new set.
 *
 * It lives in core because each side is owned by a different page or tool.
 * While the region hand-off sat in `binary-editor/lib/utils/crossNavigation.ts`,
 * the character editor had to import from the binary editor to read its own
 * inbox, which was the last static import between the two tools.
 *
 * Payloads travel through `sessionStorage` rather than the URL: a ROM can be
 * megabytes, and a URL cannot. Every read consumes its entry, so a refresh does
 * not re-import the same bytes. The decision to write - region detection and
 * the transfer-size limit - stays with the binary editor; only the storage
 * protocol is here.
 *
 * @module core/lib/rom/handoff
 */

import { createLogger } from "@/core/lib/log";
import { base64ToBinary } from "@/core/lib/rom/codec";
import {
  ROM_HANDOFF_SESSION_KEY_PENDING_ADDRESSES,
  ROM_HANDOFF_SESSION_KEY_PENDING_FILE,
  ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME,
} from "@/core/lib/storage/keys";
import { ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION } from "@/core/lib/storage/keys";

const log = createLogger("storage");

/**
 * A ROM staged for the binary editor's edit page
 */
export interface PendingFile {
  /** Base64 encoded bytes */
  data: string;
  /** Original filename */
  fileName: string;
  /** Where the file said its bytes go, when it was one that says */
  addresses?: RomLoadAddresses;
}

/**
 * Where a ROM written out as text (Intel HEX, S-record) says its bytes go.
 * Kept with the bytes, so that writing them out again puts them back there.
 */
export interface RomLoadAddresses {
  /** The address of the first byte */
  baseAddress?: number;
  /** Where execution starts: an S-record's termination record */
  entryPoint?: number;
  /** The text of an S-record's header record */
  header?: string;
}

/** The staged addresses as they were written, or undefined for anything else found under the key. */
function readAddresses(raw: string | null): RomLoadAddresses | undefined {
  if (!raw) return undefined;
  try {
    const stored = JSON.parse(raw) as Record<string, unknown>;
    const address = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 0xffffffff ? value : undefined);
    const baseAddress = address(stored.baseAddress);
    const entryPoint = address(stored.entryPoint);
    const header = typeof stored.header === "string" ? stored.header : undefined;
    const addresses = { ...(baseAddress !== undefined && { baseAddress }), ...(entryPoint !== undefined && { entryPoint }), ...(header !== undefined && { header }) };
    return Object.keys(addresses).length > 0 ? addresses : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Stage a ROM for the binary editor's edit page.
 *
 * Lets a refused write (typically `QuotaExceededError`) propagate, so the
 * caller can tell a too-large file apart from an unreadable one.
 */
export function setPendingFile(data: string, fileName: string, addresses?: RomLoadAddresses): void {
  sessionStorage.setItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILE, data);
  sessionStorage.setItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME, fileName);
  // Removed when there are none: a file staged earlier and never opened must not lend this one its addresses.
  if (addresses) sessionStorage.setItem(ROM_HANDOFF_SESSION_KEY_PENDING_ADDRESSES, JSON.stringify(addresses));
  else sessionStorage.removeItem(ROM_HANDOFF_SESSION_KEY_PENDING_ADDRESSES);
}

/**
 * Read and consume the staged ROM, or null when there is none (or only half of one).
 */
export function takePendingFile(): PendingFile | null {
  try {
    const data = sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILE);
    const fileName = sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME);
    if (!data || !fileName) return null;
    const addresses = readAddresses(sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_PENDING_ADDRESSES));

    sessionStorage.removeItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILE);
    sessionStorage.removeItem(ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME);
    sessionStorage.removeItem(ROM_HANDOFF_SESSION_KEY_PENDING_ADDRESSES);
    return { data, fileName, ...(addresses && { addresses }) };
  } catch {
    return null;
  }
}

/**
 * A character-ROM region in transit between the two editors
 */
export interface CharacterEditorNavData {
  /** Base64 encoded binary data for the region */
  data: string;
  /** Original filename */
  fileName: string;
  /** Character width */
  width: number;
  /** Character height */
  height: number;
  /** Start offset in original file */
  sourceOffset: number;
  /** End offset in original file */
  sourceEndOffset: number;
  /** Original file path (for back navigation) */
  sourceFile?: string;
}

/**
 * A byte range to highlight, passed through the URL rather than sessionStorage
 */
export interface HighlightParams {
  /** Start offset to highlight */
  start: number;
  /** End offset to highlight */
  end: number;
}

/**
 * Send a region to the character editor's binary import.
 *
 * Returns false when the browser refuses the write, so the caller can tell the
 * user instead of navigating to an empty import page.
 */
export function setCharacterEditorNavData(navData: CharacterEditorNavData): boolean {
  try {
    sessionStorage.setItem(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION, JSON.stringify(navData));
    return true;
  } catch {
    return false;
  }
}

/**
 * Read and consume the pending region handoff.
 *
 * Clears the entry as it reads, so a refresh does not re-import the same region.
 */
export function getCharacterEditorNavData(): CharacterEditorNavData | null {
  try {
    const stored = sessionStorage.getItem(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION);
    if (!stored) return null;

    // Removed before it is read: an entry that does not parse was left where
    // it was, and read again, and failed again, on every later visit.
    sessionStorage.removeItem(ROM_HANDOFF_SESSION_KEY_CHARACTER_REGION);
    try {
      return JSON.parse(stored) as CharacterEditorNavData;
    } catch (error) {
      log.warn("the region handed over from the Binary ROM Editor could not be read and is dropped:", error);
      return null;
    }
  } catch {
    // Session storage itself is closed to this page: there is nothing handed over to read.
    return null;
  }
}

/**
 * Decode a handoff payload's bytes.
 *
 * Returns null on malformed base64 rather than throwing. `base64ToBinary`
 * propagates `atob`'s exception, and this is a boundary reading data that a
 * previous page wrote - a corrupted entry should land the user on an empty
 * import page, not an error boundary.
 */
export function getNavDataBytes(navData: CharacterEditorNavData): Uint8Array | null {
  try {
    return base64ToBinary(navData.data);
  } catch {
    return null;
  }
}

/**
 * Parse a `highlight` query parameter of the form `start-end`.
 *
 * Accepts decimal or `0x`-prefixed hex on either side.
 */
export function parseHighlightParams(searchParams: URLSearchParams): HighlightParams | null {
  const highlight = searchParams.get("highlight");
  if (!highlight) return null;

  const match = highlight.match(/^(0x[0-9a-fA-F]+|\d+)-(0x[0-9a-fA-F]+|\d+)$/);
  if (!match) return null;

  const parseValue = (str: string): number => {
    if (str.startsWith("0x") || str.startsWith("0X")) {
      return parseInt(str.slice(2), 16);
    }
    return parseInt(str, 10);
  };

  const start = parseValue(match[1]);
  const end = parseValue(match[2]);

  if (isNaN(start) || isNaN(end) || start < 0 || end < start) {
    return null;
  }

  return { start, end };
}

/**
 * Whether the current navigation came from the binary editor
 */
export function isFromBinaryEditor(searchParams: URLSearchParams): boolean {
  return searchParams.get("source") === "binary-editor";
}
