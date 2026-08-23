'use client';

/**
 * Product Term Line Component
 * ===========================
 *
 * Renders a horizontal AND line (product term) in the fuse matrix.
 * Shows the row with all its fuses and connects to an OR gate.
 */

import { memo } from 'react';
import type { DetailLevel, ProductTermInfo } from '@/tools/gal/lib/chip-internals/chipInternalsTypes';

interface ProductTermLineProps {
  x: number;
  y: number;
  width: number;
  height: number;
  termInfo: ProductTermInfo;
  isHighlighted?: boolean;
  detailLevel: DetailLevel;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

/**
 * Horizontal product term line renderer.
 */
export const ProductTermLine = memo(function ProductTermLine({
  x,
  y,
  width,
  height,
  termInfo,
  isHighlighted = false,
  detailLevel,
  onMouseEnter,
  onMouseLeave,
}: ProductTermLineProps) {
  const lineY = y + height / 2;

  // Colors based on state
  const activeColor = '#3b82f6';   // blue
  const inactiveColor = '#374151'; // gray
  const highlightColor = '#60a5fa'; // lighter blue

  const color = isHighlighted
    ? highlightColor
    : termInfo.isActive
    ? activeColor
    : inactiveColor;

  const strokeWidth = isHighlighted ? 2 : termInfo.isActive ? 1.5 : 0.5;

  return (
    <g
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="cursor-pointer"
    >
      {/* Hover area */}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill="transparent"
      />

      {/* Horizontal AND line */}
      <line
        x1={x}
        y1={lineY}
        x2={x + width}
        y2={lineY}
        stroke={color}
        strokeWidth={strokeWidth}
      />

      {/* Row label at medium/high detail */}
      {detailLevel !== 'low' && isHighlighted && (
        <text
          x={x - 5}
          y={lineY}
          fill="#9ca3af"
          fontSize={8}
          textAnchor="end"
          dominantBaseline="middle"
        >
          PT{termInfo.termIndex}
        </text>
      )}

      {/* AND gate symbol at high detail for active terms */}
      {detailLevel === 'high' && termInfo.isActive && (
        <g transform={`translate(${x + width + 2}, ${lineY - 4})`}>
          {/* Simplified AND gate shape */}
          <path
            d="M 0 0 L 4 0 A 4 4 0 0 1 4 8 L 0 8 Z"
            fill={color}
            opacity={0.7}
          />
        </g>
      )}
    </g>
  );
});

export default ProductTermLine;
