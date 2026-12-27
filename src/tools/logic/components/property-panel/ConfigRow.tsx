"use client";

/**
 * Editable config row with input type based on value type or explicit metadata
 * - boolean: toggle switch
 * - number: number input
 * - integer: integer input
 * - percentage: slider (0-100% displayed, 0-1 stored)
 * - string: text input
 * - select: a list of the field's options
 * - schematic-file: a saved sheet, loaded and downloaded (SchematicFileConfigRow)
 *
 * A field that has a description shows it under itself, and as the row's tooltip.
 * - ref: reference designator input with validation
 * - readonly: display only
 *
 * Supports optional validation and value transformation.
 */

import { memo, useId, useState, useCallback } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { SchematicFileConfigRow } from "@/tools/logic/components/property-panel/SchematicFileConfigRow";
import { ToggleSwitch } from "@/tools/logic/components/property-panel/ToggleSwitch";
import type { ConfigFieldMetadata, ConfigFieldType } from "@/tools/logic/lib/devices/device-definition";
import { constrainNumber, numberRule } from "@/tools/logic/lib/config-values";
import { isImeComposing } from "@/core/lib/utils/composition";

export interface ConfigRowProps {
  label: string;
  value: unknown;
  onChange: (value: unknown) => void;
  /** Explicit field metadata (takes precedence over type inference) */
  metadata?: ConfigFieldMetadata;
  /** Optional validation function - returns true if valid, false if invalid */
  validate?: (value: unknown) => boolean;
  /** Optional transform function applied before onChange (e.g., toUpperCase) */
  transform?: (value: string) => string;
  /** Optional placeholder text for text inputs */
  placeholder?: string;
  /** What a text field says under itself while `validate` rejects what is typed: the rule it is held to. */
  invalidMessage?: string;
}

const styles = {
  row: {
    display: "flex" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
    padding: "6px 0",
  },
  label: {
    fontSize: 12,
    color: "var(--text-secondary)",
  },
  textInput: {
    backgroundColor: "var(--retro-dark)",
    border: "1px solid var(--border-default)",
    borderRadius: 4,
    color: "var(--text-primary)",
    fontSize: 12,
    fontFamily: "monospace",
    padding: "4px 8px",
    width: 80,
    textAlign: "right" as const,
  },
  textInputInvalid: {
    backgroundColor: "var(--retro-dark)",
    border: "1px solid var(--status-error)",
    borderRadius: 4,
    color: "var(--status-error)",
    fontSize: 12,
    fontFamily: "monospace",
    padding: "4px 8px",
    width: 80,
    textAlign: "right" as const,
  },
  numberInput: {
    backgroundColor: "var(--retro-dark)",
    border: "1px solid var(--border-default)",
    borderRadius: 4,
    color: "var(--text-primary)",
    fontSize: 12,
    fontFamily: "monospace",
    padding: "4px 8px",
    width: 60,
    textAlign: "right" as const,
  },
  numberInputInvalid: {
    backgroundColor: "var(--retro-dark)",
    border: "1px solid var(--status-error)",
    borderRadius: 4,
    color: "var(--status-error)",
    fontSize: 12,
    fontFamily: "monospace",
    padding: "4px 8px",
    width: 60,
    textAlign: "right" as const,
  },
  sliderContainer: {
    display: "flex" as const,
    alignItems: "center" as const,
    gap: 8,
  },
  slider: {
    width: 80,
    height: 4,
    appearance: "none" as const,
    backgroundColor: "var(--border-default)",
    borderRadius: 2,
    cursor: "pointer",
  },
  sliderValue: {
    fontSize: 11,
    color: "var(--text-secondary)",
    fontFamily: "monospace",
    minWidth: 32,
    textAlign: "right" as const,
  },
  readonlyValue: {
    fontSize: 12,
    color: "var(--text-muted)",
    fontFamily: "monospace",
  },
  /** Under a field: what it did with what was typed. */
  note: {
    fontSize: 11,
    color: "var(--text-secondary)",
    textAlign: "right" as const,
    paddingBottom: 6,
  },
  /** Under a field: what the setting is for, from the device's own words. */
  help: {
    fontSize: 11,
    lineHeight: 1.3,
    color: "var(--text-muted)",
    paddingBottom: 6,
  },
  /** Under a field: why it will not take what is typed. */
  problem: {
    fontSize: 11,
    color: "var(--status-error)",
    textAlign: "right" as const,
    paddingBottom: 6,
  },
};

/**
 * Determine the effective field type from metadata or value type
 */
function getEffectiveType(
  value: unknown,
  metadata?: ConfigFieldMetadata
): ConfigFieldType {
  if (metadata?.type) {
    return metadata.type;
  }
  // Infer from value type
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  return "string";
}

/**
 * The row, and under it what the setting is for. Some thirty devices say so,
 * and it was shown to agents and to nobody at the panel.
 */
function ConfigRowComponent(props: ConfigRowProps) {
  const description = props.metadata?.description;
  if (!description) return <ConfigField {...props} />;
  return (
    <div title={description}>
      <ConfigField {...props} />
      <div style={styles.help}>{description}</div>
    </div>
  );
}

function ConfigField({
  label,
  value,
  onChange,
  metadata,
  validate,
  transform,
  placeholder,
  invalidMessage,
}: ConfigRowProps) {
  const effectiveType = getEffectiveType(value, metadata);
  const fieldId = useId();
  const noteId = useId();

  // For text/number inputs, maintain local state for controlled input
  const [localValue, setLocalValue] = useState(String(value ?? ""));
  const [isValid, setIsValid] = useState(true);
  // What a number field did with what was typed, when that was not to take it as it came.
  const [note, setNote] = useState<string | null>(null);

  // Re-sync the local text when the prop value (or its display type) changes externally
  // — previous-value pattern, during render, so the field never shows a stale value.
  const [syncedFrom, setSyncedFrom] = useState({ value, effectiveType });
  if (syncedFrom.value !== value || syncedFrom.effectiveType !== effectiveType) {
    setSyncedFrom({ value, effectiveType });
    setLocalValue(
      effectiveType === "percentage"
        ? String(Math.round((value as number) * 100)) // 0-1 shown as a percentage
        : String(value ?? ""),
    );
    setIsValid(validate && value ? validate(value) : true);
    setNote(null);
  }

  const handleTextChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value;
      setLocalValue(newValue);
      // Validate as user types
      if (validate) {
        const trimmed = newValue.trim();
        setIsValid(trimmed === "" || validate(trimmed));
      }
    },
    [validate]
  );

  const handleTextBlur = useCallback(() => {
    let trimmed = localValue.trim();
    if (transform && trimmed) {
      trimmed = transform(trimmed);
      setLocalValue(trimmed);
    }
    // Nothing to commit when the field holds what the device has, an empty
    // field and no value being the same. A field that was only focused and
    // left committed what it showed: every commit is a change to the sheet,
    // and tabbing through a device's fields marked it unsaved.
    if (trimmed === String(value ?? "")) {
      setIsValid(true);
      return;
    }
    // Only commit if valid or empty
    if (!trimmed) {
      onChange(undefined);
      setIsValid(true);
    } else if (!validate || validate(trimmed)) {
      onChange(trimmed);
      setIsValid(true);
    }
    // If invalid, keep the local value but don't commit
  }, [localValue, value, onChange, validate, transform]);

  const handleNumberChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value;
      setLocalValue(newValue);
      setNote(null);
      // Validate as user types
      if (validate) {
        const parsed = parseFloat(newValue);
        setIsValid(newValue === "" || (!isNaN(parsed) && validate(parsed)));
      }
    },
    [validate]
  );

  const handleNumberBlur = useCallback(() => {
    const parsed = parseFloat(localValue);
    const rule = numberRule(metadata, effectiveType === "integer");
    if (!isNaN(parsed)) {
      // Apply min/max constraints from metadata; an integer field rounds to a whole number
      const constrained = constrainNumber(parsed, metadata, effectiveType === "integer");

      if (!validate || validate(constrained)) {
        // Only what differs from the device's value is a change
        if (constrained !== value) onChange(constrained);
        setLocalValue(String(constrained));
        setIsValid(true);
        // The field holds another number than was typed: it says so, and what it takes.
        setNote(constrained !== parsed ? `Set to ${constrained}: this takes ${rule}.` : null);
      }
    } else {
      // Nothing typed, or nothing that is a number: back to the device's value, and said.
      setLocalValue(String(value ?? ""));
      setIsValid(true);
      setNote(value === undefined || value === null ? null : `Left at ${String(value)}: this takes ${rule}.`);
    }
  }, [localValue, value, onChange, validate, metadata, effectiveType]);

  const handlePercentageChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const percentValue = parseFloat(e.target.value);
      setLocalValue(String(percentValue));
      // Convert percentage (0-100) to decimal (0-1) for storage
      onChange(percentValue / 100);
    },
    [onChange]
  );

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !isImeComposing(e)) {
      (e.target as HTMLInputElement).blur();
    }
  }, []);

  const handleBooleanChange = useCallback(
    (checked: boolean) => {
      onChange(checked);
    },
    [onChange]
  );

  // Format label for display (camelCase to Title Case, or use metadata label)
  const displayLabel = metadata?.label ?? label
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (str) => str.toUpperCase())
    .trim();

  // Render based on effective type
  if (effectiveType === "readonly") {
    return (
      <div style={styles.row}>
        <span style={styles.label}>{displayLabel}</span>
        <span style={styles.readonlyValue}>{String(value)}</span>
      </div>
    );
  }

  if (effectiveType === "boolean") {
    return (
      <div style={styles.row}>
        <span style={styles.label}>{displayLabel}</span>
        <ToggleSwitch label={displayLabel} checked={value as boolean} onChange={handleBooleanChange} />
      </div>
    );
  }

  if (effectiveType === "percentage") {
    const percentValue = Math.round((value as number) * 100);
    return (
      <div style={styles.row}>
        <label htmlFor={fieldId} style={styles.label}>
          {displayLabel}
        </label>
        <div style={styles.sliderContainer}>
          <input
            id={fieldId}
            type="range"
            min={0}
            max={100}
            step={1}
            value={percentValue}
            onChange={handlePercentageChange}
            style={styles.slider}
          />
          <span style={styles.sliderValue}>{percentValue}%</span>
        </div>
      </div>
    );
  }

  if (effectiveType === "number" || effectiveType === "integer") {
    return (
      <div>
        <div style={styles.row}>
          <label htmlFor={fieldId} style={styles.label}>
            {displayLabel}
          </label>
          <input
            id={fieldId}
            type="number"
            value={localValue}
            onChange={handleNumberChange}
            onBlur={handleNumberBlur}
            onKeyDown={handleKeyDown}
            style={isValid ? styles.numberInput : styles.numberInputInvalid}
            step={metadata?.step ?? (effectiveType === "integer" ? 1 : "any")}
            min={metadata?.min}
            max={metadata?.max}
            placeholder={placeholder}
            aria-invalid={!isValid || undefined}
            aria-describedby={note ? noteId : undefined}
          />
        </div>
        {note && (
          <div id={noteId} role="status" style={styles.note}>
            {note}
          </div>
        )}
      </div>
    );
  }

  // A saved sheet: a file to load and download, not text to paste
  if (effectiveType === "schematic-file") {
    return <SchematicFileConfigRow label={displayLabel} value={typeof value === "string" ? value : ""} onChange={onChange} />;
  }

  // One of a few values: a list of them, so that nothing else can be set
  if (effectiveType === "select") {
    const options = metadata?.options ?? [];
    return (
      <div style={styles.row}>
        <span style={styles.label}>{displayLabel}</span>
        <SingleSelectDropdown
          // A value from an older file that is none of them shows as none chosen
          value={options.includes(String(value)) ? String(value) : ""}
          onChange={onChange}
          options={options.map((option) => ({ value: option, label: option }))}
          placeholder="Choose"
          preserveOrder
          ariaLabel={displayLabel}
          className="w-[120px]"
        />
      </div>
    );
  }

  // Default: string input (also handles 'ref' type)
  const problem = !isValid && invalidMessage ? invalidMessage : null;
  return (
    <div>
      <div style={styles.row}>
        <label htmlFor={fieldId} style={styles.label}>
          {displayLabel}
        </label>
        <input
          id={fieldId}
          type="text"
          value={localValue}
          onChange={handleTextChange}
          onBlur={handleTextBlur}
          onKeyDown={handleKeyDown}
          style={isValid ? styles.textInput : styles.textInputInvalid}
          placeholder={placeholder}
          aria-invalid={!isValid || undefined}
          aria-describedby={problem ? noteId : undefined}
        />
      </div>
      {problem && (
        <div id={noteId} aria-live="polite" style={styles.problem}>
          {problem}
        </div>
      )}
    </div>
  );
}

export const ConfigRow = memo(ConfigRowComponent);
ConfigRow.displayName = "ConfigRow";
