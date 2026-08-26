'use client';

/**
 * AND Array Component
 * ===================
 *
 * Renders the programmable AND-OR array with:
 * - Fuse matrix grid
 * - AND gates at row ends
 * - OR gates collecting product terms per OLMC
 * - Direct horizontal connections to OLMCs (no crossing)
 */

import { memo, useCallback, useMemo, type ReactElement } from 'react';
import type { JedecData } from '@/tools/gal/lib/compiler/types';
import type {
  ChipInternalsLayout,
  InputColumnInfo,
  OLMCDisplayInfo,
  HoverTarget,
  DetailLevel,
  FuseCellInfo,
  ProductTermInfo,
} from '@/tools/gal/lib/chip-internals/chipInternalsTypes';
import { getSignalName } from '@/tools/gal/lib/chip-internals/layoutCalculator';
import { FuseCell } from './FuseCell';

interface ANDArrayProps {
  layout: ChipInternalsLayout;
  jedec: JedecData;
  inputColumns: InputColumnInfo[];
  olmcDisplayInfos: OLMCDisplayInfo[];
  /** Traced Boolean expression per active fuse-matrix row, for tooltips */
  termExpressions?: Map<number, string>;
  onHover: (target: HoverTarget) => void;
  detailLevel: DetailLevel;
}

export const ANDArray = memo(function ANDArray({
  layout,
  jedec,
  inputColumns,
  olmcDisplayInfos,
  termExpressions,
  onHover,
  detailLevel,
}: ANDArrayProps) {
  const {
    andArrayX,
    andArrayY,
    andArrayWidth,
    andArrayHeight,
    cellWidth,
    cellHeight,
    numColumns,
    numRows,
    andGateWidth,
    orGateX,
    orGateWidth,
    olmcAreaX,
  } = layout;

  const getFuseState = useCallback(
    (row: number, col: number): 'intact' | 'blown' => {
      const fuseIndex = row * numColumns + col;
      if (fuseIndex >= 0 && fuseIndex < jedec.fuseMatrix.length) {
        // 0 is intact, 1 is blown. See fusePathTracer.ts.
        return jedec.fuseMatrix[fuseIndex] === 0 ? 'intact' : 'blown';
      }
      return 'blown';
    },
    [jedec.fuseMatrix, numColumns]
  );

  const getFuseIndex = useCallback(
    (row: number, col: number): number => row * numColumns + col,
    [numColumns]
  );

  /**
   * Build product term info.
   */
  const productTermInfos = useMemo(() => {
    const terms: ProductTermInfo[] = [];

    for (const olmc of olmcDisplayInfos) {
      for (let termIdx = 0; termIdx < olmc.numProductTerms; termIdx++) {
        const globalRow = olmc.startRow + termIdx;

        let hasBlownFuse = false;
        let hasIntactFuse = false;

        for (let col = 0; col < numColumns; col++) {
          const state = getFuseState(globalRow, col);
          if (state === 'intact') hasIntactFuse = true;
          else hasBlownFuse = true;
        }

        // Active if some fuses are blown (programmed) but not all
        const isActive = hasBlownFuse && hasIntactFuse;

        terms.push({
          olmcIndex: olmc.index,
          termIndex: termIdx,
          globalRow,
          numFuses: numColumns,
          isActive,
          booleanExpression: termExpressions?.get(globalRow),
        });
      }
    }

    return terms;
  }, [olmcDisplayInfos, numColumns, getFuseState, termExpressions]);

  const createFuseHoverHandler = useCallback(
    (row: number, col: number) => {
      const fuseIndex = getFuseIndex(row, col);
      const state = getFuseState(row, col);
      const { name, isComplement } = getSignalName(col, inputColumns);

      const info: FuseCellInfo = {
        row,
        column: col,
        state,
        fuseIndex,
        signalName: name,
        isComplement,
      };

      return () => onHover({ type: 'fuse', info });
    },
    [getFuseIndex, getFuseState, inputColumns, onHover]
  );

  const createTermHoverHandler = useCallback(
    (termInfo: ProductTermInfo) => () => onHover({ type: 'productTerm', info: termInfo }),
    [onHover]
  );

  const handleMouseLeave = useCallback(() => onHover(null), [onHover]);

  /**
   * Render vertical input signal lines.
   */
  const renderInputLines = () => {
    if (detailLevel === 'low') return null;

    return inputColumns.map((input) => {
      const trueX = andArrayX + input.trueColumn * cellWidth + cellWidth / 2;
      const compX = andArrayX + input.complementColumn * cellWidth + cellWidth / 2;
      const color = input.isFeedback ? '#06b6d4' : '#22c55e';

      return (
        <g key={`input-line-${input.pinNumber}`}>
          {/* True signal line */}
          <line
            x1={trueX}
            y1={andArrayY}
            x2={trueX}
            y2={andArrayY + andArrayHeight}
            stroke={color}
            strokeWidth={0.5}
            strokeOpacity={0.5}
          />
          {/* Complement line */}
          <line
            x1={compX}
            y1={andArrayY}
            x2={compX}
            y2={andArrayY + andArrayHeight}
            stroke={color}
            strokeWidth={0.5}
            strokeOpacity={0.3}
          />

          {/* Labels at top */}
          {detailLevel === 'high' && (
            <>
              <text
                x={trueX}
                y={andArrayY - 4}
                fill={color}
                fontSize={5}
                textAnchor="middle"
              >
                {input.pinName}
              </text>
              <text
                x={compX}
                y={andArrayY - 4}
                fill="#6b7280"
                fontSize={5}
                textAnchor="middle"
              >
                /{input.pinName}
              </text>
            </>
          )}
        </g>
      );
    });
  };

  /**
   * Render product term rows with AND gates.
   */
  const renderProductTerms = () => {
    return productTermInfos.map((term) => {
      const rowY = andArrayY + term.globalRow * cellHeight;
      const centerY = rowY + cellHeight / 2;
      const andGateX = andArrayX + andArrayWidth;

      const color = term.isActive ? '#3b82f6' : '#374151';
      const opacity = term.isActive ? 1 : 0.3;

      return (
        <g
          key={`pt-${term.globalRow}`}
          onMouseEnter={createTermHoverHandler(term)}
          onMouseLeave={handleMouseLeave}
          className="cursor-pointer"
        >
          {/* Horizontal product term line */}
          <line
            x1={andArrayX}
            y1={centerY}
            x2={andGateX}
            y2={centerY}
            stroke={color}
            strokeWidth={term.isActive ? 1 : 0.5}
            strokeOpacity={opacity}
          />

          {/* AND gate symbol */}
          {detailLevel !== 'low' && (
            <g transform={`translate(${andGateX + 2}, ${centerY - 3})`}>
              <path
                d="M 0 0 L 0 6 L 8 6 A 3 3 0 0 0 8 0 Z"
                fill={term.isActive ? 'rgba(59, 130, 246, 0.2)' : 'transparent'}
                stroke={color}
                strokeWidth={0.8}
              />
            </g>
          )}

          {/* Line from AND gate to OR collection point */}
          {term.isActive && (
            <line
              x1={andGateX + andGateWidth}
              y1={centerY}
              x2={orGateX}
              y2={centerY}
              stroke="#3b82f6"
              strokeWidth={0.8}
            />
          )}
        </g>
      );
    });
  };

  /**
   * Render OR gates and their connections to OLMCs.
   * Each OLMC's OR gate is positioned at the center of its product term rows.
   */
  const renderORGates = () => {
    if (detailLevel === 'low') return null;

    return olmcDisplayInfos.map((olmc) => {
      const startY = andArrayY + olmc.startRow * cellHeight;
      const endY = andArrayY + (olmc.startRow + olmc.numProductTerms) * cellHeight;
      const centerY = (startY + endY) / 2;
      const gateHeight = Math.min(endY - startY - 4, 24);

      const activeTermCount = productTermInfos.filter(
        t => t.olmcIndex === olmc.index && t.isActive
      ).length;

      const isActive = activeTermCount > 0;
      const color = isActive ? '#eab308' : '#4b5563';

      return (
        <g key={`or-${olmc.index}`}>
          {/* Vertical collection bar */}
          <line
            x1={orGateX}
            y1={startY + 2}
            x2={orGateX}
            y2={endY - 2}
            stroke={color}
            strokeWidth={1}
          />

          {/* OR gate symbol */}
          <g transform={`translate(${orGateX + 2}, ${centerY - gateHeight / 2})`}>
            <path
              d={`M 0 0
                  Q ${orGateWidth * 0.3} ${gateHeight / 2} 0 ${gateHeight}
                  Q ${orGateWidth * 0.6} ${gateHeight} ${orGateWidth - 4} ${gateHeight / 2}
                  Q ${orGateWidth * 0.6} 0 0 0`}
              fill={isActive ? 'rgba(234, 179, 8, 0.2)' : 'transparent'}
              stroke={color}
              strokeWidth={1}
            />
            {/* OR symbol */}
            <text
              x={(orGateWidth - 4) / 2}
              y={gateHeight / 2}
              fill={color}
              fontSize={6}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              ≥1
            </text>
          </g>

          {/* Direct horizontal line to OLMC (no crossing!) */}
          <line
            x1={orGateX + orGateWidth}
            y1={centerY}
            x2={olmcAreaX}
            y2={centerY}
            stroke={color}
            strokeWidth={isActive ? 1.5 : 1}
            markerEnd={isActive ? 'url(#arrowhead-active)' : undefined}
          />

          {/* OLMC indicator */}
          {detailLevel === 'high' && (
            <text
              x={orGateX + orGateWidth + 3}
              y={centerY - gateHeight / 2 - 3}
              fill={color}
              fontSize={7}
            >
              {olmc.pinName}
            </text>
          )}
        </g>
      );
    });
  };

  /**
   * Render fuse cells.
   */
  const renderFuseCells = () => {
    if (detailLevel === 'low') return null;

    const cells: ReactElement[] = [];

    // In medium mode, only render active rows
    const rowsToRender =
      detailLevel === 'medium'
        ? productTermInfos.filter(t => t.isActive).map(t => t.globalRow)
        : Array.from({ length: numRows }, (_, i) => i);

    for (const row of rowsToRender) {
      for (let col = 0; col < numColumns; col++) {
        const state = getFuseState(row, col);

        // In medium mode, skip blown fuses
        if (detailLevel === 'medium' && state === 'blown') continue;

        cells.push(
          <FuseCell
            key={`fuse-${row}-${col}`}
            x={andArrayX + col * cellWidth}
            y={andArrayY + row * cellHeight}
            width={cellWidth}
            height={cellHeight}
            state={state}
            detailLevel={detailLevel}
            onMouseEnter={createFuseHoverHandler(row, col)}
            onMouseLeave={handleMouseLeave}
          />
        );
      }
    }

    return cells;
  };

  /**
   * Render OLMC row separators to show which rows belong to which OLMC.
   */
  const renderOLMCSeparators = () => {
    if (detailLevel === 'low') return null;

    return olmcDisplayInfos.map((olmc, idx) => {
      if (idx === 0) return null;

      const y = andArrayY + olmc.startRow * cellHeight;

      return (
        <line
          key={`sep-${olmc.index}`}
          x1={andArrayX - 5}
          y1={y}
          x2={andArrayX + andArrayWidth + andGateWidth + 5}
          y2={y}
          stroke="#374151"
          strokeWidth={0.5}
          strokeDasharray="2 2"
        />
      );
    });
  };

  return (
    <g>
      {/* Array background */}
      <rect
        x={andArrayX - 2}
        y={andArrayY - 2}
        width={andArrayWidth + andGateWidth + 4}
        height={andArrayHeight + 4}
        fill="#0a0a14"
        stroke="#374151"
        strokeWidth={1}
        rx={2}
      />

      {/* OLMC separators */}
      {renderOLMCSeparators()}

      {/* Input signal lines */}
      {renderInputLines()}

      {/* Product term rows */}
      {renderProductTerms()}

      {/* Fuse cells */}
      {renderFuseCells()}

      {/* OR gates */}
      {renderORGates()}
    </g>
  );
});

export default ANDArray;
