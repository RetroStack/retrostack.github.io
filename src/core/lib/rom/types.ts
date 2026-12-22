/**
 * Character ROM Domain Types
 *
 * The data model for a character ROM: its byte layout, its geometry, a single
 * character's pixels, and the metadata and serialized shape a stored set takes.
 *
 * These live in core because both tools work with them. The character editor
 * owns them end to end; the binary editor reads them when it detects a
 * character-ROM region in a dump and when it converts a binary document to or
 * from a character set. That second consumer is why they cannot stay inside
 * `tools/character-editor/` - `src/core/` and one tool would both be importing
 * from another tool.
 *
 * `tools/character-editor/lib/types.ts` re-exports everything here, so existing
 * imports keep working; what stays in that file is genuinely editor-specific -
 * undo history, batch selection, library filters, import and export state.
 *
 * @module core/lib/rom/types
 */

import type { EntityNote, UserMetadata as BaseUserMetadata } from "@/core/lib/types/metadata";

// Padding direction for byte alignment
export type PaddingDirection = "left" | "right";

// Bit order within bytes
// - "msb": Most Significant Bit first (leftmost pixel = bit 7) - most common
// - "lsb": Least Significant Bit first (leftmost pixel = bit 0) - Teletext, etc.
export type BitDirection = "msb" | "lsb";

// Byte order for multi-byte rows (characters wider than 8 pixels)
// - "big": Big-endian - Byte 0 = pixels 0-7, Byte 1 = pixels 8-15 (default, most common)
// - "little": Little-endian - Byte 0 = pixels 8-15, Byte 1 = pixels 0-7
export type ByteOrder = "big" | "little";

/**
 * Character set configuration
 * Defines the format of the binary data
 */
export interface CharacterSetConfig {
  /** Pixels per character width (1-16) */
  width: number;
  /** Pixels per character height (1-16) */
  height: number;
  /** Padding direction for byte alignment */
  padding: PaddingDirection;
  /** Bit interpretation direction */
  bitDirection: BitDirection;
  /** Byte order for multi-byte rows (width > 8). Defaults to "big" if not specified. */
  byteOrder?: ByteOrder;
}

/**
 * Single character data
 * Stored as a 2D boolean array [row][column]
 */
export interface Character {
  /** Pixel data - true = foreground, false = background */
  pixels: boolean[][];
}

/**
 * Note attached to a character set
 * @see EntityNote in @/lib/types/metadata for the shared interface
 */
export type CharacterSetNote = EntityNote;

/**
 * Origin of a character set - how it was created
 * - "created": Made from scratch (new empty set or preset)
 * - "binary": Imported from binary file (.bin, .rom)
 * - "text": Imported from text format (assembly, C arrays, hex)
 * - "font": Imported from font file (TTF, OTF, WOFF)
 * - "image": Imported from image file (PNG, JPG, etc.)
 * - "shared": Imported from shared URL
 * - "copied": Copied/duplicated from another character set
 */
export type CharacterSetOrigin = "created" | "binary" | "text" | "font" | "image" | "shared" | "copied";

/**
 * Character set metadata for library storage
 *
 * Implements the same fields as BaseEntityMetadata from @/lib/types/metadata,
 * but with stricter typing (required fields instead of optional) for character
 * editor specific needs. See BaseEntityMetadata for documentation of shared fields.
 *
 * Note: isPinned and notes are "user-owned" fields that can be modified
 * even on built-in character sets and are preserved during updates.
 * All other fields are "character set owned" and are read-only for built-in sets.
 */
export interface CharacterSetMetadata {
  /** Unique identifier (UUID) */
  id: string;
  /** Display name */
  name: string;
  /** Optional description */
  description: string;
  /** Source attribution ("yourself" for user uploads) */
  source: string;
  /** Hardware manufacturer (e.g., "Commodore", "Apple") */
  manufacturer: string;
  /** Specific system (e.g., "C64", "Apple II") */
  system: string;
  /** Character ROM IC chip used (e.g., "901225-01", "2513") */
  chip: string;
  /** Locale/region where this character set is typically used (e.g., "English", "German") */
  locale: string;
  /** Creation timestamp */
  createdAt: number;
  /** Last update timestamp */
  updatedAt: number;
  /** Whether this is a built-in character set */
  isBuiltIn: boolean;
  /** Version of the built-in character set (used for auto-updates, only for isBuiltIn: true) */
  builtInVersion?: number;
  /** User-defined tags for organization */
  tags?: string[];
  /**
   * Origin: how this character set was created
   * - "created": Made from scratch (new empty set or preset)
   * - "imported": Imported from file or external source
   * - "copied": Copied/duplicated from another character set
   */
  origin?: CharacterSetOrigin;
  /** ID of the source character set if this was copied (for lineage tracking) */
  copiedFromId?: string;
  /** Name of the source character set at time of copy (snapshot, since original may change) */
  copiedFromName?: string;

  // ============================================================================
  // User-owned fields (preserved during built-in updates, modifiable on any set)
  // ============================================================================

  /** Whether this character set is pinned to appear first in search results */
  isPinned?: boolean;
  /**
   * Locked in Files: the file is not renamed, changed or deleted until it is
   * unlocked there. Read from the file's own state and never written back.
   */
  isLocked?: boolean;
  /** User notes attached to this character set */
  notes?: CharacterSetNote[];
}

/**
 * Complete character set with metadata and data
 */
export interface CharacterSet {
  metadata: CharacterSetMetadata;
  config: CharacterSetConfig;
  characters: Character[];
}

/**
 * Serialized format for IndexedDB storage
 * Uses Base64-encoded binary for efficient storage
 */
export interface SerializedCharacterSet {
  metadata: CharacterSetMetadata;
  config: CharacterSetConfig;
  /** Base64-encoded binary data */
  binaryData: string;
}

/**
 * Calculate bytes needed per line based on character width
 */
export function bytesPerLine(width: number): number {
  return Math.ceil(width / 8);
}

/**
 * Calculate total bytes per character
 */
export function bytesPerCharacter(config: CharacterSetConfig): number {
  return bytesPerLine(config.width) * config.height;
}

/**
 * Calculate character count from a serialized character set
 */
export function getCharacterCount(serialized: SerializedCharacterSet): number {
  // Calculate the binary data size from base64 (accounting for padding)
  const base64 = serialized.binaryData;
  let padding = 0;
  if (base64.endsWith("==")) padding = 2;
  else if (base64.endsWith("=")) padding = 1;
  const binaryLength = (base64.length * 3) / 4 - padding;

  const bpc = bytesPerCharacter(serialized.config);
  return bpc > 0 ? Math.floor(binaryLength / bpc) : 0;
}

/**
 * Create an empty character with given dimensions
 */
export function createEmptyCharacter(width: number, height: number): Character {
  const pixels: boolean[][] = [];
  for (let row = 0; row < height; row++) {
    pixels.push(new Array(width).fill(false));
  }
  return { pixels };
}

/**
 * Clone a character (deep copy)
 */
export function cloneCharacter(char: Character): Character {
  return {
    pixels: char.pixels.map((row) => [...row]),
  };
}

/**
 * How a new set's rows are stored, and those of a set made from a font: from
 * the top bit down, padded on the right. PSF and BDF fonts keep their glyphs
 * this way themselves.
 */
export const DEFAULT_BYTE_LAYOUT = { padding: "right", bitDirection: "msb" } as const satisfies Pick<CharacterSetConfig, "padding" | "bitDirection">;

/**
 * Create default character set config
 */
export function createDefaultConfig(): CharacterSetConfig {
  return {
    width: 8,
    height: 8,
    ...DEFAULT_BYTE_LAYOUT,
    byteOrder: "big",
  };
}
