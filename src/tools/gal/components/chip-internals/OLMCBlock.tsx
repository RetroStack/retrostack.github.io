'use client';

/**
 * OLMC Block Component
 * ====================
 *
 * Renders a single Output Logic Macro Cell with detailed internal structure:
 * - Input from OR gate (sum of products)
 * - XOR gate for programmable polarity
 * - Multiplexer for registered/combinational selection
 * - D Flip-flop for registered outputs
 * - Tristate output buffer
 * - Feedback path
 */

import { memo, useCallback } from 'react';
import type {
  ChipInternalsLayout,
  OLMCDisplayInfo,
  HoverTarget,
  DetailLevel,
} from '@/tools/gal/lib/chip-internals/chipInternalsTypes';

interface OLMCBlockProps {
  layout: ChipInternalsLayout;
  olmcInfo: OLMCDisplayInfo;
  onHover: (target: HoverTarget) => void;
  detailLevel: DetailLevel;
}

/**
 * XOR gate symbol for polarity control.
 */
const XORGate = memo(function XORGate({
  x,
  y,
  size,
  isActiveHigh,
}: {
  x: number;
  y: number;
  size: number;
  isActiveHigh: boolean;
}) {
  const color = isActiveHigh ? '#22c55e' : '#f97316';

  return (
    <g>
      <circle
        cx={x + size / 2}
        cy={y + size / 2}
        r={size / 2}
        fill="transparent"
        stroke={color}
        strokeWidth={1.5}
      />
      {/* XOR symbol (=1) */}
      <text
        x={x + size / 2}
        y={y + size / 2}
        fill={color}
        fontSize={size * 0.4}
        textAnchor="middle"
        dominantBaseline="middle"
        fontWeight="bold"
      >
        =1
      </text>
      {/* Polarity indicator */}
      <text
        x={x + size / 2}
        y={y + size + 8}
        fill={color}
        fontSize={7}
        textAnchor="middle"
      >
        {isActiveHigh ? 'H' : 'L'}
      </text>
    </g>
  );
});

/**
 * D Flip-flop symbol.
 */
const DFlipFlop = memo(function DFlipFlop({
  x,
  y,
  width,
  height,
  isActive,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  isActive: boolean;
}) {
  const color = isActive ? '#a855f7' : '#4b5563';

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={isActive ? 'rgba(168, 85, 247, 0.15)' : 'transparent'}
        stroke={color}
        strokeWidth={1.5}
      />
      {/* D input label */}
      <text
        x={x + 4}
        y={y + height * 0.3}
        fill={color}
        fontSize={8}
        fontWeight="bold"
      >
        D
      </text>
      {/* Q output label */}
      <text
        x={x + width - 4}
        y={y + height * 0.3}
        fill={color}
        fontSize={8}
        fontWeight="bold"
        textAnchor="end"
      >
        Q
      </text>
      {/* Clock symbol (triangle) */}
      <path
        d={`M ${x} ${y + height * 0.7}
            L ${x + 6} ${y + height * 0.85}
            L ${x} ${y + height}`}
        fill="none"
        stroke={color}
        strokeWidth={1}
      />
      {/* CLK label */}
      <text
        x={x + 10}
        y={y + height * 0.85}
        fill={color}
        fontSize={6}
      >
        CLK
      </text>
    </g>
  );
});

/**
 * Tristate buffer symbol.
 */
const TristateBuffer = memo(function TristateBuffer({
  x,
  y,
  width,
  height,
  isActive,
  hasEnable,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  isActive: boolean;
  hasEnable: boolean;
}) {
  const color = isActive ? '#06b6d4' : '#4b5563';

  return (
    <g>
      {/* Triangle buffer shape */}
      <path
        d={`M ${x} ${y}
            L ${x + width} ${y + height / 2}
            L ${x} ${y + height}
            Z`}
        fill={isActive ? 'rgba(6, 182, 212, 0.15)' : 'transparent'}
        stroke={color}
        strokeWidth={1.5}
      />
      {/* Enable input (if tristate) */}
      {hasEnable && (
        <>
          <line
            x1={x + width / 2}
            y1={y - 8}
            x2={x + width / 2}
            y2={y + 4}
            stroke={color}
            strokeWidth={1}
          />
          <text
            x={x + width / 2}
            y={y - 10}
            fill={color}
            fontSize={6}
            textAnchor="middle"
          >
            EN
          </text>
        </>
      )}
    </g>
  );
});

export const OLMCBlock = memo(function OLMCBlock({
  layout,
  olmcInfo,
  onHover,
  detailLevel,
}: OLMCBlockProps) {
  // Position OLMC at the center of its product term rows (aligned with OR gate output)
  const x = layout.olmcAreaX;
  const width = layout.olmcBlockWidth;

  // Calculate Y position based on product term rows
  const startY = layout.andArrayY + olmcInfo.startRow * layout.cellHeight;
  const endY = layout.andArrayY + (olmcInfo.startRow + olmcInfo.numProductTerms) * layout.cellHeight;
  const centerY = (startY + endY) / 2;

  // OLMC height is based on its product term span, capped for readability
  const rowSpan = olmcInfo.numProductTerms * layout.cellHeight;
  const height = Math.min(rowSpan - 4, 50); // Cap at 50px for readability
  const y = centerY - height / 2;

  const { config } = olmcInfo;
  const isActive = config.pinType !== 'NOTUSED' && config.pinType !== 'INPUT';
  const isRegistered = config.pinType === 'REGOUT';
  const isTristate = config.pinType === 'TRIOUT';
  const isActiveHigh = config.active === 'HIGH';

  const handleMouseEnter = useCallback(() => {
    onHover({ type: 'olmc', info: olmcInfo });
  }, [onHover, olmcInfo]);

  const handleMouseLeave = useCallback(() => {
    onHover(null);
  }, [onHover]);

  // Get color based on OLMC type
  const getColor = () => {
    if (!isActive) return '#4b5563';
    if (isRegistered) return '#a855f7';
    if (isTristate) return '#06b6d4';
    return '#3b82f6';
  };

  const color = getColor();

  // Low detail: simplified block
  if (detailLevel === 'low') {
    return (
      <g
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="cursor-pointer"
      >
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          fill={isActive ? 'rgba(59, 130, 246, 0.1)' : '#1f2937'}
          stroke={color}
          strokeWidth={1}
          rx={4}
        />
        <text
          x={x + width / 2}
          y={y + height / 2}
          fill={color}
          fontSize={10}
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {olmcInfo.pinName}
        </text>
      </g>
    );
  }

  // Internal element positions (centerY already calculated above based on product term rows)
  const inputX = x + 5;
  const xorX = x + 25;
  const xorSize = Math.min(16, height * 0.4);
  const ffX = x + 55;
  const ffWidth = 35;
  const ffHeight = Math.min(30, height * 0.7);
  const bufferX = x + 105;
  const bufferWidth = 20;
  const bufferHeight = Math.min(20, height * 0.5);
  const outputX = x + width - 10;

  return (
    <g
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="cursor-pointer"
    >
      {/* Background */}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill="#1a1a2e"
        stroke={color}
        strokeWidth={isActive ? 1.5 : 1}
        rx={4}
      />

      {/* OLMC header */}
      <rect
        x={x}
        y={y}
        width={width}
        height={14}
        fill={color}
        fillOpacity={0.2}
        rx={4}
      />
      <text
        x={x + 5}
        y={y + 10}
        fill={color}
        fontSize={9}
        fontWeight="bold"
      >
        OLMC {olmcInfo.index}
      </text>
      <text
        x={x + width - 5}
        y={y + 10}
        fill="#9ca3af"
        fontSize={8}
        textAnchor="end"
      >
        Pin {olmcInfo.pinNumber}: {olmcInfo.pinName}
      </text>

      {isActive && detailLevel === 'high' && (
        <g>
          {/* Input line from OR gate */}
          <line
            x1={inputX}
            y1={centerY}
            x2={xorX}
            y2={centerY}
            stroke="#eab308"
            strokeWidth={1.5}
          />
          <text
            x={inputX}
            y={centerY - 8}
            fill="#9ca3af"
            fontSize={6}
          >
            SUM
          </text>

          {/* XOR gate for polarity */}
          <XORGate
            x={xorX}
            y={centerY - xorSize / 2}
            size={xorSize}
            isActiveHigh={isActiveHigh}
          />

          {/* Line from XOR to mux/FF */}
          <line
            x1={xorX + xorSize}
            y1={centerY}
            x2={isRegistered ? ffX : bufferX}
            y2={centerY}
            stroke={color}
            strokeWidth={1.5}
          />

          {/* D Flip-flop (for registered outputs) */}
          {isRegistered && (
            <>
              <DFlipFlop
                x={ffX}
                y={centerY - ffHeight / 2}
                width={ffWidth}
                height={ffHeight}
                isActive={true}
              />
              {/* Line from FF to buffer */}
              <line
                x1={ffX + ffWidth}
                y1={centerY}
                x2={bufferX}
                y2={centerY}
                stroke="#a855f7"
                strokeWidth={1.5}
              />
            </>
          )}

          {/* Tristate output buffer */}
          <TristateBuffer
            x={bufferX}
            y={centerY - bufferHeight / 2}
            width={bufferWidth}
            height={bufferHeight}
            isActive={isActive}
            hasEnable={isTristate || config.triCon === 'DEFINED'}
          />

          {/* Output line */}
          <line
            x1={bufferX + bufferWidth}
            y1={centerY}
            x2={outputX}
            y2={centerY}
            stroke={color}
            strokeWidth={2}
          />

          {/* Output arrow */}
          <path
            d={`M ${outputX - 5} ${centerY - 4}
                L ${outputX} ${centerY}
                L ${outputX - 5} ${centerY + 4}`}
            fill="none"
            stroke={color}
            strokeWidth={2}
          />

          {/* Feedback path indicator */}
          {config.hasFeedback && (
            <g>
              <path
                d={`M ${bufferX + bufferWidth / 2} ${centerY + bufferHeight / 2}
                    L ${bufferX + bufferWidth / 2} ${y + height - 5}
                    L ${x + 15} ${y + height - 5}`}
                fill="none"
                stroke="#22c55e"
                strokeWidth={1}
                strokeDasharray="3 2"
              />
              <text
                x={x + 18}
                y={y + height - 2}
                fill="#22c55e"
                fontSize={6}
              >
                FB→
              </text>
            </g>
          )}
        </g>
      )}

      {/* Medium detail: simplified schematic */}
      {isActive && detailLevel === 'medium' && (
        <g>
          <line
            x1={inputX}
            y1={centerY}
            x2={outputX}
            y2={centerY}
            stroke={color}
            strokeWidth={1.5}
          />

          {/* Type indicator */}
          <rect
            x={x + width / 2 - 20}
            y={centerY - 10}
            width={40}
            height={20}
            fill="transparent"
            stroke={color}
            strokeWidth={1}
            rx={2}
          />
          <text
            x={x + width / 2}
            y={centerY}
            fill={color}
            fontSize={9}
            textAnchor="middle"
            dominantBaseline="middle"
            fontWeight="bold"
          >
            {isRegistered ? 'REG' : isTristate ? 'TRI' : 'COM'}
          </text>

          {/* Polarity indicator */}
          <circle
            cx={x + 30}
            cy={centerY}
            r={6}
            fill="transparent"
            stroke={isActiveHigh ? '#22c55e' : '#f97316'}
            strokeWidth={1}
          />
          <text
            x={x + 30}
            y={centerY}
            fill={isActiveHigh ? '#22c55e' : '#f97316'}
            fontSize={7}
            textAnchor="middle"
            dominantBaseline="middle"
          >
            {isActiveHigh ? 'H' : 'L'}
          </text>
        </g>
      )}

      {/* Inactive indicator */}
      {!isActive && (
        <text
          x={x + width / 2}
          y={centerY}
          fill="#4b5563"
          fontSize={10}
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {config.pinType === 'INPUT' ? '← INPUT' : '— NC —'}
        </text>
      )}

      {/* Type badge */}
      <rect
        x={x + width - 35}
        y={y + height - 16}
        width={30}
        height={12}
        fill={color}
        fillOpacity={0.3}
        rx={2}
      />
      <text
        x={x + width - 20}
        y={y + height - 7}
        fill={color}
        fontSize={7}
        textAnchor="middle"
      >
        {config.pinType === 'REGOUT' ? 'REG' :
         config.pinType === 'TRIOUT' ? 'TRI' :
         config.pinType === 'COMOUT' ? 'COM' :
         config.pinType === 'INPUT' ? 'IN' : 'NC'}
      </text>
    </g>
  );
});

export default OLMCBlock;
