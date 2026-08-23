"use client";

/**
 * DecorationsLayer
 *
 * Renders all decorations in the schematic canvas.
 * Handles decoration interactions (selection, dragging, resizing).
 */

import { memo, useCallback } from "react";
import type { DecorationId, ResizeHandle } from "@/tools/logic/lib/types";
import { useSchematicMode, useSchematicDocument, useSchematicSelection, useSchematicInteraction } from "@/tools/logic/lib/SchematicContext";
import { getDecorationGeometry } from "@/tools/logic/lib/decoration-geometry";
import { getDecorationDefinition } from "@/tools/logic/components/decorations/decoration-index";
import { DecorationDrawPreview } from "@/tools/logic/components/decorations/DecorationDrawPreview";
import { FillPatternDefs } from "@/tools/logic/components/decorations/FillPatternDefs";

export interface DecorationsLayerProps {
  onDecorationMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onDecorationClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
}

/** SVG coordinates of a mouse event, through the nearest <svg> element's screen CTM. */
function getSvgPoint(e: React.MouseEvent) {
  const svg = (e.target as Element).closest("svg");
  if (!svg) return { x: e.clientX, y: e.clientY };
  const point = (svg as SVGSVGElement).createSVGPoint();
  point.x = e.clientX;
  point.y = e.clientY;
  const ctm = svg.getScreenCTM()?.inverse();
  if (!ctm) return { x: e.clientX, y: e.clientY };
  const transformed = point.matrixTransform(ctm);
  return { x: transformed.x, y: transformed.y };
}

function DecorationsLayerImpl({ onDecorationMouseDown, onDecorationClick }: DecorationsLayerProps) {
  const { mode } = useSchematicMode();
  const { decorations, defaultDecorationStyle, updateDecoration } = useSchematicDocument();
  const { isDecorationSelected } = useSchematicSelection();
  const { decorationDrawState, startDecorationResize } = useSchematicInteraction();

  const handleResizeStart = useCallback(
    (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => {
      e.stopPropagation();
      const svgPoint = getSvgPoint(e);
      startDecorationResize(decorationId, handle, svgPoint);
    },
    [startDecorationResize]
  );

  const handleTextChange = useCallback(
    (decorationId: DecorationId, text: string) => {
      updateDecoration(decorationId, { text });
    },
    [updateDecoration]
  );

  // Only show decorations in edit mode. Decided after the hooks so their order is
  // the same in every render.
  if (mode !== "edit") {
    return null;
  }


  // Sort decorations by zIndex and render
  const sortedDecorations = Array.from(decorations.values())
    .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));

  // Collect colors used by decorations with fill patterns for pattern defs
  const patternColors: string[] = [];
  for (const decoration of sortedDecorations) {
    if (
      getDecorationGeometry(decoration).fillable &&
      decoration.style.fillColor &&
      decoration.style.fillPattern &&
      decoration.style.fillPattern !== "solid"
    ) {
      patternColors.push(decoration.style.fillColor);
    }
  }

  const renderedDecorations = sortedDecorations.map((decoration) => {
    const isSelected = isDecorationSelected(decoration.id);

    const { Component } = getDecorationDefinition(decoration);
    return (
      <Component
        key={decoration.id}
        decoration={decoration}
        isSelected={isSelected}
        onMouseDown={onDecorationMouseDown}
        onClick={onDecorationClick}
        onResizeStart={handleResizeStart}
        onTextChange={handleTextChange}
      />
    );
  });

  return (
    <g className="decorations-layer">
      {patternColors.length > 0 && <FillPatternDefs colors={patternColors} />}
      {renderedDecorations}
      <DecorationDrawPreview drawState={decorationDrawState} style={defaultDecorationStyle} />
    </g>
  );
}

export const DecorationsLayer = memo(DecorationsLayerImpl);
DecorationsLayer.displayName = "DecorationsLayer";
