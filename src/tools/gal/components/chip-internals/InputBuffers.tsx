'use client';

/**
 * Input Buffers Component
 * =======================
 *
 * Renders the input pin buffers on the left side of the chip internals view.
 * Shows labeled input pins with true and complement signals.
 */

import { memo, useCallback } from 'react';
import type {
  ChipInternalsLayout,
  InputColumnInfo,
  HoverTarget,
  DetailLevel,
} from '@/tools/gal/lib/chip-internals/chipInternalsTypes';

interface InputBuffersProps {
  layout: ChipInternalsLayout;
  inputColumns: InputColumnInfo[];
  onHover: (target: HoverTarget) => void;
  detailLevel: DetailLevel;
}

/**
 * Input buffers visualization component.
 */
export const InputBuffers = memo(function InputBuffers({
  layout,
  inputColumns,
  onHover,
  detailLevel,
}: InputBuffersProps) {
  const bufferWidth = layout.inputBufferWidth - 20;
  const bufferHeight = 18;

  /**
   * Handle input hover.
   */
  const createHoverHandler = useCallback(
    (input: InputColumnInfo) => () => {
      onHover({ type: 'input', info: input });
    },
    [onHover]
  );

  const handleMouseLeave = useCallback(() => {
    onHover(null);
  }, [onHover]);

  /**
   * Render a single input buffer.
   */
  const renderInputBuffer = (input: InputColumnInfo, index: number) => {
    const x = layout.inputBufferX;
    const y = layout.inputBufferY + index * layout.inputSpacing;
    const isFeedback = input.isFeedback;

    // Colors
    const inputColor = '#22c55e';      // green for regular inputs
    const feedbackColor = '#06b6d4';   // cyan for feedback
    const color = isFeedback ? feedbackColor : inputColor;

    // Connection line to AND array
    const lineStartX = x + bufferWidth;
    const lineEndX = layout.andArrayX;
    const lineY = y + bufferHeight / 2;

    return (
      <g
        key={`input-${input.pinNumber}`}
        onMouseEnter={createHoverHandler(input)}
        onMouseLeave={handleMouseLeave}
        className="cursor-pointer"
      >
        {/* Buffer box */}
        <rect
          x={x}
          y={y}
          width={bufferWidth}
          height={bufferHeight}
          fill="#1f2937"
          stroke={color}
          strokeWidth={1}
          rx={2}
        />

        {/* Pin number */}
        {detailLevel !== 'low' && (
          <text
            x={x + 5}
            y={y + bufferHeight / 2}
            fill="#6b7280"
            fontSize={7}
            dominantBaseline="middle"
          >
            {input.pinNumber}
          </text>
        )}

        {/* Pin name */}
        <text
          x={x + bufferWidth / 2}
          y={y + bufferHeight / 2}
          fill={color}
          fontSize={detailLevel === 'low' ? 8 : 10}
          fontFamily="monospace"
          textAnchor="middle"
          dominantBaseline="middle"
          fontWeight="bold"
        >
          {input.pinName}
        </text>

        {/* Feedback indicator */}
        {isFeedback && detailLevel === 'high' && (
          <text
            x={x + bufferWidth - 5}
            y={y + bufferHeight / 2}
            fill={feedbackColor}
            fontSize={6}
            textAnchor="end"
            dominantBaseline="middle"
          >
            FB
          </text>
        )}

        {/* Connection line to AND array */}
        {detailLevel !== 'low' && (
          <g>
            {/* Main line */}
            <line
              x1={lineStartX}
              y1={lineY}
              x2={lineEndX}
              y2={lineY}
              stroke={color}
              strokeWidth={1}
              strokeOpacity={0.5}
            />

            {/* Buffer triangle (inverter) */}
            <path
              d={`M ${lineStartX} ${lineY - 4}
                  L ${lineStartX + 8} ${lineY}
                  L ${lineStartX} ${lineY + 4}
                  Z`}
              fill="none"
              stroke={color}
              strokeWidth={1}
            />

            {/* Branch indicators for true and complement */}
            {detailLevel === 'high' && (
              <g>
                {/* True signal branch */}
                <circle
                  cx={lineStartX + 14}
                  cy={lineY - 2}
                  r={1.5}
                  fill={color}
                />
                <text
                  x={lineStartX + 20}
                  y={lineY - 2}
                  fill={color}
                  fontSize={6}
                  dominantBaseline="middle"
                >
                  {input.pinName}
                </text>

                {/* Complement signal branch (with inverter bubble) */}
                <circle
                  cx={lineStartX + 14}
                  cy={lineY + 4}
                  r={1.5}
                  fill="none"
                  stroke={color}
                  strokeWidth={1}
                />
                <text
                  x={lineStartX + 20}
                  y={lineY + 4}
                  fill="#9ca3af"
                  fontSize={6}
                  dominantBaseline="middle"
                >
                  /{input.pinName}
                </text>
              </g>
            )}
          </g>
        )}
      </g>
    );
  };

  /**
   * Render vertical signal lines connecting inputs to AND array columns.
   */
  const renderSignalLines = () => {
    if (detailLevel === 'low') return null;

    return inputColumns.map((input) => {
      const inputY = layout.inputBufferY + inputColumns.indexOf(input) * layout.inputSpacing + bufferHeight / 2;
      const trueColX = layout.andArrayX + input.trueColumn * layout.cellWidth + layout.cellWidth / 2;
      const compColX = layout.andArrayX + input.complementColumn * layout.cellWidth + layout.cellWidth / 2;

      const isFeedback = input.isFeedback;
      const color = isFeedback ? '#06b6d4' : '#22c55e';

      return (
        <g key={`signal-lines-${input.pinNumber}`}>
          {/* Horizontal line from input */}
          <line
            x1={layout.inputBufferX + bufferWidth + 30}
            y1={inputY}
            x2={trueColX}
            y2={inputY}
            stroke={color}
            strokeWidth={0.5}
            strokeOpacity={0.3}
          />

          {/* Down to column */}
          <line
            x1={trueColX}
            y1={inputY}
            x2={trueColX}
            y2={layout.andArrayY}
            stroke={color}
            strokeWidth={0.5}
            strokeOpacity={0.3}
          />

          {/* Complement column (just a visual indicator) */}
          <line
            x1={compColX}
            y1={inputY}
            x2={compColX}
            y2={layout.andArrayY}
            stroke="#6b7280"
            strokeWidth={0.5}
            strokeOpacity={0.2}
            strokeDasharray="2 2"
          />
        </g>
      );
    });
  };

  return (
    <g>
      {/* Input buffer background */}
      <rect
        x={layout.inputBufferX - 5}
        y={layout.inputBufferY - 10}
        width={layout.inputBufferWidth + 10}
        height={inputColumns.length * layout.inputSpacing + 20}
        fill="#0f0f1a"
        stroke="#374151"
        strokeWidth={1}
        rx={4}
      />

      {/* Signal routing lines */}
      {renderSignalLines()}

      {/* Input buffers */}
      {inputColumns.map((input, index) => renderInputBuffer(input, index))}
    </g>
  );
});

export default InputBuffers;
