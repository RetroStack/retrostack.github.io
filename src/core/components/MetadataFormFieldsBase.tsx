"use client";

/**
 * Metadata Form Fields Base
 *
 * The metadata form both editors share: name, description, manufacturer and
 * system, a ROM chip, locale, source and optional tags. Each tool has its own
 * chip catalogue, so the chip selector is passed in as a slot; the copy that
 * differs per tool (placeholders, the source label) is passed as props.
 *
 * @module core/components/MetadataFormFieldsBase
 */

import type { ReactNode } from "react";
import { ManufacturerSystemSelect } from "@/core/components/selectors/ManufacturerSystemSelect";
import { TagInput } from "@/core/components/TagInput";
import { textInputClasses } from "@/core/components/TextInput";

const INPUT_CLASS = `w-full ${textInputClasses}`;

export interface MetadataFormFieldsBaseProps {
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
  /** The tool's chip selector, rendered under the "ROM Chip" label */
  chipSelect: ReactNode;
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
  /** Callback when tags change; the tags field is shown only when provided */
  onTagsChange?: (tags: string[]) => void;
  /** Whether to auto-focus the name field */
  autoFocusName?: boolean;
  /** Use compact spacing (space-y-4 instead of space-y-6) */
  compact?: boolean;
  /** Prefix for input IDs (for accessibility) */
  idPrefix?: string;
  /** Placeholder for the name field */
  namePlaceholder?: string;
  /** Placeholder for the locale field */
  localePlaceholder?: string;
  /** Label for the source field */
  sourceLabel?: string;
  /** Placeholder for the source field */
  sourcePlaceholder?: string;
}

export function MetadataFormFieldsBase({
  name,
  onNameChange,
  description,
  onDescriptionChange,
  manufacturer,
  onManufacturerChange,
  system,
  onSystemChange,
  chipSelect,
  locale,
  onLocaleChange,
  source,
  onSourceChange,
  tags = [],
  onTagsChange,
  autoFocusName = false,
  compact = false,
  idPrefix = "metadata",
  namePlaceholder = "Name",
  localePlaceholder = "e.g., English, German, Japanese",
  sourceLabel = "Source",
  sourcePlaceholder = "Where did this ROM come from?",
}: MetadataFormFieldsBaseProps) {
  return (
    <div className={compact ? "space-y-4" : "space-y-6"}>
      <div>
        <label htmlFor={`${idPrefix}-name`} className="block text-sm text-gray-300 mb-1">
          Name <span className="text-retro-pink">*</span>
        </label>
        <input
          type="text"
          id={`${idPrefix}-name`}
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder={namePlaceholder}
          className={INPUT_CLASS}
          autoFocus={autoFocusName}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-description`} className="block text-sm text-gray-300 mb-1">
          Description
        </label>
        <textarea
          id={`${idPrefix}-description`}
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="Optional description..."
          rows={2}
          className={`${INPUT_CLASS} resize-none`}
        />
      </div>

      {/* The heading names the two lists under it as a group: it was a label of nothing. */}
      <div role="group" aria-labelledby={`${idPrefix}-manufacturer-system`}>
        <span id={`${idPrefix}-manufacturer-system`} className="block text-sm text-gray-300 mb-1">Manufacturer & System</span>
        <ManufacturerSystemSelect
          manufacturer={manufacturer}
          system={system}
          onManufacturerChange={onManufacturerChange}
          onSystemChange={onSystemChange}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-chip`} className="block text-sm text-gray-300 mb-1">
          ROM Chip
        </label>
        {chipSelect}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-locale`} className="block text-sm text-gray-300 mb-1">
          Locale
        </label>
        <input
          type="text"
          id={`${idPrefix}-locale`}
          value={locale}
          onChange={(e) => onLocaleChange(e.target.value)}
          placeholder={localePlaceholder}
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-source`} className="block text-sm text-gray-300 mb-1">
          {sourceLabel}
        </label>
        <input
          type="text"
          id={`${idPrefix}-source`}
          value={source}
          onChange={(e) => onSourceChange(e.target.value)}
          placeholder={sourcePlaceholder}
          className={INPUT_CLASS}
        />
      </div>

      {onTagsChange && (
        <div>
          <label htmlFor={`${idPrefix}-tags-input`} className="block text-sm text-gray-300 mb-1">
            Tags
          </label>
          <TagInput tags={tags} onTagsChange={onTagsChange} placeholder="Add tags (comma to add)" idPrefix={`${idPrefix}-tags`} />
          <p className="mt-1 text-xs text-gray-400">Press comma or Enter to add a tag</p>
        </div>
      )}
    </div>
  );
}
