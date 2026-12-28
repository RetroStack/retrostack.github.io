/**
 * Binary Metadata Form Fields Component
 *
 * Metadata form fields for a binary document, used by MetadataEditModal and
 * the import workflows. Wraps the shared base with the general-purpose ROM
 * chip selector, which can match chips to the file's size.
 *
 * @module components/binary-editor/import/BinaryMetadataFormFields
 */
"use client";

import { MetadataFormFieldsBase } from "@/core/components/MetadataFormFieldsBase";
import { GeneralRomChipSelect } from "@/tools/binary-editor/components/selectors/GeneralRomChipSelect";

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

export function BinaryMetadataFormFields({
  chip,
  onChipChange,
  fileSize,
  idPrefix = "binary-metadata",
  ...rest
}: BinaryMetadataFormFieldsProps) {
  return (
    <MetadataFormFieldsBase
      {...rest}
      chipSelect={<GeneralRomChipSelect chip={chip} onChipChange={onChipChange} fileSize={fileSize} inputId={`${idPrefix}-chip`} />}
      idPrefix={idPrefix}
      namePlaceholder="My Binary ROM"
      localePlaceholder="e.g., US, UK, German, Japanese"
    />
  );
}
