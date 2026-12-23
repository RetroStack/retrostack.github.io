"use client";

/**
 * TextDecorationComponent
 *
 * Renders a text decoration with double-click to edit.
 */

import { memo, useState, useRef, useEffect } from "react";
import type { TextDecoration, DecorationId, ResizeHandle } from "@/tools/logic/lib/types";
import { getStrokeDasharray } from "@/tools/logic/components/decorations/FillPatternDefs";
import { isImeComposing } from "@/core/lib/utils/composition";

export interface TextDecorationComponentProps {
  decoration: TextDecoration;
  isSelected: boolean;
  onMouseDown?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onClick?: (decorationId: DecorationId, e: React.MouseEvent) => void;
  onResizeStart?: (decorationId: DecorationId, handle: ResizeHandle, e: React.MouseEvent) => void;
  onTextChange?: (decorationId: DecorationId, text: string) => void;
}

function TextDecorationComponentImpl({
  decoration,
  isSelected,
  onMouseDown,
  onClick,
  onTextChange,
}: TextDecorationComponentProps) {
  const {
    id, position, text, fontSize, fontFamily, fontWeight, fontStyle,
    textDecoration, textAnchor, style, textColor, backgroundColor,
    borderColor, borderWidth, borderStyle, padding, rotation, flipH, flipV
  } = decoration;

  // Calculate border dasharray
  const borderDasharray = borderStyle ? getStrokeDasharray(borderStyle) : undefined;
  const effectivePadding = padding ?? 4;
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(text);
  const inputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<SVGTextElement>(null);

  // Get text bounding box for selection highlight
  const [textBounds, setTextBounds] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (textRef.current) {
      const bbox = textRef.current.getBBox();
      setTextBounds({ width: bbox.width, height: bbox.height });
    }
  }, [text, fontSize, fontFamily, fontWeight, fontStyle]);

  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // While the field is open the mouse is the field's: it puts the caret and
  // selects text. Both events were let through to the canvas, which took the
  // click for one on the empty sheet and dropped the selection, and the
  // mouse-down for the start of a rubber band.
  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isEditing) return;
    onMouseDown?.(id, e);
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isEditing) return;
    onClick?.(id, e);
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditText(text);
    setIsEditing(true);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditText(e.target.value);
  };

  const handleInputBlur = () => {
    setIsEditing(false);
    if (editText !== text) {
      onTextChange?.(id, editText);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    // The Enter that chooses a candidate while a label is being composed does not end the editing.
    if (isImeComposing(e)) return;
    if (e.key === "Enter") {
      handleInputBlur();
    } else if (e.key === "Escape") {
      setEditText(text);
      setIsEditing(false);
    }
  };

  // Calculate offset based on text anchor
  const getAnchorOffset = () => {
    switch (textAnchor) {
      case "middle":
        return -textBounds.width / 2;
      case "end":
        return -textBounds.width;
      default:
        return 0;
    }
  };

  // Calculate transform (rotation + flip) around text center
  const centerX = position.x + getAnchorOffset() + textBounds.width / 2;
  const centerY = position.y - fontSize / 2;

  const buildTransform = () => {
    const transforms: string[] = [];

    // Apply flip transforms (scale around center)
    if (flipH || flipV) {
      const scaleX = flipH ? -1 : 1;
      const scaleY = flipV ? -1 : 1;
      // Translate to origin, scale, translate back
      transforms.push(`translate(${centerX}, ${centerY})`);
      transforms.push(`scale(${scaleX}, ${scaleY})`);
      transforms.push(`translate(${-centerX}, ${-centerY})`);
    }

    // Apply rotation
    if (rotation) {
      transforms.push(`rotate(${rotation} ${centerX} ${centerY})`);
    }

    return transforms.length > 0 ? transforms.join(" ") : undefined;
  };

  const groupTransform = buildTransform();

  return (
    <g
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      style={{ cursor: isEditing ? "text" : isSelected ? "move" : "pointer" }}
      transform={groupTransform}
    >
      {/* Selection highlight */}
      {isSelected && !isEditing && (
        <rect
          data-export-exclude
          x={position.x + getAnchorOffset() - effectivePadding}
          y={position.y - fontSize - effectivePadding / 2}
          width={textBounds.width + effectivePadding * 2}
          height={textBounds.height + effectivePadding}
          fill="none"
          stroke="var(--retro-cyan)"
          strokeWidth={2}
          strokeDasharray="4,4"
          rx={4}
          style={{ pointerEvents: "none" }}
        />
      )}

      {/* Background rectangle */}
      {!isEditing && backgroundColor && (
        <rect
          x={position.x + getAnchorOffset() - effectivePadding}
          y={position.y - fontSize - effectivePadding / 2}
          width={textBounds.width + effectivePadding * 2}
          height={fontSize + effectivePadding}
          fill={backgroundColor}
          opacity={style.opacity}
          rx={2}
          style={{ pointerEvents: "none" }}
        />
      )}

      {/* Border rectangle */}
      {!isEditing && borderColor && borderWidth && borderWidth > 0 && (
        <rect
          x={position.x + getAnchorOffset() - effectivePadding}
          y={position.y - fontSize - effectivePadding / 2}
          width={textBounds.width + effectivePadding * 2}
          height={fontSize + effectivePadding}
          fill="none"
          stroke={borderColor}
          strokeWidth={borderWidth}
          strokeDasharray={borderDasharray}
          opacity={style.opacity}
          rx={2}
        />
      )}

      {/* Text element */}
      {!isEditing && (
        <text
          ref={textRef}
          x={position.x}
          y={position.y}
          fontSize={fontSize}
          fontFamily={fontFamily}
          fontWeight={fontWeight ?? "normal"}
          fontStyle={fontStyle ?? "normal"}
          textDecoration={textDecoration ?? "none"}
          textAnchor={textAnchor ?? "start"}
          fill={textColor ?? style.strokeColor}
          opacity={style.opacity}
        >
          {text}
        </text>
      )}

      {/* Editing input */}
      {isEditing && (
        <foreignObject
          x={position.x - 4}
          y={position.y - fontSize - 4}
          width={Math.max(textBounds.width + 20, 100)}
          height={fontSize + 12}
        >
          <input
            ref={inputRef}
            type="text"
            value={editText}
            onChange={handleInputChange}
            onBlur={handleInputBlur}
            onKeyDown={handleInputKeyDown}
            style={{
              width: "100%",
              height: "100%",
              fontSize: `${fontSize}px`,
              fontFamily,
              fontWeight: fontWeight ?? "normal",
              fontStyle: fontStyle ?? "normal",
              textDecoration: textDecoration ?? "none",
              color: textColor ?? style.strokeColor,
              backgroundColor: backgroundColor ?? "var(--surface-secondary)",
              border: "2px solid var(--retro-cyan)",
              borderRadius: 4,
              padding: "2px 4px",
              outline: "none",
            }}
          />
        </foreignObject>
      )}
    </g>
  );
}

export const TextDecorationComponent = memo(TextDecorationComponentImpl);
TextDecorationComponent.displayName = "TextDecorationComponent";
