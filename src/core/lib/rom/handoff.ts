/**
 * Character ROM Handoff Protocol
 *
 * The contract for sending a detected character-ROM region from one editor to
 * the other. The binary editor writes it after a user picks a region out of a
 * dump; the character editor reads it on its binary-import route and opens the
 * region as a new set.
 *
 * It lives in core because it is genuinely shared - each tool owns one half.
 * While the whole thing sat in `binary-editor/lib/utils/crossNavigation.ts`, the
 * character editor had to import from the binary editor to read its own inbox,
 * which was the last static import between the two tools.
 *
 * The payload travels through `sessionStorage` rather than the URL: a region can
 * be megabytes, and a URL cannot. The write side stays in the binary editor,
 * since it depends on that tool's region detection and its transfer-size limit.
 *
 * @module core/lib/rom/handoff
 */

import { base64ToBinary } from "@/core/lib/rom/codec";

/**
 * sessionStorage key the handoff travels under.
 *
 * Unprefixed and unchanged from when this lived in the binary editor's keys
 * module: renaming it would strand any handoff written by a tab that loaded
 * before a deploy.
 */
export const CHARACTER_EDITOR_HANDOFF_KEY = "binary-editor-to-char-editor";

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
 * Read and consume the pending handoff.
 *
 * Clears the entry as it reads, so a refresh does not re-import the same region.
 */
export function getCharacterEditorNavData(): CharacterEditorNavData | null {
  try {
    const stored = sessionStorage.getItem(CHARACTER_EDITOR_HANDOFF_KEY);
    if (!stored) return null;

    const data = JSON.parse(stored) as CharacterEditorNavData;
    sessionStorage.removeItem(CHARACTER_EDITOR_HANDOFF_KEY);
    return data;
  } catch {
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
