/**
 * Character ROM Editor - Type Definitions
 *
 * Defines the core data structures for character ROM editing:
 * - Character sets with variable dimensions
 * - Binary format configuration (padding, bit direction)
 * - Metadata for library storage
 */

import type { EntityNote } from "@/core/lib/types/metadata";

// Re-export shared types for backwards compatibility
export type { EntityNote };

// Re-export grid types from core
export type { AnchorPoint } from "@/core/lib/grid/types";

// CharacterSetNote is now an alias for EntityNote (defined above)

import type { UserMetadata as BaseUserMetadata } from "@/core/lib/types/metadata";

// ---------------------------------------------------------------------------
// Character ROM domain model
//
// These moved to `@/core/lib/rom/types` so the binary editor can read them
// without importing from another tool. Re-exported here because 60+ modules
// import them from this path; the re-export keeps those working and lets the
// call sites migrate on their own schedule rather than in one unreviewable
// commit.
// ---------------------------------------------------------------------------
import type {
  Character,
  CharacterSetConfig,
  PaddingDirection,
  BitDirection,
  ByteOrder,
} from "@/core/lib/rom/types";
import { newId } from "@/core/lib/id";

export type {
  PaddingDirection,
  BitDirection,
  ByteOrder,
  CharacterSetConfig,
  Character,
  CharacterSetMetadata,
  CharacterSet,
  CharacterSetNote,
  CharacterSetOrigin,
  SerializedCharacterSet,
} from "@/core/lib/rom/types";
export {
  bytesPerLine,
  bytesPerCharacter,
  getCharacterCount,
  createEmptyCharacter,
  cloneCharacter,
  createDefaultConfig,
} from "@/core/lib/rom/types";

/**
 * User-owned metadata (modifiable even for built-in sets)
 * @see UserMetadata in @/lib/types/metadata for the shared interface
 */
export type UserMetadata = BaseUserMetadata;

/**
 * Editor snapshot for undo/redo history
 */
export interface EditorSnapshot {
  characters: Character[];
  selectedIndex: number;
  timestamp: number;
}

/**
 * Undo/redo history state
 */
export interface HistoryState {
  past: EditorSnapshot[];
  present: EditorSnapshot;
  future: EditorSnapshot[];
}

/**
 * Batch selection state for multi-character editing
 */
export interface BatchSelection {
  /** Set of selected character indices */
  indices: Set<number>;
  /** Anchor index for shift-click selection */
  anchorIndex: number | null;
}

/**
 * Temporary storage item for clipboard functionality
 */
export interface TempStorageItem {
  id: string;
  character: Character;
  sourceSetId: string;
  sourceIndex: number;
}

/**
 * Library filter state
 */
export interface LibraryFilter {
  searchQuery: string;
  widthFilter: number | null;
  heightFilter: number | null;
  /** Multi-select filter for character counts (OR logic) */
  characterCountFilters: number[];
  /** Multi-select filter for manufacturers (OR logic) */
  manufacturerFilters: string[];
  /** Multi-select filter for systems (OR logic) */
  systemFilters: string[];
  /** Multi-select filter for chips (OR logic) */
  chipFilters: string[];
  /** Multi-select filter for locales (OR logic) */
  localeFilters: string[];
  /** Multi-select filter for tags (OR logic) */
  tagFilters: string[];
}

/**
 * Import state during binary file import
 */
export interface ImportState {
  file: File | null;
  rawData: ArrayBuffer | null;
  config: CharacterSetConfig;
  name: string;
  description: string;
}

/**
 * Export options for binary output
 */
export interface ExportOptions {
  padding: PaddingDirection;
  bitDirection: BitDirection;
  byteOrder?: ByteOrder;
  filename: string;
}

/**
 * Generate a unique ID
 */
export function generateId(): string {
  return newId();
}
