/**
 * Binary ROM Editor - Type Definitions
 *
 * Core types for the binary ROM editor tool including document structure,
 * selection, display settings, regions, bookmarks, and search functionality.
 */

import type { BaseEntityMetadata } from "@/core/lib/types/metadata";
import type { RomLoadAddresses } from "@/core/lib/rom/handoff";
import { newId } from "@/core/lib/id";

// =============================================================================
// Core Document Types
// =============================================================================

/**
 * Complete binary document with data and metadata
 */
export interface BinaryDocument {
  id: string;
  name: string;
  data: Uint8Array;
  metadata: BinaryDocumentMetadata;
  regions: Region[];
  bookmarks: Bookmark[];
}

/**
 * Metadata for a binary document (stored separately from binary data)
 *
 * Extends BaseEntityMetadata with binary-specific fields like fileName, fileSize, origin, etc.
 * See BaseEntityMetadata in @/lib/types/metadata for documentation of inherited fields.
 * A document that came from an Intel HEX or S-record file also keeps where that
 * file said its bytes go (RomLoadAddresses), which is where an export starts.
 */
export interface BinaryDocumentMetadata extends BaseEntityMetadata, RomLoadAddresses {
  /** Original file name */
  fileName: string;
  /** File size in bytes */
  fileSize: number;
  /** Document checksums */
  checksums?: DocumentChecksums;
  /** Origin of the document */
  origin: DocumentOrigin;
  /** For documents imported from Character Editor */
  characterEditorId?: string;
  /** For documents linked to a character set (dual-mode editing) */
  linkedCharacterSetId?: string;
}

/**
 * How the document was created/imported
 */
export type DocumentOrigin = "uploaded" | "created" | "character-editor" | "shared";

/**
 * Checksum values for document verification
 */
export interface DocumentChecksums {
  crc32?: string;
  md5?: string;
  sha1?: string;
  sha256?: string;
}

/**
 * Serialized document for storage (binary data as Base64)
 */
export interface SerializedBinaryDocument {
  metadata: BinaryDocumentMetadata;
  binaryData: string; // Base64-encoded
  regions: Region[];
  bookmarks: Bookmark[];
}

// =============================================================================
// Selection Types
// =============================================================================

/**
 * Byte selection range
 */
export interface ByteSelection {
  /** Starting offset (inclusive) */
  start: number;
  /** Ending offset (inclusive) */
  end: number;
  /** Anchor point for shift-selection */
  anchor: number;
}

// =============================================================================
// Display Settings
// =============================================================================

/**
 * Display mode for byte values
 */
export type DisplayMode = "hex" | "binary" | "decimal" | "octal";

/**
 * Number of bytes to group together
 */
export type ByteGrouping = 1 | 2 | 4 | 8;

/**
 * Bytes per row options
 */
export type BytesPerRow = 8 | 16 | 32;

/** The row widths and the group sizes the grid has, for whatever offers the choice. */
export const BYTES_PER_ROW_OPTIONS = [8, 16, 32] as const satisfies readonly BytesPerRow[];
export const BYTE_GROUPING_OPTIONS = [1, 2, 4, 8] as const satisfies readonly ByteGrouping[];

/**
 * Endianness for multi-byte value interpretation
 */
export type EndianMode = "big" | "little";

/**
 * Complete display settings for the editor
 */
export interface DisplaySettings {
  /** How to display byte values */
  mode: DisplayMode;
  /** Number of bytes per row */
  bytesPerRow: BytesPerRow;
  /** How many bytes to group together visually */
  grouping: ByteGrouping;
  /** Show ASCII sidebar */
  showAscii: boolean;
  /** Show offset column */
  showOffsets: boolean;
  /** Offset display format */
  offsetBase: "hex" | "decimal";
  /** Use uppercase hex letters */
  uppercase: boolean;
  /** Endianness for data inspector */
  endianMode: EndianMode;
}

/**
 * Default display settings
 */
export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  mode: "hex",
  bytesPerRow: 16,
  grouping: 1,
  showAscii: true,
  showOffsets: true,
  offsetBase: "hex",
  uppercase: true,
  endianMode: "little",
};

// =============================================================================
// Region Types
// =============================================================================

/**
 * Type of region within a binary file
 */
export type RegionType =
  | "header"
  | "character-rom"
  | "program"
  | "data"
  | "checksum"
  | "padding"
  | "unknown"
  | "custom";

/**
 * Defined region within a binary document
 */
export interface Region {
  id: string;
  name: string;
  /** Starting offset (inclusive) */
  start: number;
  /** Ending offset (inclusive) */
  end: number;
  /** Display color for highlighting */
  color: string;
  type: RegionType;
  description?: string;
  /** For character-rom regions, the detected config */
  characterConfig?: CharacterRomConfig;
}

/**
 * Configuration for detected character ROM regions
 */
export interface CharacterRomConfig {
  width: number;
  height: number;
  characterCount: number;
  bitDirection: "msb" | "lsb";
  padding?: "left" | "right";
}

// =============================================================================
// Bookmark Types
// =============================================================================

/**
 * Bookmark for quick navigation
 */
export interface Bookmark {
  id: string;
  /** Byte offset */
  offset: number;
  name: string;
  color?: string;
  createdAt: number;
  /** Optional note */
  note?: string;
}

/**
 * Available bookmark colors
 */
export const BOOKMARK_COLORS = [
  { name: "Pink", value: "#ff2a6d" },
  { name: "Cyan", value: "#00f5ff" },
  { name: "Violet", value: "#9d4edd" },
  { name: "Amber", value: "#ffb800" },
  { name: "Green", value: "#00ff88" },
  { name: "Blue", value: "#0088ff" },
] as const;

/**
 * Sort options for bookmarks
 */
export type BookmarkSortBy = "offset" | "name" | "created";

// =============================================================================
// Search Types
// =============================================================================

/**
 * Type of search query
 */
export type SearchQueryType = "hex" | "text" | "wildcard";

/**
 * Search query configuration
 */
export interface SearchQuery {
  type: SearchQueryType;
  /** The pattern to search for */
  pattern: string;
  /** Case sensitive (for text search) */
  caseSensitive: boolean;
  /** Whole word match (for text search) */
  wholeWord: boolean;
  /** Search direction */
  direction: "forward" | "backward";
  /** Whether to wrap around */
  wrap: boolean;
}

/**
 * Default search query
 */
export const DEFAULT_SEARCH_QUERY: SearchQuery = {
  type: "hex",
  pattern: "",
  caseSensitive: false,
  wholeWord: false,
  direction: "forward",
  wrap: true,
};

/**
 * A single search match
 */
export interface SearchMatch {
  /** Starting offset of match */
  offset: number;
  /** Length of match in bytes */
  length: number;
}

/**
 * Search results with metadata
 */
export interface SearchResults {
  query: SearchQuery;
  matches: SearchMatch[];
  /** Currently highlighted match index */
  currentIndex: number;
  /** Time taken to search (ms) */
  searchTime: number;
  /** Whether the search stopped at its limit with more matches to find. */
  truncated: boolean;
}

// =============================================================================
// Edit Operation Types
// =============================================================================

/**
 * Type of edit operation
 */
export type EditOperationType = "overwrite" | "insert" | "delete";

/**
 * A single edit operation for undo/redo
 */
export interface EditOperation {
  type: EditOperationType;
  /** Offset where edit occurred */
  offset: number;
  /** Data before the edit */
  oldData: Uint8Array;
  /** Data after the edit */
  newData: Uint8Array;
  /** Human-readable label */
  label?: string;
  /** Timestamp of the edit */
  timestamp: number;
}

// =============================================================================
// Data Inspector Types
// =============================================================================

/**
 * Interpreted values from selected bytes
 */
export interface DataInspectorValues {
  // Signed integers
  int8: number | null;
  int16LE: number | null;
  int16BE: number | null;
  int32LE: number | null;
  int32BE: number | null;
  int64LE: bigint | null;
  int64BE: bigint | null;

  // Unsigned integers
  uint8: number | null;
  uint16LE: number | null;
  uint16BE: number | null;
  uint32LE: number | null;
  uint32BE: number | null;
  uint64LE: bigint | null;
  uint64BE: bigint | null;

  // Floating point
  float32LE: number | null;
  float32BE: number | null;
  float64LE: number | null;
  float64BE: number | null;

  // Text
  ascii: string;
  utf8: string;

  // Binary
  binary: string;
}

// =============================================================================
// ROM Template Types
// =============================================================================

/**
 * A template defining the structure of a ROM file
 */
export interface RomTemplate {
  id: string;
  name: string;
  description: string;
  /** File extension patterns this template applies to */
  extensions: string[];
  /** Magic bytes to identify this format */
  magic?: MagicBytes;
  /** Region definitions */
  regions: RegionDefinition[];
}

/**
 * Magic bytes for file identification
 */
export interface MagicBytes {
  offset: number;
  bytes: number[];
}

/**
 * Definition of a region within a template
 */
export interface RegionDefinition {
  name: string;
  type: RegionType;
  color: string;
  /** Offset (can be a number or expression) */
  offset: number | string;
  /** Size (can be a number or expression) */
  size: number | string;
  description?: string;
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Create an empty binary document
 */
export function createEmptyDocument(name: string = "Untitled"): BinaryDocument {
  const now = Date.now();
  const id = newId();

  return {
    id,
    name,
    data: new Uint8Array(0),
    metadata: {
      id,
      name,
      fileName: "",
      fileSize: 0,
      createdAt: now,
      updatedAt: now,
      origin: "created",
    },
    regions: [],
    bookmarks: [],
  };
}

/**
 * Create a document from a file
 */
export function createDocumentFromFile(file: File, data: Uint8Array, addresses?: RomLoadAddresses): BinaryDocument {
  const now = Date.now();
  const id = newId();

  return {
    id,
    name: file.name.replace(/\.[^/.]+$/, ""), // Remove extension
    data,
    metadata: {
      id,
      name: file.name.replace(/\.[^/.]+$/, ""),
      fileName: file.name,
      fileSize: data.length,
      createdAt: now,
      updatedAt: now,
      origin: "uploaded",
      ...addresses,
    },
    regions: [],
    bookmarks: [],
  };
}

/**
 * Create a new bookmark
 */
export function createBookmark(offset: number, name: string, color?: string): Bookmark {
  return {
    id: newId(),
    offset,
    name,
    color,
    createdAt: Date.now(),
  };
}

/**
 * Create a new region
 */
export function createRegion(
  name: string,
  start: number,
  end: number,
  type: RegionType = "custom",
  color: string = "#ff2a6d",
): Region {
  return {
    id: newId(),
    name,
    start,
    end,
    type,
    color,
  };
}

/**
 * Get the length of a selection
 */
export function getSelectionLength(selection: ByteSelection | null): number {
  if (!selection) return 0;
  return selection.end - selection.start + 1;
}

/**
 * Normalize a selection so start <= end
 */
export function normalizeSelection(selection: ByteSelection): ByteSelection {
  const start = Math.min(selection.start, selection.end);
  const end = Math.max(selection.start, selection.end);
  return { start, end, anchor: selection.anchor };
}
