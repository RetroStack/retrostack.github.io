/**
 * Character ROM Editor - Sharing Utilities
 *
 * Functions for encoding/decoding character sets into shareable URLs.
 * Uses v2 compressed format with DEFLATE compression and base64url encoding.
 */

import { couldNot } from "@/core/lib/storage/storageErrors";
import { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { serializeCharacterRom, parseCharacterRom } from "@/core/lib/rom/codec";
import { bytesPerCharacter } from "@/core/lib/rom/types";
import { decodeFramedShare, encodeFramedShare, shareUrlFor, ShareDecodeError, asShareDecodeError, URL_LENGTH_MESSAGES, type UrlLengthStatus } from "@/core/lib/storage/sharingUtils";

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
/**
 * A set outside what a share can hold, by which limit. Thrown where a link is
 * made, to say why it cannot be, and where one is opened.
 */
class ShareLimitError extends Error {
  constructor(
    readonly kind: "too-large" | "dimensions",
    message: string,
  ) {
    super(message);
  }
}

const MIN_SHARE_DIMENSION = 1;
const MAX_SHARE_DIMENSION = 255;

function assertShareableDimensions(width: number, height: number): void {
  const inRange = (value: number) =>
    Number.isInteger(value) && value >= MIN_SHARE_DIMENSION && value <= MAX_SHARE_DIMENSION;
  if (!inRange(width) || !inRange(height)) {
    throw new ShareLimitError(
      "dimensions",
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
    throw new ShareLimitError("too-large", `It holds ${count(characterCount)} characters; a shared set can hold ${count(MAX_SHARE_CHARACTERS)} at most`);
  }
  const rows = characterCount * height;
  if (rows > MAX_SHARE_ROWS) {
    throw new ShareLimitError("too-large", `Its characters add up to ${count(rows)} rows; a shared set can hold ${count(MAX_SHARE_ROWS)} at most`);
  }
  const pixels = rows * width;
  if (pixels > MAX_SHARE_PIXELS) {
    throw new ShareLimitError("too-large", `Its characters add up to ${count(pixels)} pixels; a shared set can hold ${count(MAX_SHARE_PIXELS)} at most`);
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

  // Build flags byte
  const flags =
    (config.padding === "left" ? 1 : 0) |
    (config.bitDirection === "lsb" ? 2 : 0) |
    (config.byteOrder === "little" ? 4 : 0);

  return encodeFramedShare(SHARE_VERSION_PREFIX, [config.width, config.height, flags], name, description, binaryData);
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
    // The size is refused before the name is read, and before anything is built from the rest.
    const { header, name, description, payload: binaryData } = decodeFramedShare(SHARE_VERSION_PREFIX, encoded, 3, ([headerWidth, headerHeight]) =>
      assertShareableDimensions(headerWidth!, headerHeight!),
    );
    const width = header[0]!;
    const height = header[1]!;
    const flags = header[2]!;

    const padding = flags & 1 ? "left" : "right";
    const bitDirection = flags & 2 ? "lsb" : "msb";
    const byteOrder = flags & 4 ? "little" : "big";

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
    // A set that was read and is more than a share may hold: said with the limit it is over.
    if (error instanceof ShareLimitError) {
      throw new ShareDecodeError(error.kind, `This shared character set cannot be opened. ${error.message}.`, { cause: error });
    }
    // Anything else is a link that did not arrive whole. What was caught is the cause; it used to be the message,
    // with its class: "Failed to decode shared character set: Error: Invalid share format: …".
    throw asShareDecodeError(error);
  }
}

/** Where a shared character set opens */
const SHARED_PAGE_PATH = "/tools/character-rom-editor/shared";

/**
 * Create a share URL from encoded data
 */
export function createShareUrl(encoded: string): string {
  return shareUrlFor(SHARED_PAGE_PATH, encoded).url;
}

/**
 * The link Share makes for a character set, or why it cannot: one too long
 * for the address bar, or characters too large to share.
 */
export function shareLink(name: string, description: string, characters: Character[], config: CharacterSetConfig): ShareLinkResult {
  try {
    const { url, status } = shareUrlFor(SHARED_PAGE_PATH, encodeCharacterSet(name, description, characters, config));
    if (status === "error") return { url: null, error: URL_LENGTH_MESSAGES.error, reason: "too-long", status };
    return { url, error: null, reason: null, status };
  } catch (e) {
    if (e instanceof ShareLimitError) return { url: null, error: e.message, reason: e.kind, status: null };
    return { url: null, error: couldNot("make the share link", e), reason: "failed", status: null };
  }
}

/** Why a set has no share link: the link came out too long, its characters are too large, it holds too much, or the encoding failed. */
export type ShareFailureReason = "too-long" | "dimensions" | "too-large" | "failed";

export interface ShareLinkResult {
  url: string | null;
  error: string | null;
  /** Which of the reasons, for the hint that goes with it; null for a link that was made. */
  reason: ShareFailureReason | null;
  /** How long the link is, where one came out. */
  status: UrlLengthStatus | null;
}

/**
 * What to do about each reason. One hint served them all ("reduce the number
 * of characters"), also where no number of characters changes anything.
 */
export const SHARE_FAILURE_HINTS: Readonly<Record<ShareFailureReason, string>> = {
  "too-long": "Export the set to a file, or share fewer characters.",
  "too-large": "Share fewer characters, or export the set to a file.",
  dimensions: "Export the set to a file instead.",
  failed: "Export the set to a file instead.",
};
