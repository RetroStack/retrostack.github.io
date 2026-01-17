/**
 * Base Entity Metadata Interface
 *
 * Shared metadata fields used across multiple tools (Character ROM Editor, Binary ROM Editor, etc.).
 * Tool-specific metadata interfaces should extend this base interface.
 *
 * @module lib/types/metadata
 */

/**
 * Note attached to an entity
 */
export interface EntityNote {
  /** Unique identifier */
  id: string;
  /** Note content (text) */
  text: string;
  /** When the note was created */
  createdAt: number;
  /** When the note was last updated */
  updatedAt: number;
}

/**
 * User-owned metadata (modifiable even for built-in entities)
 * These fields represent user preferences, not entity data.
 * They are preserved when built-in entities are updated.
 */
export interface UserMetadata {
  /** Whether this entity is pinned to appear first */
  isPinned?: boolean;
  /** User notes attached to this entity */
  notes?: EntityNote[];
}

/**
 * Base metadata interface for library entities
 *
 * Contains common fields shared between Character Sets, Binary Documents, and other entities.
 * Tool-specific metadata should extend this interface with additional fields.
 *
 * @example
 * ```typescript
 * // Character editor extends with character-specific fields
 * interface CharacterSetMetadata extends BaseEntityMetadata {
 *   origin?: CharacterSetOrigin;
 *   copiedFromId?: string;
 *   // etc.
 * }
 *
 * // Binary editor extends with binary-specific fields
 * interface BinaryDocumentMetadata extends BaseEntityMetadata {
 *   fileName: string;
 *   fileSize: number;
 *   origin: DocumentOrigin;
 *   // etc.
 * }
 * ```
 */
export interface BaseEntityMetadata extends UserMetadata {
  /** Unique identifier (UUID) */
  id: string;
  /** Display name */
  name: string;
  /** Optional description */
  description?: string;
  /** Source attribution ("yourself" for user uploads) */
  source?: string;
  /** Hardware manufacturer (e.g., "Commodore", "Apple", "Intel") */
  manufacturer?: string;
  /** Specific system/platform (e.g., "C64", "Apple II", "8080") */
  system?: string;
  /** ROM IC chip used (e.g., "901225-01", "2513", "Intel 27256") */
  chip?: string;
  /** Locale/region (e.g., "English", "German", "US") */
  locale?: string;
  /** Creation timestamp */
  createdAt: number;
  /** Last update timestamp */
  updatedAt: number;
  /** Whether this is a built-in/read-only entity */
  isBuiltIn?: boolean;
  /** User-defined tags for organization */
  tags?: string[];
}

/**
 * Type guard to check if an object has the base metadata fields
 */
export function hasBaseMetadataFields(obj: unknown): obj is BaseEntityMetadata {
  if (typeof obj !== "object" || obj === null) return false;
  const metadata = obj as Record<string, unknown>;
  return (
    typeof metadata.id === "string" &&
    typeof metadata.name === "string" &&
    typeof metadata.createdAt === "number" &&
    typeof metadata.updatedAt === "number"
  );
}

/**
 * Create default values for optional base metadata fields
 */
export function createBaseMetadataDefaults(): Pick<
  BaseEntityMetadata,
  "description" | "source" | "manufacturer" | "system" | "chip" | "locale" | "tags" | "isPinned" | "isBuiltIn"
> {
  return {
    description: undefined,
    source: undefined,
    manufacturer: undefined,
    system: undefined,
    chip: undefined,
    locale: undefined,
    tags: undefined,
    isPinned: undefined,
    isBuiltIn: undefined,
  };
}
