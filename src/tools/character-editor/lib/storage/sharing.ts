/**
 * Character ROM Editor - Sharing Utilities
 *
 * Functions for encoding/decoding character sets into shareable URLs.
 * Uses v2 compressed format with DEFLATE compression and base64url encoding.
 */

import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { serializeCharacterRom, parseCharacterRom } from "@/tools/character-editor/lib/import/binary";
import { bytesPerCharacter } from "@/core/lib/rom/types";
import {
  base64urlEncode,
  base64urlDecode,
  compressData,
  decompressData,
  extractFromUrl,
  getHashFromUrl,
  isUrlWithinRecommendedLength,
  isUrlWithinMaxLength,
  getUrlLengthStatus,
} from "@/core/lib/storage/sharingUtils";

// Re-export shared utilities for convenience
export {
  MAX_RECOMMENDED_URL_LENGTH,
  MAX_URL_LENGTH,
  extractFromUrl,
  getHashFromUrl,
  isUrlWithinRecommendedLength,
  isUrlWithinMaxLength,
  getUrlLengthStatus,
} from "@/core/lib/storage/sharingUtils";

/**
 * Share format version prefix
 */
const SHARE_VERSION_PREFIX = "2:";

/**
 * The v2 header stores each dimension in a single byte, so 1..255 is the whole
 * representable range. A zero would make parseCharacterRom divide by a
 * zero-byte character size and allocate forever, so both ends are checked when
 * a link is minted and again when one is opened.
 */
const MIN_SHARE_DIMENSION = 1;
const MAX_SHARE_DIMENSION = 255;

function assertShareableDimensions(width: number, height: number): void {
  const inRange = (value: number) =>
    Number.isInteger(value) && value >= MIN_SHARE_DIMENSION && value <= MAX_SHARE_DIMENSION;
  if (!inRange(width) || !inRange(height)) {
    throw new Error(
      `Character dimensions must be between ${MIN_SHARE_DIMENSION}x${MIN_SHARE_DIMENSION} and ` +
        `${MAX_SHARE_DIMENSION}x${MAX_SHARE_DIMENSION} pixels (got ${width}x${height})`,
    );
  }
}

/**
 * How much a shared set may hold. The decompressed payload may be 4 MB, which
 * for a 1x1 set is four million characters - each an object with its own
 * pixel rows, built by the page the link opens before anything is shown. No
 * set comes near either number: the largest bundled one has 1,024 characters.
 */
export const MAX_SHARE_CHARACTERS = 65_536;
export const MAX_SHARE_PIXELS = 16_777_216;
/**
 * Every row of every character is an array of its own, so a set of tall,
 * narrow characters stays under both limits above and still builds millions
 * of them: 16,000 characters of 1x255 is four million rows. 262,144 is sixteen
 * times what the largest bundled set has (1,024 characters of 16 rows).
 */
export const MAX_SHARE_ROWS = 262_144;

/** Checked when a link is minted and again when one is opened, so every link that can be made opens. */
function assertShareableSize(characterCount: number, width: number, height: number): void {
  const count = (value: number) => value.toLocaleString("en-US");
  if (characterCount > MAX_SHARE_CHARACTERS) {
    throw new Error(`It holds ${count(characterCount)} characters; a shared set can hold ${count(MAX_SHARE_CHARACTERS)} at most`);
  }
  const rows = characterCount * height;
  if (rows > MAX_SHARE_ROWS) {
    throw new Error(`Its characters add up to ${count(rows)} rows; a shared set can hold ${count(MAX_SHARE_ROWS)} at most`);
  }
  const pixels = rows * width;
  if (pixels > MAX_SHARE_PIXELS) {
    throw new Error(`Its characters add up to ${count(pixels)} pixels; a shared set can hold ${count(MAX_SHARE_PIXELS)} at most`);
  }
}

/**
 * Encode a character set for sharing using v2 compressed format.
 *
 * Binary format before compression:
 * [width:1][height:1][flags:1][name:UTF8\0][desc:UTF8\0][character data]
 *
 * flags byte: bit0=padding(left=1), bit1=bitDir(lsb=1), bit2=byteOrder(little=1)
 *
 * bit2 was added after the format shipped. Links minted before that have it
 * unset, which decodes to "big" - already the documented default - so every
 * previously shared link still decodes byte for byte and no version bump was
 * needed. Bits 3-7 remain free.
 */
export function encodeCharacterSet(
  name: string,
  description: string,
  characters: Character[],
  config: CharacterSetConfig,
): string {
  assertShareableDimensions(config.width, config.height);
  assertShareableSize(characters.length, config.width, config.height);
  const binaryData = serializeCharacterRom(characters, config);

  // Encode name and description as UTF-8
  const encoder = new TextEncoder();
  const nameBytes = encoder.encode(name);
  const descBytes = encoder.encode(description);

  // Build flags byte
  const flags =
    (config.padding === "left" ? 1 : 0) |
    (config.bitDirection === "lsb" ? 2 : 0) |
    (config.byteOrder === "little" ? 4 : 0);

  // Calculate total size: 3 header bytes + name + null + desc + null + data
  const headerSize = 3 + nameBytes.length + 1 + descBytes.length + 1;
  const payload = new Uint8Array(headerSize + binaryData.length);

  // Write header
  let offset = 0;
  payload[offset++] = config.width;
  payload[offset++] = config.height;
  payload[offset++] = flags;

  // Write name + null terminator
  payload.set(nameBytes, offset);
  offset += nameBytes.length;
  payload[offset++] = 0;

  // Write description + null terminator
  payload.set(descBytes, offset);
  offset += descBytes.length;
  payload[offset++] = 0;

  // Write character data
  payload.set(binaryData, offset);

  // Compress and encode
  const compressed = compressData(payload);
  return SHARE_VERSION_PREFIX + base64urlEncode(compressed);
}

/**
 * Decode a shared character set from v2 compressed format.
 */
export function decodeCharacterSet(encoded: string): {
  name: string;
  description: string;
  characters: Character[];
  config: CharacterSetConfig;
} {
  try {
    // Validate version prefix
    if (!encoded.startsWith(SHARE_VERSION_PREFIX)) {
      throw new Error("Invalid share format: missing version prefix");
    }

    // Decode and decompress
    const base64Data = encoded.slice(SHARE_VERSION_PREFIX.length);
    const compressed = base64urlDecode(base64Data);
    const data = decompressData(compressed);

    // Parse header
    if (data.length < 3) {
      throw new Error("Invalid share format: payload too short to carry a header");
    }
    const width = data[0];
    const height = data[1];
    const flags = data[2];
    assertShareableDimensions(width, height);

    const padding = flags & 1 ? "left" : "right";
    const bitDirection = flags & 2 ? "lsb" : "msb";
    const byteOrder = flags & 4 ? "little" : "big";

    // Parse null-terminated strings
    const decoder = new TextDecoder();
    let offset = 3;

    // Find name (null-terminated)
    const nameEnd = data.indexOf(0, offset);
    if (nameEnd === -1) {
      throw new Error("Invalid share format: name not terminated");
    }
    const name = decoder.decode(data.slice(offset, nameEnd));
    offset = nameEnd + 1;

    // Find description (null-terminated)
    const descEnd = data.indexOf(0, offset);
    if (descEnd === -1) {
      throw new Error("Invalid share format: description not terminated");
    }
    const description = decoder.decode(data.slice(offset, descEnd));
    offset = descEnd + 1;

    // Remaining bytes are character data
    const binaryData = data.slice(offset);

    const config: CharacterSetConfig = {
      width,
      height,
      padding: padding as CharacterSetConfig["padding"],
      bitDirection: bitDirection as CharacterSetConfig["bitDirection"],
      // Encoding honoured config.byteOrder but decoding used to rebuild the
      // config without it, so parseCharacterRom fell back to "big". Sharing a
      // set wider than 8 pixels with little-endian rows produced byte-swapped
      // glyphs at the other end.
      byteOrder: byteOrder as CharacterSetConfig["byteOrder"],
    };

    // Before a single character is built from them.
    assertShareableSize(Math.floor(binaryData.length / bytesPerCharacter(config)), width, height);
    const characters = parseCharacterRom(binaryData, config);

    return {
      name,
      description,
      characters,
      config,
    };
  } catch (error) {
    throw new Error(`Failed to decode shared character set: ${error}`);
  }
}

/**
 * Create a share URL from encoded data
 */
export function createShareUrl(encoded: string): string {
  // Use hash to avoid server-side processing
  const baseUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/tools/character-rom-editor/shared`
      : "/tools/character-rom-editor/shared";

  return `${baseUrl}#${encoded}`;
}

/**
 * The link Share makes for a character set, or why it cannot: one too long
 * for the address bar, or characters too large to share.
 */
export function shareLink(name: string, description: string, characters: Character[], config: CharacterSetConfig): { url: string | null; error: string | null } {
  try {
    const url = createShareUrl(encodeCharacterSet(name, description, characters, config));
    if (getUrlLengthStatus(url) === "error") {
      return { url: null, error: "Generated URL exceeds the maximum length. Please export the file instead." };
    }
    return { url, error: null };
  } catch (e) {
    return { url: null, error: e instanceof Error ? e.message : "Failed to generate share URL" };
  }
}
