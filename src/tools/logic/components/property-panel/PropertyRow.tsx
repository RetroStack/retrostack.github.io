"use client";

/**
 * Single property row (read-only)
 */

import { memo } from "react";

export interface PropertyRowProps {
  label: string;
  value: string;
}

const styles = {
  propertyRow: {
    display: "flex" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
    fontSize: 13,
    padding: "4px 0",
  },
  propertyLabel: {
    color: "var(--text-secondary)",
  },
  propertyValue: {
    color: "var(--text-primary)",
    fontFamily: "monospace",
    fontSize: 12,
  },
};

function PropertyRowComponent({ label, value }: PropertyRowProps) {
  return (
    <div style={styles.propertyRow}>
      <span style={styles.propertyLabel}>{label}</span>
      <span style={styles.propertyValue}>{value}</span>
    </div>
  );
}

export const PropertyRow = memo(PropertyRowComponent);
PropertyRow.displayName = "PropertyRow";
