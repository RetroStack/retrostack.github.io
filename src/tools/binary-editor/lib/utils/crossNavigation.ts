/**
 * Cross-Navigation - write side
 *
 * Sends a detected character-ROM region to the character editor. The payload
 * shape, the sessionStorage key and the read side live in
 * `@/core/lib/rom/handoff`, because the character editor needs them too and
 * cannot import from this tool.
 *
 * Hands a detected character ROM region from the Binary Editor to the
 * Character Editor's binary import through sessionStorage, and parses the
 * highlight parameter a hand-typed editor URL can carry.
 *
 * @module lib/binary-editor/utils/crossNavigation
 */

import type { CharacterRomRegion } from "../analysis/characterRom";
import { toCharacterSetConfig } from "../analysis/characterRom";
import { bytesToBase64 } from "./conversion";
import { SESSION_TRANSFER_LIMIT } from "../storage/keys";
import {
  CHARACTER_EDITOR_HANDOFF_KEY,
  type CharacterEditorNavData,
} from "@/core/lib/rom/handoff";

/**
 * Store navigation data and navigate to the Character Editor's binary import.
 *
 * The region travels through sessionStorage, which has the same size ceiling
 * as the landing page's file handoff. Returns false - and navigates nowhere -
 * when the region is over that limit or the browser refuses the write, so the
 * caller can tell the user instead of landing them on an empty import page.
 *
 * @param sourceData - Full binary data from the file
 * @param region - Detected character ROM region
 * @param fileName - Original filename
 * @param navigate - Performs the navigation; defaults to assigning location.href (injectable for tests)
 */
export function navigateToCharacterEditor(
  sourceData: Uint8Array,
  region: CharacterRomRegion,
  fileName: string,
  navigate: (url: string) => void = (url) => {
    window.location.href = url;
  }
): boolean {
  // Extract region data
  const regionData = sourceData.slice(region.startOffset, region.endOffset);
  if (regionData.length > SESSION_TRANSFER_LIMIT) {
    return false;
  }
  const config = toCharacterSetConfig(region);

  const navData: CharacterEditorNavData = {
    data: bytesToBase64(regionData),
    fileName: `${fileName} (region 0x${region.startOffset.toString(16).toUpperCase()})`,
    width: config.width,
    height: config.height,
    sourceOffset: region.startOffset,
    sourceEndOffset: region.endOffset,
  };

  try {
    sessionStorage.setItem(CHARACTER_EDITOR_HANDOFF_KEY, JSON.stringify(navData));
  } catch {
    return false;
  }

  // The site is exported with trailing slashes; a path without one is a
  // redirect on GitHub Pages, which can lose the query string.
  navigate("/tools/character-rom-editor/import/binary/?source=binary-editor");
  return true;
}

