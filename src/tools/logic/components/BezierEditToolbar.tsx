"use client";

/**
 * BezierEditToolbar Component
 *
 * Shows at the bottom of the left-side panel when a bezier curve is selected.
 * Provides pointer mode buttons for editing bezier curves:
 * - Normal: Default pointer behavior (move, resize)
 * - Add: Click on curve to add new anchor points
 * - Remove: Click on anchor points to remove them (requires 3+ points)
 */

import { memo, useCallback } from "react";
import { useSchematicMode, useSchematicDocument, useSchematicSelection } from "@/tools/logic/lib/SchematicContext";
import type { BezierEditMode, BezierDecoration } from "@/tools/logic/lib/types";
import {
  BezierNormalPointerIcon,
  BezierAddPointerIcon,
  BezierRemovePointerIcon,
} from "@/tools/logic/components/shared/ToolbarIcons";

/**
 * Get the number of anchor points in a bezier decoration
 */
function getBezierPointCount(decoration: BezierDecoration): number {
  if (decoration.points && decoration.points.length > 0) {
    return decoration.points.length;
  }
  // Fallback to legacy format (start + end = 2 points)
  return 2;
}

function BezierEditToolbarComponent() {
  const { bezierEditMode, setBezierEditMode } = useSchematicMode();
  const { decorations } = useSchematicDocument();
  const { selection } = useSchematicSelection();

  // Only show for bezier selections
  const selectedBezier = (() => {
    if (selection?.type !== "decoration") return null;
    const decoration = decorations.get(selection.decorationId);
    if (!decoration || decoration.type !== "bezier") return null;
    return decoration as BezierDecoration;
  })();

  const handleModeChange = useCallback(
    (mode: BezierEditMode) => {
      setBezierEditMode(mode);
    },
    [setBezierEditMode]
  );

  if (!selectedBezier) return null;

  const pointCount = getBezierPointCount(selectedBezier);
  const canRemove = pointCount >= 3;

  return (
    <div style={styles.container}>
      <div style={styles.header}>Bezier Curve Edit</div>
      <div style={styles.buttonGroup}>
        <button
          style={{
            ...styles.button,
            ...(bezierEditMode === "normal" ? styles.activeButton : {}),
          }}
          onClick={() => handleModeChange("normal")}
          title="Normal pointer - move and resize curve"
        >
          <BezierNormalPointerIcon />
          <span style={styles.buttonLabel}>Normal</span>
        </button>

        <button
          style={{
            ...styles.button,
            ...(bezierEditMode === "add" ? styles.activeButton : {}),
          }}
          onClick={() => handleModeChange("add")}
          title="Add point - click on curve to add new anchor point"
        >
          <BezierAddPointerIcon />
          <span style={styles.buttonLabel}>Add Point</span>
        </button>

        <button
          style={{
            ...styles.button,
            ...(bezierEditMode === "remove" ? styles.activeButton : {}),
            ...(canRemove ? {} : styles.disabledButton),
          }}
          onClick={() => canRemove && handleModeChange("remove")}
          disabled={!canRemove}
          title={
            canRemove
              ? "Remove point - click on anchor point to remove it"
              : "Need at least 3 points to remove"
          }
        >
          <BezierRemovePointerIcon />
          <span style={styles.buttonLabel}>Remove</span>
        </button>
      </div>
      <div style={styles.info}>
        Points: {pointCount}
        {!canRemove && <span style={styles.hint}> (add more to enable remove)</span>}
      </div>
    </div>
  );
}

const styles = {
  container: {
    padding: 12,
    backgroundColor: "#0f172a",
    borderTop: "1px solid #334155",
  },
  header: {
    fontSize: 11,
    fontWeight: 600,
    color: "#64748b",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    marginBottom: 8,
  },
  buttonGroup: {
    display: "flex",
    gap: 4,
  },
  button: {
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: 4,
    padding: "8px 4px",
    backgroundColor: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 6,
    color: "#e2e8f0",
    cursor: "pointer",
    transition: "all 0.15s ease",
  },
  activeButton: {
    backgroundColor: "#3b82f6",
    borderColor: "#3b82f6",
    color: "#ffffff",
  },
  disabledButton: {
    opacity: 0.4,
    cursor: "not-allowed",
  },
  buttonLabel: {
    fontSize: 10,
    fontWeight: 500,
  },
  info: {
    marginTop: 8,
    fontSize: 11,
    color: "#64748b",
    textAlign: "center" as const,
  },
  hint: {
    fontSize: 10,
    color: "#475569",
    fontStyle: "italic" as const,
  },
};

export const BezierEditToolbar = memo(BezierEditToolbarComponent);
BezierEditToolbar.displayName = "BezierEditToolbar";
