"use client";

/**
 * A config that holds a saved sheet: a Schematic device's sub-circuit.
 *
 * The sheet is loaded from a file and downloaded as one, and the row counts
 * the ports it gives the device. A file that carries no circuit is refused
 * with the reason, and the sheet held stays.
 */

import { memo, useRef, useState } from "react";
import { MAX_FILE_INPUT_BYTES } from "@/core/agent/lib/files";
import { downloadText } from "@/core/lib/downloadFile";
import { formatCount, formatFileSize } from "@/core/lib/utils/formatting";
import { parseSchematicConfig, sheetProblem } from "@/tools/logic/lib/sub-sheet";

export interface SchematicFileConfigRowProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

const styles = {
  row: {
    display: "flex" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
    gap: 8,
    padding: "6px 0",
  },
  label: {
    fontSize: 12,
    color: "var(--text-secondary)",
  },
  buttons: {
    display: "flex" as const,
    gap: 6,
    paddingBottom: 6,
  },
  button: {
    padding: "4px 10px",
    fontSize: 12,
    backgroundColor: "var(--border-default)",
    border: "none",
    borderRadius: 4,
    color: "var(--text-primary)",
    cursor: "pointer",
  },
  summary: {
    fontSize: 12,
    color: "var(--text-primary)",
    fontFamily: "monospace",
    textAlign: "right" as const,
  },
  problem: {
    fontSize: 11,
    color: "var(--status-error)",
    paddingBottom: 6,
  },
};

function SchematicFileConfigRowComponent({ label, value, onChange }: SchematicFileConfigRowProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  /** Why the last file chosen was not loaded. */
  const [refused, setRefused] = useState<string | null>(null);

  const held = parseSchematicConfig(value);
  /** Why the sheet held gives the device no circuit: its text cannot be read, or the circuit in it cannot be built. */
  const problem = sheetProblem(value);
  const isEmpty = value.trim() === "";

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // So that the same file can be chosen again
    e.target.value = "";
    if (!file) return;
    // The sheet is kept in the parent's file as text. An agent's call may bring 16 MB; so may the panel.
    if (file.size > MAX_FILE_INPUT_BYTES) {
      setRefused(`${file.name} was not loaded. A sheet can be up to ${formatFileSize(MAX_FILE_INPUT_BYTES)}.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      // Read as the device will read it: a file that carries no circuit would leave the device with no pins.
      const { parseError } = parseSchematicConfig(text);
      if (parseError || text.trim() === "") {
        setRefused(`${file.name} was not loaded. ${parseError ?? "The file is empty."}`);
        return;
      }
      setRefused(null);
      onChange(text);
    };
    reader.onerror = () => setRefused(`${file.name} was not loaded. The file could not be read.`);
    reader.readAsText(file);
  };

  return (
    <div>
      <div style={styles.row}>
        <span style={styles.label}>{label}</span>
        <span style={styles.summary}>
          {isEmpty ? "No sheet loaded" : problem ? "" : `${formatCount(held.sheetInputs.length, "input")}, ${formatCount(held.sheetOutputs.length, "output")}`}
        </span>
      </div>
      {/* A sheet held that gives the device no circuit: the device shows "ERR", and this is why */}
      {!isEmpty && problem && <div style={styles.problem}>{problem}</div>}
      <div style={styles.buttons}>
        <button type="button" style={styles.button} onClick={() => fileInput.current?.click()}>
          Load Sheet
        </button>
        <button
          type="button"
          style={{ ...styles.button, ...(isEmpty && { opacity: 0.5, cursor: "not-allowed" }) }}
          disabled={isEmpty}
          onClick={() => downloadText(value, "sub-sheet.json", "application/json")}
        >
          Download Sheet
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" onChange={handleFile} style={{ display: "none" }} aria-hidden tabIndex={-1} />
      </div>
      {refused && (
        <div role="alert" style={styles.problem}>
          {refused}
        </div>
      )}
    </div>
  );
}

export const SchematicFileConfigRow = memo(SchematicFileConfigRowComponent);
SchematicFileConfigRow.displayName = "SchematicFileConfigRow";
