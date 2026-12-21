"use client";

/**
 * LeftToolbar Component
 *
 * Vertical toolbar for decoration drawing tools.
 * Only visible in edit mode.
 */

import { memo, useCallback } from "react";
import { useSchematicMode, useSchematicDocument, useSchematicSelection, useSchematicInteraction } from "@/tools/logic/lib/SchematicContext";
import type { BezierDecoration, DecorationType } from "@/tools/logic/lib/types";
import { IconButton } from "@/tools/logic/components/shared/IconButton";
import { ToolbarSeparator } from "@/core/editor/components/ToolbarSeparator";
import {
  PointerIcon,
  HandIcon,
  LineIcon,
  RectangleIcon,
  CircleIcon,
  EllipseIcon,
  TextIcon,
  BezierIcon,
  ImageIcon,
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

/**
 * LeftToolbar component
 */
function LeftToolbarComponent() {
  const { mode, editMouseMode, setEditMouseMode, bezierEditMode, setBezierEditMode } = useSchematicMode();
  const { decorations } = useSchematicDocument();
  const { selection } = useSchematicSelection();
  const { activeDecorationTool, setActiveDecorationTool } = useSchematicInteraction();

  const handleDecorationToolClick = useCallback(
    (tool: DecorationType) => {
      // Toggle off if already active, otherwise activate
      if (activeDecorationTool === tool) {
        setActiveDecorationTool(null);
      } else {
        setActiveDecorationTool(tool);
      }
    },
    [activeDecorationTool, setActiveDecorationTool]
  );

  // Only show in edit mode
  if (mode !== "edit") {
    return null;
  }

  // Check if a bezier decoration is selected
  const selectedBezier = (() => {
    if (selection?.type !== "decoration") return null;
    const decoration = decorations.get(selection.decorationId);
    if (!decoration || decoration.type !== "bezier") return null;
    return decoration as BezierDecoration;
  })();

  const hasBezierSelected = selectedBezier !== null;
  const bezierPointCount = selectedBezier ? getBezierPointCount(selectedBezier) : 0;
  const canRemoveBezierPoint = bezierPointCount >= 3;

  return (
    <div style={toolbarStyles.container}>
      {/* Mouse mode buttons */}
      <IconButton
        tooltip="Select"
        onClick={() => setEditMouseMode("select")}
        isActive={editMouseMode === "select"}
        tooltipPosition="right"
      >
        <PointerIcon />
      </IconButton>
      <IconButton
        tooltip="Pan"
        onClick={() => setEditMouseMode("pan")}
        isActive={editMouseMode === "pan"}
        tooltipPosition="right"
      >
        <HandIcon />
      </IconButton>

      <ToolbarSeparator orientation="vertical" />

      {/* Decoration drawing tools */}
      <IconButton
        tooltip="Line"
        onClick={() => handleDecorationToolClick("line")}
        isActive={activeDecorationTool === "line"}
        tooltipPosition="right"
      >
        <LineIcon />
      </IconButton>
      <IconButton
        tooltip="Rectangle"
        onClick={() => handleDecorationToolClick("rectangle")}
        isActive={activeDecorationTool === "rectangle"}
        tooltipPosition="right"
      >
        <RectangleIcon />
      </IconButton>
      <IconButton
        tooltip="Circle"
        onClick={() => handleDecorationToolClick("circle")}
        isActive={activeDecorationTool === "circle"}
        tooltipPosition="right"
      >
        <CircleIcon />
      </IconButton>
      <IconButton
        tooltip="Ellipse"
        onClick={() => handleDecorationToolClick("ellipse")}
        isActive={activeDecorationTool === "ellipse"}
        tooltipPosition="right"
      >
        <EllipseIcon />
      </IconButton>

      <ToolbarSeparator orientation="vertical" />

      <IconButton
        tooltip="Text"
        onClick={() => handleDecorationToolClick("text")}
        isActive={activeDecorationTool === "text"}
        tooltipPosition="right"
      >
        <TextIcon />
      </IconButton>
      <IconButton
        tooltip="Bezier Curve"
        onClick={() => handleDecorationToolClick("bezier")}
        isActive={activeDecorationTool === "bezier"}
        tooltipPosition="right"
      >
        <BezierIcon />
      </IconButton>
      <IconButton
        tooltip="Image"
        onClick={() => handleDecorationToolClick("image")}
        isActive={activeDecorationTool === "image"}
        tooltipPosition="right"
      >
        <ImageIcon />
      </IconButton>

      {/* Bezier edit mode buttons (only shown when bezier is selected) */}
      {hasBezierSelected && (
        <>
          <ToolbarSeparator orientation="vertical" />

          <IconButton
            tooltip="Normal Mode"
            onClick={() => setBezierEditMode("normal")}
            isActive={bezierEditMode === "normal"}
            tooltipPosition="right"
          >
            <BezierNormalPointerIcon />
          </IconButton>
          <IconButton
            tooltip="Add Point Mode"
            onClick={() => setBezierEditMode("add")}
            isActive={bezierEditMode === "add"}
            tooltipPosition="right"
          >
            <BezierAddPointerIcon />
          </IconButton>
          <IconButton
            tooltip={canRemoveBezierPoint ? "Remove Point Mode" : "Remove Point (need 3+ points)"}
            onClick={() => canRemoveBezierPoint && setBezierEditMode("remove")}
            isActive={bezierEditMode === "remove"}
            disabled={!canRemoveBezierPoint}
            tooltipPosition="right"
          >
            <BezierRemovePointerIcon />
          </IconButton>
        </>
      )}
    </div>
  );
}

/** Toolbar styles */
const toolbarStyles = {
  container: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 8,
    padding: 8,
    backgroundColor: "var(--surface-secondary)",
    borderRight: "1px solid var(--border-default)",
    flexShrink: 0,
    // A window too short for the rail scrolls it. The row it stands in hides
    // what does not fit, and the last actions, which have no shortcut, were
    // below the fold with no way to them. No scrollbar is drawn: it would
    // take its width from a rail that is one button wide.
    overflowY: "auto" as const,
    overflowX: "hidden" as const,
    minHeight: 0,
    scrollbarWidth: "none" as const,
  },
};

export const LeftToolbar = memo(LeftToolbarComponent);
LeftToolbar.displayName = "LeftToolbar";
