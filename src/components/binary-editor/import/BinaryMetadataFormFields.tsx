/**
 * Binary Metadata Form Fields Component
 *
 * Shared form fields for binary document metadata.
 * Used by MetadataEditModal and import workflows.
 *
 * Includes:
 * - Name and description
 * - Manufacturer and system selection
 * - ROM chip selection (general purpose chips)
 * - Locale field
 * - Source attribution
 * - Tags (using TagInput component)
 *
 * @module components/binary-editor/import/BinaryMetadataFormFields
 */
"use client";

import { ManufacturerSystemSelect } from "@/components/character-editor/selectors/ManufacturerSystemSelect";
import { GeneralRomChipSelect } from "@/components/binary-editor/selectors/GeneralRomChipSelect";
import { TagInput } from "@/components/ui/TagInput";

export interface BinaryMetadataFormFieldsProps {
  /** Name field value */
  name: string;
  /** Callback when name changes */
  onNameChange: (name: string) => void;
  /** Description field value */
  description: string;
  /** Callback when description changes */
  onDescriptionChange: (description: string) => void;
  /** Manufacturer field value */
  manufacturer: string;
  /** Callback when manufacturer changes */
  onManufacturerChange: (manufacturer: string) => void;
  /** System field value */
  system: string;
  /** Callback when system changes */
  onSystemChange: (system: string) => void;
  /** Chip field value */
  chip: string;
  /** Callback when chip changes */
  onChipChange: (chip: string) => void;
  /** Locale field value */
  locale: string;
  /** Callback when locale changes */
  onLocaleChange: (locale: string) => void;
  /** Source field value */
  source: string;
  /** Callback when source changes */
  onSourceChange: (source: string) => void;
  /** Tags field value */
  tags?: string[];
  /** Callback when tags change */
  onTagsChange?: (tags: string[]) => void;
  /** File size for matching ROM chips */
  fileSize?: number;
  /** Whether to auto-focus the name field */
  autoFocusName?: boolean;
  /** Use compact spacing (space-y-4 instead of space-y-6) */
  compact?: boolean;
  /** Prefix for input IDs (for accessibility) */
  idPrefix?: string;
}

/**
 * Shared form fields for binary document metadata.
 * Used by MetadataEditModal and import workflows.
 */
export function BinaryMetadataFormFields({
  name,
  onNameChange,
  description,
  onDescriptionChange,
  manufacturer,
  onManufacturerChange,
  system,
  onSystemChange,
  chip,
  onChipChange,
  locale,
  onLocaleChange,
  source,
  onSourceChange,
  tags = [],
  onTagsChange,
  fileSize,
  autoFocusName = false,
  compact = false,
  idPrefix = "binary-metadata",
}: BinaryMetadataFormFieldsProps) {
  const spacingClass = compact ? "space-y-4" : "space-y-6";

  return (
    <div className={spacingClass}>
      {/* Name */}
      <div>
        <label
          htmlFor={`${idPrefix}-name`}
          className="block text-sm text-gray-300 mb-1"
        >
          Name <span className="text-retro-pink">*</span>
        </label>
        <input
          type="text"
          id={`${idPrefix}-name`}
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="My Binary ROM"
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
          autoFocus={autoFocusName}
        />
      </div>

      {/* Description */}
      <div>
        <label
          htmlFor={`${idPrefix}-description`}
          className="block text-sm text-gray-300 mb-1"
        >
          Description
        </label>
        <textarea
          id={`${idPrefix}-description`}
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="Optional description..."
          rows={2}
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan resize-none"
        />
      </div>

      {/* Manufacturer and System */}
      <div>
        <label className="block text-sm text-gray-300 mb-1">
          Manufacturer & System
        </label>
        <ManufacturerSystemSelect
          manufacturer={manufacturer}
          system={system}
          onManufacturerChange={onManufacturerChange}
          onSystemChange={onSystemChange}
        />
      </div>

      {/* ROM Chip */}
      <div>
        <label
          htmlFor={`${idPrefix}-chip`}
          className="block text-sm text-gray-300 mb-1"
        >
          ROM Chip
        </label>
        <GeneralRomChipSelect
          chip={chip}
          onChipChange={onChipChange}
          fileSize={fileSize}
        />
      </div>

      {/* Locale */}
      <div>
        <label
          htmlFor={`${idPrefix}-locale`}
          className="block text-sm text-gray-300 mb-1"
        >
          Locale
        </label>
        <input
          type="text"
          id={`${idPrefix}-locale`}
          value={locale}
          onChange={(e) => onLocaleChange(e.target.value)}
          placeholder="e.g., US, UK, German, Japanese"
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      {/* Source */}
      <div>
        <label
          htmlFor={`${idPrefix}-source`}
          className="block text-sm text-gray-300 mb-1"
        >
          Source
        </label>
        <input
          type="text"
          id={`${idPrefix}-source`}
          value={source}
          onChange={(e) => onSourceChange(e.target.value)}
          placeholder="Where did this ROM come from?"
          className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
        />
      </div>

      {/* Tags */}
      {onTagsChange && (
        <div>
          <label
            htmlFor={`${idPrefix}-tags-input`}
            className="block text-sm text-gray-300 mb-1"
          >
            Tags
          </label>
          <TagInput
            tags={tags}
            onTagsChange={onTagsChange}
            placeholder="Add tags (comma to add)"
            idPrefix={`${idPrefix}-tags`}
          />
          <p className="mt-1 text-xs text-gray-500">
            Press comma or Enter to add a tag
          </p>
        </div>
      )}
    </div>
  );
}
