'use client';

/**
 * Fuse Cell Component
 * ===================
 *
 * Renders a single fuse in the AND array matrix.
 * Shows intact (connected) or blown (disconnected) state.
 */

import { memo } from 'react';
import type { FuseState, DetailLevel } from '@/tools/gal/lib/chip-internals/chipInternalsTypes';

interface FuseCellProps {
  x: number;
  y: number;
  width: number;
  height: number;
  state: FuseState;
  isHighlighted?: boolean;
  detailLevel: DetailLevel;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

/**
 * Individual fuse cell renderer.
 * Memoized for performance with large matrices.
 */
export const FuseCell = memo(function FuseCell({
  x,
  y,
  width,
  height,
  state,
  isHighlighted = false,
  detailLevel,
  onMouseEnter,
  onMouseLeave,
}: FuseCellProps) {
  // At low detail, skip rendering individual fuses
  if (detailLevel === 'low') {
    return null;
  }

  const isIntact = state === 'intact';
  const centerX = x + width / 2;
  const centerY = y + height / 2;

  // Fuse dot size varies by detail level
  const dotRadius = detailLevel === 'high' ? 2.5 : 1.5;

  // Colors
  const intactColor = isHighlighted ? '#4ade80' : '#22c55e';  // green
  const blownColor = isHighlighted ? '#6b7280' : '#374151';    // gray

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

      {/* Fuse dot */}
      {detailLevel === 'high' ? (
        // High detail: filled circle for intact, ring for blown
        isIntact ? (
          <circle
            cx={centerX}
            cy={centerY}
            r={dotRadius}
            fill={intactColor}
          />
        ) : (
          <circle
            cx={centerX}
            cy={centerY}
            r={dotRadius}
            fill="none"
            stroke={blownColor}
            strokeWidth={0.5}
          />
        )
      ) : (
        // Medium detail: just show intact fuses as small dots
        isIntact && (
          <circle
            cx={centerX}
            cy={centerY}
            r={dotRadius}
            fill={intactColor}
          />
        )
      )}

      {/* Highlight ring */}
      {isHighlighted && (
        <circle
          cx={centerX}
          cy={centerY}
          r={dotRadius + 2}
          fill="none"
          stroke="#ffffff"
          strokeWidth={1}
          opacity={0.5}
        />
      )}
    </g>
  );
});

export default FuseCell;
