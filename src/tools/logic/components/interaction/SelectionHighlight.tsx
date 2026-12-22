"use client";

/**
 * Device and Junction Selection Highlights
 *
 * Futuristic selection indicators with corner brackets and glow effects.
 */

import { memo } from "react";
import type { Junction, JunctionId, DevicePosition, DeviceId } from "@/tools/logic/lib/types";
import type { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { JUNCTION_RADIUS } from "@/tools/logic/components/Junction";
import { SELECTION_PADDING, BRACKET_SIZE_MAX } from "@/tools/logic/lib/constants";
import { getDeviceBounds } from "@/tools/logic/lib/transform-utils";

const HIGHLIGHT_COLOR = "var(--retro-cyan)";

// ============================================================================
// Device Selection Highlight
// ============================================================================

export interface DeviceSelectionHighlightProps {
  deviceId: DeviceId;
  positions: Map<DeviceId, DevicePosition>;
  runtime: LogicRuntime;
  /**
   * Moves when something set on a device may have changed its layout. Not
   * read: the component is memoised, the runtime is one object changed in
   * place, and without a prop that changes the brackets kept the size the
   * device had before.
   */
  configVersion?: number;
}

function DeviceSelectionHighlightComponent({
  deviceId,
  positions,
  runtime,
}: DeviceSelectionHighlightProps) {
  const position = positions.get(deviceId);
  const layout = runtime.getDeviceLayout(deviceId);
  if (!position || !layout) return null;

  // Bounds including pins, under the device transform
  const bounds = getDeviceBounds(position, layout, position.transform);
  const padding = SELECTION_PADDING;
  const x = bounds.minX - padding;
  const y = bounds.minY - padding;
  const w = bounds.maxX - bounds.minX + padding * 2;
  const h = bounds.maxY - bounds.minY + padding * 2;

  // Corner bracket size
  const bracketSize = Math.min(BRACKET_SIZE_MAX, w / 4, h / 4);
  const bracketThickness = 2;

  // Cross mark size
  const crossSize = 4;

  return (
    <g style={{ pointerEvents: "none" }}>
      {/* SVG filter for glow effect */}
      <defs>
        <filter id={`glow-${deviceId}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Corner brackets with glow */}
      <g filter={`url(#glow-${deviceId})`}>
        {/* Top-left corner bracket */}
        <path
          d={`M ${x} ${y + bracketSize} L ${x} ${y} L ${x + bracketSize} ${y}`}
          fill="none"
          stroke={HIGHLIGHT_COLOR}
          strokeWidth={bracketThickness}
          strokeLinecap="square"
        />
        {/* Top-right corner bracket */}
        <path
          d={`M ${x + w - bracketSize} ${y} L ${x + w} ${y} L ${x + w} ${y + bracketSize}`}
          fill="none"
          stroke={HIGHLIGHT_COLOR}
          strokeWidth={bracketThickness}
          strokeLinecap="square"
        />
        {/* Bottom-left corner bracket */}
        <path
          d={`M ${x} ${y + h - bracketSize} L ${x} ${y + h} L ${x + bracketSize} ${y + h}`}
          fill="none"
          stroke={HIGHLIGHT_COLOR}
          strokeWidth={bracketThickness}
          strokeLinecap="square"
        />
        {/* Bottom-right corner bracket */}
        <path
          d={`M ${x + w - bracketSize} ${y + h} L ${x + w} ${y + h} L ${x + w} ${y + h - bracketSize}`}
          fill="none"
          stroke={HIGHLIGHT_COLOR}
          strokeWidth={bracketThickness}
          strokeLinecap="square"
        />

        {/* Edge crosses (+ marks at midpoints) */}
        {/* Top edge cross */}
        <g transform={`translate(${x + w / 2}, ${y})`}>
          <line x1={-crossSize} y1={0} x2={crossSize} y2={0} stroke={HIGHLIGHT_COLOR} strokeWidth={1.5} />
          <line x1={0} y1={-crossSize} x2={0} y2={crossSize} stroke={HIGHLIGHT_COLOR} strokeWidth={1.5} />
        </g>
        {/* Bottom edge cross */}
        <g transform={`translate(${x + w / 2}, ${y + h})`}>
          <line x1={-crossSize} y1={0} x2={crossSize} y2={0} stroke={HIGHLIGHT_COLOR} strokeWidth={1.5} />
          <line x1={0} y1={-crossSize} x2={0} y2={crossSize} stroke={HIGHLIGHT_COLOR} strokeWidth={1.5} />
        </g>
        {/* Left edge cross */}
        <g transform={`translate(${x}, ${y + h / 2})`}>
          <line x1={-crossSize} y1={0} x2={crossSize} y2={0} stroke={HIGHLIGHT_COLOR} strokeWidth={1.5} />
          <line x1={0} y1={-crossSize} x2={0} y2={crossSize} stroke={HIGHLIGHT_COLOR} strokeWidth={1.5} />
        </g>
        {/* Right edge cross */}
        <g transform={`translate(${x + w}, ${y + h / 2})`}>
          <line x1={-crossSize} y1={0} x2={crossSize} y2={0} stroke={HIGHLIGHT_COLOR} strokeWidth={1.5} />
          <line x1={0} y1={-crossSize} x2={0} y2={crossSize} stroke={HIGHLIGHT_COLOR} strokeWidth={1.5} />
        </g>
      </g>

      {/* Subtle connecting lines (dashed) */}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="none"
        stroke={HIGHLIGHT_COLOR}
        strokeWidth={0.5}
        strokeDasharray="2 4"
        opacity={0.4}
      />
    </g>
  );
}

export const DeviceSelectionHighlight = memo(DeviceSelectionHighlightComponent);
DeviceSelectionHighlight.displayName = "DeviceSelectionHighlight";

// ============================================================================
// Junction Selection Highlight
// ============================================================================

export interface JunctionSelectionHighlightProps {
  junctionId: JunctionId;
  junctions: Map<JunctionId, Junction>;
}

function JunctionSelectionHighlightComponent({
  junctionId,
  junctions,
}: JunctionSelectionHighlightProps) {
  const junction = junctions.get(junctionId);
  if (!junction) return null;

  return (
    <g style={{ pointerEvents: "none" }}>
      {/* SVG filter for glow effect */}
      <defs>
        <filter id={`junction-glow-${junctionId}`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Pulsing ring */}
      <circle
        cx={junction.position.x}
        cy={junction.position.y}
        r={JUNCTION_RADIUS + 6}
        fill="none"
        stroke={HIGHLIGHT_COLOR}
        strokeWidth={2}
        filter={`url(#junction-glow-${junctionId})`}
      >
        <animate
          attributeName="r"
          values={`${JUNCTION_RADIUS + 4};${JUNCTION_RADIUS + 8};${JUNCTION_RADIUS + 4}`}
          dur="1s"
          repeatCount="indefinite"
        />
        <animate
          attributeName="opacity"
          values="1;0.5;1"
          dur="1s"
          repeatCount="indefinite"
        />
      </circle>

      {/* Corner brackets around junction */}
      <g transform={`translate(${junction.position.x}, ${junction.position.y})`}>
        {/* Top-left bracket */}
        <path
          d={`M -10 -6 L -10 -10 L -6 -10`}
          fill="none"
          stroke={HIGHLIGHT_COLOR}
          strokeWidth={2}
          strokeLinecap="square"
        />
        {/* Top-right bracket */}
        <path
          d={`M 6 -10 L 10 -10 L 10 -6`}
          fill="none"
          stroke={HIGHLIGHT_COLOR}
          strokeWidth={2}
          strokeLinecap="square"
        />
        {/* Bottom-left bracket */}
        <path
          d={`M -10 6 L -10 10 L -6 10`}
          fill="none"
          stroke={HIGHLIGHT_COLOR}
          strokeWidth={2}
          strokeLinecap="square"
        />
        {/* Bottom-right bracket */}
        <path
          d={`M 6 10 L 10 10 L 10 6`}
          fill="none"
          stroke={HIGHLIGHT_COLOR}
          strokeWidth={2}
          strokeLinecap="square"
        />
      </g>
    </g>
  );
}

export const JunctionSelectionHighlight = memo(JunctionSelectionHighlightComponent);
JunctionSelectionHighlight.displayName = "JunctionSelectionHighlight";
