"use client";

import { useCallback } from "react";
import { MetadataFormFieldsBase } from "@/core/components/MetadataFormFieldsBase";
import { ChipSelect } from "@/tools/character-editor/components/selectors/ChipSelect";
import { defaultChipForSystem } from "@/tools/character-editor/lib/utils";

export interface MetadataFormFieldsProps {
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
  /** Whether to auto-focus the name field */
  autoFocusName?: boolean;
  /** Use compact spacing (space-y-4 instead of space-y-6) */
  compact?: boolean;
  /** Prefix for input IDs (for accessibility) */
  idPrefix?: string;
}

/**
 * Metadata form fields for a character set.
 * Used by MetadataStep (import wizard) and MetadataEditModal.
 *
 * Wraps the shared base with the character-ROM chip selector and the
 * auto-fill rule: choosing a system fills in its first known ROM chip while
 * the chip field is still empty.
 */
export function MetadataFormFields({
  chip,
  onChipChange,
  system,
  onSystemChange,
  compact = false,
  idPrefix = "metadata",
  ...rest
}: MetadataFormFieldsProps) {
  const handleSystemChange = useCallback(
    (newSystem: string) => {
      onSystemChange(newSystem);
      if (!chip) {
        const suggested = defaultChipForSystem(newSystem);
        if (suggested) onChipChange(suggested);
      }
    },
    [chip, onSystemChange, onChipChange],
  );

  return (
    <MetadataFormFieldsBase
      {...rest}
      system={system}
      onSystemChange={handleSystemChange}
      chipSelect={<ChipSelect chip={chip} onChipChange={onChipChange} system={system} inputId={`${idPrefix}-chip`} />}
      compact={compact}
      idPrefix={idPrefix}
      namePlaceholder="My Character Set"
      localePlaceholder="e.g., English, German, Japanese"
      sourceLabel={compact ? "Source / Attribution" : "Source"}
      sourcePlaceholder={compact ? "yourself" : "Where did this ROM come from?"}
    />
  );
}
