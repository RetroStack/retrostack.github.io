"use client";

/**
 * Editable string array config row for editing lists of strings (e.g., pin names)
 * Displays each array element as an inline editable input.
 */

import { memo, useState, useCallback } from "react";
import type { ConfigFieldMetadata } from "@/tools/logic/lib/devices/device-definition";
import { nameProblemAt } from "@/tools/logic/lib/config-values";
import { isImeComposing } from "@/core/lib/utils/composition";

export interface StringArrayConfigRowProps {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  metadata?: ConfigFieldMetadata;
}

const styles = {
  container: {
    padding: "6px 0",
  },
  header: {
    display: "flex" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    color: "var(--text-secondary)",
  },
  /** Under the label: what the list is for. */
  help: {
    fontSize: 11,
    lineHeight: 1.3,
    color: "var(--text-muted)",
    marginBottom: 6,
  },
  itemsContainer: {
    display: "flex" as const,
    flexDirection: "column" as const,
    gap: 4,
  },
  itemRow: {
    display: "flex" as const,
    alignItems: "center" as const,
    gap: 8,
  },
  index: {
    fontSize: 10,
    color: "var(--text-muted)",
    fontFamily: "monospace",
    minWidth: 20,
    textAlign: "right" as const,
  },
  textInput: {
    backgroundColor: "var(--retro-dark)",
    border: "1px solid var(--border-default)",
    borderRadius: 4,
    color: "var(--text-primary)",
    fontSize: 12,
    fontFamily: "monospace",
    padding: "3px 6px",
    flex: 1,
    minWidth: 0,
  },
  textInputInvalid: {
    backgroundColor: "var(--retro-dark)",
    border: "1px solid var(--status-error)",
    borderRadius: 4,
    color: "var(--status-error)",
    fontSize: 12,
    fontFamily: "monospace",
    padding: "3px 6px",
    flex: 1,
    minWidth: 0,
  },
};

function StringArrayConfigRowComponent({
  label,
  value,
  onChange,
  metadata,
}: StringArrayConfigRowProps) {
  // Local state for each input (allows editing without immediately committing)
  const [localValues, setLocalValues] = useState<string[]>([...value]);
  const [invalidIndices, setInvalidIndices] = useState<Set<number>>(new Set());

  // Re-sync when the external value changes (e.g. the array was resized) —
  // previous-value pattern, during render.
  const [syncedValue, setSyncedValue] = useState(value);
  if (syncedValue !== value) {
    setSyncedValue(value);
    setLocalValues([...value]);
    setInvalidIndices(new Set());
  }

  const handleChange = useCallback(
    (index: number, newValue: string) => {
      const updated = [...localValues];
      updated[index] = newValue;
      setLocalValues(updated);

      // Validate as user types: a name, and one no other line and no pin of the device has
      const newInvalid = new Set(invalidIndices);
      if (nameProblemAt(updated.map((name) => name.trim()), index, metadata)) {
        newInvalid.add(index);
      } else {
        newInvalid.delete(index);
      }
      setInvalidIndices(newInvalid);
    },
    [localValues, invalidIndices, metadata]
  );

  const handleBlur = useCallback(
    (index: number) => {
      const trimmed = localValues[index].trim();
      // Against the names the device has, not the ones being typed in other fields
      const named = [...value];
      named[index] = trimmed;
      if (!nameProblemAt(named, index, metadata)) {
        // Commit if valid, and if it is not the name the entry has already
        if (trimmed !== value[index]) {
          const updated = [...value];
          updated[index] = trimmed;
          onChange(updated);
        }

        // Update local to trimmed version
        const newLocal = [...localValues];
        newLocal[index] = trimmed;
        setLocalValues(newLocal);

        // Clear invalid state
        const newInvalid = new Set(invalidIndices);
        newInvalid.delete(index);
        setInvalidIndices(newInvalid);
      } else {
        // Revert to original value
        const newLocal = [...localValues];
        newLocal[index] = value[index];
        setLocalValues(newLocal);

        const newInvalid = new Set(invalidIndices);
        newInvalid.delete(index);
        setInvalidIndices(newInvalid);
      }
    },
    [localValues, value, onChange, invalidIndices, metadata]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
      if (isImeComposing(e)) return;
      if (e.key === "Enter") {
        (e.target as HTMLInputElement).blur();
      } else if (e.key === "ArrowDown" || e.key === "Tab") {
        // Move to next input
        if (index < localValues.length - 1) {
          e.preventDefault();
          const nextInput = document.querySelector(
            `[data-string-array-index="${index + 1}"]`
          ) as HTMLInputElement;
          nextInput?.focus();
        }
      } else if (e.key === "ArrowUp") {
        // Move to previous input
        if (index > 0) {
          e.preventDefault();
          const prevInput = document.querySelector(
            `[data-string-array-index="${index - 1}"]`
          ) as HTMLInputElement;
          prevInput?.focus();
        }
      }
    },
    [localValues.length]
  );

  // Format label for display
  const displayLabel =
    metadata?.label ??
    label
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (str) => str.toUpperCase())
      .trim();

  return (
    <div style={styles.container} title={metadata?.description}>
      <div style={styles.header}>
        <span style={styles.label}>{displayLabel}</span>
      </div>
      {/* What the list is for, from the device's own words */}
      {metadata?.description && <div style={styles.help}>{metadata.description}</div>}
      <div style={styles.itemsContainer}>
        {localValues.map((item, index) => (
          <div key={index} style={styles.itemRow}>
            <span style={styles.index}>{index}:</span>
            <input
              type="text"
              aria-label={`${displayLabel} ${index}`}
              value={item}
              onChange={(e) => handleChange(index, e.target.value)}
              onBlur={() => handleBlur(index)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              style={invalidIndices.has(index) ? styles.textInputInvalid : styles.textInput}
              data-string-array-index={index}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export const StringArrayConfigRow = memo(StringArrayConfigRowComponent);
StringArrayConfigRow.displayName = "StringArrayConfigRow";
