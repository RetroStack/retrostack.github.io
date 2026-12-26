/**
 * Cross-Navigation - write side
 *
 * Sends a detected character-ROM region to the character editor's binary
 * import, with what that page needs to lead back here: the document the
 * region is from, or the whole file where the library holds none. The
 * payload's shape, the storage protocol, the way back's address and the
 * `highlight` parameter it carries are in `@/core/lib/rom/handoff`, because
 * the character editor needs them too and cannot import from this tool.
 *
 * @module lib/binary-editor/utils/crossNavigation
 */

import type { CharacterRomRegion } from "@/tools/binary-editor/lib/analysis/characterRom";
import { toCharacterSetConfig } from "@/tools/binary-editor/lib/analysis/characterRom";
import { bytesToBase64 } from "./conversion";
import { SESSION_TRANSFER_LIMIT } from "@/tools/binary-editor/lib/storage/keys";
import { setCharacterEditorNavData, setReturnFile, type CharacterEditorNavData, type RomLoadAddresses } from "@/core/lib/rom/handoff";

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
 * @param from - What the way back leads to: the library's document by its id. Without one the whole
 *   file is kept for it, with where its bytes go, when it is small enough and the browser takes it.
 */
export function navigateToCharacterEditor(
  sourceData: Uint8Array,
  region: CharacterRomRegion,
  fileName: string,
  navigate: (url: string) => void = (url) => {
    window.location.href = url;
  },
  from: { documentId?: string; addresses?: RomLoadAddresses } = {},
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
    ...(from.documentId
      ? { documentId: from.documentId }
      : { fileKept: sourceData.length <= SESSION_TRANSFER_LIMIT && setReturnFile({ data: bytesToBase64(sourceData), fileName, addresses: from.addresses }) }),
  };

  if (!setCharacterEditorNavData(navData)) {
    return false;
  }

  // The site is exported with trailing slashes; a path without one is a
  // redirect on GitHub Pages, which can lose the query string.
  navigate("/tools/character-rom-editor/import/binary/?source=binary-editor");
  return true;
}

