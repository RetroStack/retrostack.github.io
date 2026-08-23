"use client";

/**
 * DecorationDrawPreview
 *
 * Shows preview of decoration being drawn (before mouse release). The
 * per-type previews come from the decoration index.
 */

import { memo } from "react";
import type { DecorationDrawState, DecorationStyle } from "@/tools/logic/lib/types";
import { DECORATION_DEFINITIONS } from "@/tools/logic/components/decorations/decoration-index";

export interface DecorationDrawPreviewProps {
  drawState: DecorationDrawState;
  style: DecorationStyle;
}

function DecorationDrawPreviewImpl({ drawState, style }: DecorationDrawPreviewProps) {
  if (!drawState.isDrawing || !drawState.startPoint || !drawState.currentPoint || !drawState.tool) {
    return null;
  }

  const { Preview } = DECORATION_DEFINITIONS[drawState.tool];
  return <Preview startPoint={drawState.startPoint} currentPoint={drawState.currentPoint} style={style} />;
}

export const DecorationDrawPreview = memo(DecorationDrawPreviewImpl);
DecorationDrawPreview.displayName = "DecorationDrawPreview";
