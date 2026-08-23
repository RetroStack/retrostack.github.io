'use client';

/**
 * Chip Package Component
 * ======================
 *
 * Renders the DIP package outline matching actual GAL IC pinout:
 * - Left side: Pin 1 (CLK/Input) down to Pin 10/12 (GND)
 * - Right side: Pin 20/24 (VCC) down to Pin 11/13 (outputs/OE)
 */

import { memo } from 'react';
import type { GalType, PinInfo } from '@/tools/gal/lib/compiler/types';
import type {
  ChipInternalsLayout,
  InputColumnInfo,
  OLMCDisplayInfo,
  DetailLevel,
} from '@/tools/gal/lib/chip-internals/chipInternalsTypes';

interface ChipPackageProps {
  layout: ChipInternalsLayout;
  galType: GalType;
  pinInfo: PinInfo[];
  inputColumns: InputColumnInfo[];
  olmcDisplayInfos: OLMCDisplayInfo[];
  detailLevel: DetailLevel;
}

const PIN_COLORS: Record<PinInfo['type'], string> = {
  INPUT: '#22c55e',
  OUTPUT: '#3b82f6',
  CLOCK: '#a855f7',
  OE: '#06b6d4',
  GND: '#374151',
  VCC: '#dc2626',
  NC: '#4b5563',
};

export const ChipPackage = memo(function ChipPackage({
  layout,
  galType,
  pinInfo,
  inputColumns,
  olmcDisplayInfos,
  detailLevel,
}: ChipPackageProps) {
  const {
    leftPinX,
    rightPinX,
    pinWidth,
    pinHeight,
    pinSpacing,
    halfPins,
    chipBodyLeft,
    chipBodyRight,
    chipBodyTop,
    chipBodyBottom,
    inputBufferX,
    andArrayX,
    andArrayY,
    andArrayHeight,
    cellHeight,
    olmcAreaX,
    olmcBlockWidth,
    firstPinY,
  } = layout;

  const chipBodyHeight = chipBodyBottom - chipBodyTop;

  /**
   * Get pin info by number.
   */
  const getPin = (num: number): PinInfo | undefined => {
    return pinInfo.find(p => p.number === num);
  };

  /**
   * Calculate Y position for a pin based on its index on that side.
   * Pins are equally spaced on both left and right sides.
   */
  const getPinY = (index: number): number => {
    return firstPinY + index * pinSpacing;
  };

  /**
   * Render the chip body outline.
   */
  const renderChipBody = () => {
    const notchRadius = 12;
    const centerX = (chipBodyLeft + chipBodyRight) / 2;

    return (
      <g>
        {/* Main chip outline */}
        <rect
          x={chipBodyLeft}
          y={chipBodyTop}
          width={chipBodyRight - chipBodyLeft}
          height={chipBodyHeight}
          fill="#1a1a2e"
          stroke="#4b5563"
          strokeWidth={2}
          rx={4}
        />

        {/* Pin 1 notch at top */}
        <path
          d={`M ${centerX - notchRadius} ${chipBodyTop}
              A ${notchRadius} ${notchRadius} 0 0 1 ${centerX + notchRadius} ${chipBodyTop}`}
          fill="#0a0a14"
          stroke="#4b5563"
          strokeWidth={2}
        />

        {/* Chip label */}
        <text
          x={centerX}
          y={chipBodyTop + 18}
          fill="#6b7280"
          fontSize={11}
          fontWeight="bold"
          textAnchor="middle"
        >
          {galType}
        </text>
      </g>
    );
  };

  /**
   * Render a single pin.
   */
  const renderPin = (
    pinNum: number,
    side: 'left' | 'right',
    index: number
  ) => {
    const pin = getPin(pinNum);
    const isLeft = side === 'left';
    const pinY = getPinY(index);
    const x = isLeft ? leftPinX : rightPinX;
    const color = pin ? PIN_COLORS[pin.type] : '#4b5563';

    return (
      <g key={`pin-${pinNum}`}>
        {/* Pin rectangle */}
        <rect
          x={x}
          y={pinY - pinHeight / 2}
          width={pinWidth}
          height={pinHeight}
          fill={color}
          stroke="#111"
          strokeWidth={1}
          rx={2}
        />

        {/* Pin number */}
        <text
          x={x + pinWidth / 2}
          y={pinY}
          fill="#fff"
          fontSize={9}
          fontWeight="bold"
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {pinNum}
        </text>

        {/* Pin name label (outside the pin) */}
        {detailLevel !== 'low' && pin && (
          <text
            x={isLeft ? x - 5 : x + pinWidth + 5}
            y={pinY}
            fill={color}
            fontSize={8}
            fontFamily="monospace"
            textAnchor={isLeft ? 'end' : 'start'}
            dominantBaseline="middle"
          >
            {pin.isNegated ? '/' : ''}{pin.name}
          </text>
        )}
      </g>
    );
  };

  /**
   * Render connections from left pins to input buffers.
   */
  const renderLeftPinConnections = () => {
    if (detailLevel === 'low') return null;

    return Array.from({ length: halfPins }).map((_, i) => {
      const pinNum = i + 1;
      const pin = getPin(pinNum);
      if (!pin) return null;

      // Only draw connections for INPUT, CLOCK pins
      if (pin.type !== 'INPUT' && pin.type !== 'CLOCK') return null;

      const pinY = getPinY(i);
      const color = PIN_COLORS[pin.type];

      // Find the input column for this pin
      const inputCol = inputColumns.find(ic => ic.pinNumber === pinNum);
      if (!inputCol) return null;

      // Route to the column position in the AND array
      const targetX = andArrayX + inputCol.trueColumn * layout.cellWidth + layout.cellWidth / 2;

      return (
        <g key={`left-conn-${pinNum}`}>
          {/* Horizontal line from pin to buffer area */}
          <line
            x1={leftPinX + pinWidth}
            y1={pinY}
            x2={inputBufferX + layout.inputBufferWidth}
            y2={pinY}
            stroke={color}
            strokeWidth={1}
            strokeOpacity={0.6}
          />

          {/* Buffer symbol */}
          <path
            d={`M ${inputBufferX + layout.inputBufferWidth - 15} ${pinY - 5}
                L ${inputBufferX + layout.inputBufferWidth - 5} ${pinY}
                L ${inputBufferX + layout.inputBufferWidth - 15} ${pinY + 5}
                Z`}
            fill="none"
            stroke={color}
            strokeWidth={1}
          />

          {/* Vertical line down to array */}
          <path
            d={`M ${inputBufferX + layout.inputBufferWidth} ${pinY}
                L ${targetX} ${pinY}
                L ${targetX} ${andArrayY}`}
            fill="none"
            stroke={color}
            strokeWidth={0.5}
            strokeOpacity={0.4}
          />
        </g>
      );
    });
  };

  /**
   * Render connections from OLMCs to right pins.
   */
  const renderRightPinConnections = () => {
    if (detailLevel === 'low') return null;

    return olmcDisplayInfos.map((olmc) => {
      const pin = getPin(olmc.pinNumber);
      if (!pin || pin.type !== 'OUTPUT') return null;

      // Find the index on the right side
      const rightPinIndex = layout.numPins - olmc.pinNumber;
      const pinY = getPinY(rightPinIndex);

      // OLMC Y position (aligned with its product term rows)
      const olmcCenterY = andArrayY + (olmc.startRow + olmc.numProductTerms / 2) * cellHeight;

      const color = olmc.hasActiveOutput ? '#3b82f6' : '#4b5563';

      return (
        <g key={`right-conn-${olmc.pinNumber}`}>
          {/* Line from OLMC to pin */}
          <path
            d={`M ${olmcAreaX + olmcBlockWidth} ${olmcCenterY}
                L ${olmcAreaX + olmcBlockWidth + 10} ${olmcCenterY}
                L ${rightPinX - 10} ${pinY}
                L ${rightPinX} ${pinY}`}
            fill="none"
            stroke={color}
            strokeWidth={olmc.hasActiveOutput ? 1.5 : 1}
            strokeOpacity={0.7}
          />
        </g>
      );
    });
  };

  /**
   * Render feedback paths from outputs back to input columns.
   */
  const renderFeedbackPaths = () => {
    if (detailLevel !== 'high') return null;

    return olmcDisplayInfos.map((olmc) => {
      if (!olmc.config.hasFeedback) return null;

      // Find the input column that corresponds to this OLMC's feedback
      const feedbackCol = inputColumns.find(ic => ic.pinNumber === olmc.pinNumber);
      if (!feedbackCol) return null;

      const olmcCenterY = andArrayY + (olmc.startRow + olmc.numProductTerms / 2) * cellHeight;
      const targetX = andArrayX + feedbackCol.trueColumn * layout.cellWidth + layout.cellWidth / 2;

      return (
        <g key={`feedback-${olmc.pinNumber}`}>
          <path
            d={`M ${olmcAreaX + olmcBlockWidth - 20} ${olmcCenterY + 15}
                L ${olmcAreaX + olmcBlockWidth - 20} ${andArrayY + andArrayHeight + 15}
                L ${targetX} ${andArrayY + andArrayHeight + 15}
                L ${targetX} ${andArrayY + andArrayHeight}`}
            fill="none"
            stroke="#22c55e"
            strokeWidth={1}
            strokeDasharray="4 2"
            strokeOpacity={0.6}
          />
        </g>
      );
    });
  };

  return (
    <g>
      {/* Chip body */}
      {renderChipBody()}

      {/* Left side pins (1 to halfPins) */}
      {Array.from({ length: halfPins }).map((_, i) =>
        renderPin(i + 1, 'left', i)
      )}

      {/* Right side pins (numPins down to halfPins+1) */}
      {Array.from({ length: halfPins }).map((_, i) =>
        renderPin(layout.numPins - i, 'right', i)
      )}

      {/* Left pin connections */}
      {renderLeftPinConnections()}

      {/* Right pin connections */}
      {renderRightPinConnections()}

      {/* Feedback paths */}
      {renderFeedbackPaths()}
    </g>
  );
});

export default ChipPackage;
