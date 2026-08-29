'use client';

/**
 * Chip Visualizer Component
 * =========================
 *
 * SVG-based visualization of the GAL chip showing:
 * - DIP package outline
 * - Pin numbers and names
 * - Color-coded pin types
 * - Hover tooltips
 */

import { useMemo, useState } from 'react';
import type { GalType, PinInfo, OLMCConfig } from '@/tools/gal/lib/compiler/types';
import { getChipConfig } from '@/tools/gal/lib/compiler/constants';

interface ChipVisualizerProps {
  galType: GalType;
  pinInfo: PinInfo[];
  olmcConfigs: OLMCConfig[];
}

export function ChipVisualizer({
  galType,
  pinInfo,
  olmcConfigs,
}: ChipVisualizerProps) {
  const [hoveredPin, setHoveredPin] = useState<number | null>(null);
  const config = getChipConfig(galType);
  const numPins = config.numPins;
  const halfPins = numPins / 2;

  /**
   * Calculate SVG dimensions and positions.
   */
  const dimensions = useMemo(() => {
    const pinSpacing = 40;
    const pinWidth = 30;
    const pinHeight = 10;
    const chipWidth = 200;
    const chipHeight = (halfPins - 1) * pinSpacing + 60;
    const notchRadius = 15;

    const svgWidth = chipWidth + pinWidth * 2 + 200; // Extra space for labels
    const svgHeight = chipHeight + 80;
    const chipX = (svgWidth - chipWidth) / 2;
    const chipY = 40;

    return {
      pinSpacing,
      pinWidth,
      pinHeight,
      chipWidth,
      chipHeight,
      notchRadius,
      svgWidth,
      svgHeight,
      chipX,
      chipY,
    };
  }, [halfPins]);

  /**
   * Get pin color based on type.
   */
  const getPinColor = (type: PinInfo['type']): string => {
    switch (type) {
      case 'INPUT':
        return '#22c55e'; // green
      case 'OUTPUT':
        return '#3b82f6'; // blue
      case 'CLOCK':
        return '#a855f7'; // purple
      case 'OE':
        return '#06b6d4'; // cyan
      case 'GND':
        return '#111827'; // dark gray
      case 'VCC':
        return '#dc2626'; // red
      case 'NC':
        return '#4b5563'; // gray
      default:
        return '#6b7280';
    }
  };

  /**
   * Get OLMC info for a pin.
   */
  const getOlmcInfo = (pin: PinInfo): string | null => {
    if (pin.olmcIndex === undefined) return null;
    const olmc = olmcConfigs[pin.olmcIndex];
    if (!olmc) return null;

    const parts = [
      `OLMC ${pin.olmcIndex}`,
      `Type: ${olmc.pinType}`,
      `Active: ${olmc.active}`,
    ];

    if (olmc.triCon !== 'NONE') {
      parts.push(`Tristate: ${olmc.triCon}`);
    }
    if (olmc.hasFeedback) {
      parts.push('Has feedback');
    }

    return parts.join('\n');
  };

  /**
   * Render a single pin.
   */
  const renderPin = (pin: PinInfo, side: 'left' | 'right', index: number) => {
    const { pinSpacing, pinWidth, pinHeight, chipX, chipY, chipWidth } = dimensions;
    const isLeft = side === 'left';

    const pinY = chipY + 30 + index * pinSpacing;
    const pinX = isLeft ? chipX - pinWidth : chipX + chipWidth;

    const labelX = isLeft ? pinX - 10 : pinX + pinWidth + 10;
    const textAnchor = isLeft ? 'end' : 'start';

    const pinNumber = isLeft ? index + 1 : numPins - index;
    const currentPin = pinInfo.find((p) => p.number === pinNumber) || pin;

    const isHovered = hoveredPin === pinNumber;
    const color = getPinColor(currentPin.type);

    return (
      <g
        key={pinNumber}
        onMouseEnter={() => setHoveredPin(pinNumber)}
        onMouseLeave={() => setHoveredPin(null)}
        className="cursor-pointer"
      >
        {/* Pin rectangle */}
        <rect
          x={pinX}
          y={pinY - pinHeight / 2}
          width={pinWidth}
          height={pinHeight}
          fill={color}
          stroke={isHovered ? '#fff' : '#374151'}
          strokeWidth={isHovered ? 2 : 1}
          rx={2}
        />

        {/* Pin number (inside chip) */}
        <text
          x={isLeft ? chipX + 8 : chipX + chipWidth - 8}
          y={pinY}
          fill="#9ca3af"
          fontSize={10}
          textAnchor={isLeft ? 'start' : 'end'}
          dominantBaseline="middle"
        >
          {pinNumber}
        </text>

        {/* Pin name (outside) */}
        <text
          x={labelX}
          y={pinY}
          fill={isHovered ? '#fff' : '#d1d5db'}
          fontSize={11}
          fontFamily="monospace"
          textAnchor={textAnchor}
          dominantBaseline="middle"
          fontWeight={isHovered ? 'bold' : 'normal'}
        >
          {currentPin.isNegated && '/'}
          {currentPin.name}
        </text>
      </g>
    );
  };

  /**
   * Get the hovered pin info.
   */
  const hoveredPinInfo = hoveredPin !== null
    ? pinInfo.find((p) => p.number === hoveredPin)
    : null;

  return (
    <div className="h-full overflow-auto p-4 bg-retro-navy/50 flex flex-col items-center">
      {/* Legend */}
      <div className="flex gap-4 mb-4 text-xs">
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 rounded" style={{ backgroundColor: '#22c55e' }} />
          <span className="text-text-muted">Input</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 rounded" style={{ backgroundColor: '#3b82f6' }} />
          <span className="text-text-muted">Output</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 rounded" style={{ backgroundColor: '#a855f7' }} />
          <span className="text-text-muted">Clock</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 rounded" style={{ backgroundColor: '#dc2626' }} />
          <span className="text-text-muted">VCC</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 rounded" style={{ backgroundColor: '#111827', border: '1px solid #374151' }} />
          <span className="text-text-muted">GND</span>
        </div>
      </div>

      {/* Chip diagram */}
      <svg
        width={dimensions.svgWidth}
        height={dimensions.svgHeight}
        className="bg-retro-dark rounded-lg"
      >
        {/* Chip body */}
        <rect
          x={dimensions.chipX}
          y={dimensions.chipY}
          width={dimensions.chipWidth}
          height={dimensions.chipHeight}
          fill="#1f2937"
          stroke="#4b5563"
          strokeWidth={2}
          rx={4}
        />

        {/* Notch (pin 1 indicator) */}
        <path
          d={`M ${dimensions.chipX + dimensions.chipWidth / 2 - dimensions.notchRadius} ${dimensions.chipY}
              A ${dimensions.notchRadius} ${dimensions.notchRadius} 0 0 1 ${dimensions.chipX + dimensions.chipWidth / 2 + dimensions.notchRadius} ${dimensions.chipY}`}
          fill="#111827"
          stroke="#4b5563"
          strokeWidth={2}
        />

        {/* Chip label */}
        <text
          x={dimensions.chipX + dimensions.chipWidth / 2}
          y={dimensions.chipY + dimensions.chipHeight / 2}
          fill="#6b7280"
          fontSize={14}
          fontWeight="bold"
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {galType}
        </text>

        {/* Left pins (1 to halfPins) */}
        {Array.from({ length: halfPins }).map((_, i) => {
          const pin = pinInfo.find((p) => p.number === i + 1);
          return renderPin(
            pin || { number: i + 1, name: 'NC', type: 'NC', isNegated: false },
            'left',
            i
          );
        })}

        {/* Right pins (numPins down to halfPins+1) */}
        {Array.from({ length: halfPins }).map((_, i) => {
          const pinNum = numPins - i;
          const pin = pinInfo.find((p) => p.number === pinNum);
          return renderPin(
            pin || { number: pinNum, name: 'NC', type: 'NC', isNegated: false },
            'right',
            i
          );
        })}
      </svg>

      {/* Hover tooltip */}
      {hoveredPinInfo && (
        <div className="mt-4 p-3 bg-retro-navy rounded-lg text-sm">
          <div className="font-semibold text-text-primary mb-1">
            Pin {hoveredPinInfo.number}: {hoveredPinInfo.isNegated && '/'}{hoveredPinInfo.name}
          </div>
          <div className="text-text-muted">
            Type: {hoveredPinInfo.type}
          </div>
          {hoveredPinInfo.olmcIndex !== undefined && (
            <div className="text-text-muted whitespace-pre-wrap mt-1 text-xs">
              {getOlmcInfo(hoveredPinInfo)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ChipVisualizer;
