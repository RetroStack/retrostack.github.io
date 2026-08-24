'use client';

/**
 * Chip Internals Viewer Component
 * ================================
 *
 * Main container for the zoomable GAL chip internal visualization.
 * Shows the chip package with pins connecting to the AND-OR array and OLMCs.
 */

import { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import type { GalType, JedecData, OLMCConfig, PinInfo, OperatingMode } from '@/tools/gal/lib/compiler/types';
import { getChipConfig } from '@/tools/gal/lib/compiler/constants';
import { useZoomPan } from '@/core/hooks/useZoomPan';
import { useChipLayout } from '@/tools/gal/hooks/chip-internals/useChipLayout';
import { getDetailLevel, type HoverTarget } from '@/tools/gal/lib/chip-internals/chipInternalsTypes';
import { traceActivePaths, formatOLMCEquation } from '@/tools/gal/lib/chip-internals/fusePathTracer';
import { ANDArray } from './ANDArray';
import { OLMCBlock } from './OLMCBlock';
import { ChipPackage } from './ChipPackage';
import { ZoomControls } from './ZoomControls';

export interface ChipInternalsViewerProps {
  galType: GalType;
  mode?: OperatingMode;
  jedec: JedecData;
  pinInfo: PinInfo[];
  olmcConfigs: OLMCConfig[];
}

export function ChipInternalsViewer({
  galType,
  mode,
  jedec,
  pinInfo,
  olmcConfigs,
}: ChipInternalsViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasInitializedRef = useRef(false);
  const [hoverTarget, setHoverTarget] = useState<HoverTarget>(null);

  const chipConfig = getChipConfig(galType);

  const { layout, inputColumns, olmcDisplayInfos } = useChipLayout({
    galType,
    mode,
    pinInfo,
    olmcConfigs,
  });

  // Trace the active signal paths once per programming: per-term Boolean
  // expressions for the tooltips and per-OLMC equations.
  const tracedOLMCs = useMemo(
    () => traceActivePaths(galType, mode, jedec, inputColumns),
    [galType, mode, jedec, inputColumns],
  );

  const termExpressions = useMemo(() => {
    const byRow = new Map<number, string>();
    for (const olmc of tracedOLMCs) {
      for (const term of olmc.activeTerms) {
        byRow.set(term.globalRow, term.booleanExpression);
      }
    }
    return byRow;
  }, [tracedOLMCs]);

  const { state: zoomPan, handlers, actions, isPanning } = useZoomPan({
    minScale: 0.1,
    maxScale: 5,
    initialScale: 0.6,
    containerRef,
  });

  const detailLevel = getDetailLevel(zoomPan.scale);

  // Fit to view only on initial mount
  useEffect(() => {
    if (hasInitializedRef.current) return;

    const timer = setTimeout(() => {
      if (!hasInitializedRef.current) {
        hasInitializedRef.current = true;
        actions.fitToView(layout.totalWidth, layout.totalHeight);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFuseHover = useCallback((info: HoverTarget) => {
    setHoverTarget(info);
  }, []);

  const getTooltipContent = (): React.ReactNode => {
    if (!hoverTarget) return null;

    switch (hoverTarget.type) {
      case 'fuse': {
        const { info } = hoverTarget;
        return (
          <div>
            <div className="font-semibold">Fuse {info.fuseIndex}</div>
            <div className="text-gray-400 text-xs">
              Row {info.row}, Column {info.column}
            </div>
            <div className="text-gray-400 text-xs">
              Signal: {info.isComplement ? '/' : ''}{info.signalName}
            </div>
            <div className={info.state === 'intact' ? 'text-green-400' : 'text-gray-500'}>
              {info.state === 'intact' ? '● Connected' : '○ Blown'}
            </div>
          </div>
        );
      }
      case 'productTerm': {
        const { info } = hoverTarget;
        return (
          <div>
            <div className="font-semibold">Product Term {info.termIndex}</div>
            <div className="text-gray-400 text-xs">
              OLMC {info.olmcIndex}, Row {info.globalRow}
            </div>
            {info.booleanExpression && (
              <div className="text-blue-400 text-xs font-mono mt-1">
                {info.booleanExpression}
              </div>
            )}
            <div className={info.isActive ? 'text-green-400' : 'text-gray-500'}>
              {info.isActive ? 'Active' : 'Unused'}
            </div>
          </div>
        );
      }
      case 'olmc': {
        const { info } = hoverTarget;
        const traced = tracedOLMCs.find((t) => t.index === info.index);
        return (
          <div>
            <div className="font-semibold">OLMC {info.index}</div>
            <div className="text-gray-400 text-xs">
              Pin {info.pinNumber}: {info.pinName}
            </div>
            <div className="text-gray-400 text-xs">
              Type: {info.config.pinType}
            </div>
            <div className="text-gray-400 text-xs">
              Polarity: {info.config.active}
            </div>
            {info.config.triCon !== 'NONE' && (
              <div className="text-gray-400 text-xs">
                Tristate: {info.config.triCon}
              </div>
            )}
            {traced && traced.activeTerms.length > 0 && (
              <div className="text-blue-400 text-xs font-mono mt-1 whitespace-pre-wrap">
                {formatOLMCEquation(traced, info.pinName)}
              </div>
            )}
          </div>
        );
      }
      case 'input': {
        const { info } = hoverTarget;
        return (
          <div>
            <div className="font-semibold">Pin {info.pinNumber}</div>
            <div className="text-gray-400 text-xs">
              Name: {info.pinName}
            </div>
            <div className="text-gray-400 text-xs">
              Columns: {info.trueColumn}, {info.complementColumn}
            </div>
            {info.isFeedback && (
              <div className="text-cyan-400 text-xs">Feedback</div>
            )}
          </div>
        );
      }
      default:
        return null;
    }
  };

  const transformStyle = `translate(${zoomPan.translateX}px, ${zoomPan.translateY}px) scale(${zoomPan.scale})`;

  return (
    <div className="h-full flex flex-col bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-700 bg-gray-800">
        <div className="flex items-center gap-4">
          <h3 className="text-sm font-medium text-gray-200">
            {galType} Internal Architecture
          </h3>
          <span className="text-xs text-gray-500">
            {chipConfig.numPins} pins | {chipConfig.numOLMCs} OLMCs | {layout.numRows}×{layout.numColumns} fuse matrix
          </span>
        </div>
        <ZoomControls
          scale={zoomPan.scale}
          onZoomIn={actions.zoomIn}
          onZoomOut={actions.zoomOut}
          onReset={actions.resetZoom}
          onFitToView={() => actions.fitToView(layout.totalWidth, layout.totalHeight)}
        />
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 px-4 py-2 text-xs border-b border-gray-700 bg-gray-800/50">
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-green-500" />
          <span className="text-gray-400">Intact fuse (connected)</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full border border-gray-500" />
          <span className="text-gray-400">Blown fuse</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-4 h-3 border border-blue-400 rounded-sm" style={{ borderRight: 'none', borderTopRightRadius: '50%', borderBottomRightRadius: '50%' }} />
          <span className="text-gray-400">AND gate</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-4 h-3 border border-yellow-400 rounded-full" />
          <span className="text-gray-400">OR gate</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 border border-purple-400" />
          <span className="text-gray-400">D Flip-flop</span>
        </div>
      </div>

      {/* Main visualization area */}
      <div
        ref={containerRef}
        className={`flex-1 overflow-hidden relative ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
        {...handlers}
      >
        <svg
          width="100%"
          height="100%"
          className="bg-gray-950"
          style={{ touchAction: 'none' }}
        >
          <defs>
            {/* Arrow marker for connections */}
            <marker
              id="arrowhead"
              markerWidth="6"
              markerHeight="4"
              refX="5"
              refY="2"
              orient="auto"
            >
              <polygon points="0 0, 6 2, 0 4" fill="#6b7280" />
            </marker>
            <marker
              id="arrowhead-active"
              markerWidth="6"
              markerHeight="4"
              refX="5"
              refY="2"
              orient="auto"
            >
              <polygon points="0 0, 6 2, 0 4" fill="#3b82f6" />
            </marker>
          </defs>

          <g style={{ transform: transformStyle, transformOrigin: '0 0' }}>
            {/* Chip Package with pins */}
            <ChipPackage
              layout={layout}
              galType={galType}
              pinInfo={pinInfo}
              inputColumns={inputColumns}
              olmcDisplayInfos={olmcDisplayInfos}
              detailLevel={detailLevel}
            />

            {/* AND Array with fuses and AND gates */}
            <ANDArray
              layout={layout}
              jedec={jedec}
              inputColumns={inputColumns}
              olmcDisplayInfos={olmcDisplayInfos}
              termExpressions={termExpressions}
              onHover={handleFuseHover}
              detailLevel={detailLevel}
            />

            {/* OLMC Blocks with full internal structure */}
            {olmcDisplayInfos.map((olmcInfo) => (
              <OLMCBlock
                key={olmcInfo.index}
                layout={layout}
                olmcInfo={olmcInfo}
                onHover={handleFuseHover}
                detailLevel={detailLevel}
              />
            ))}
          </g>
        </svg>

        {/* Tooltip */}
        {hoverTarget && (
          <div className="absolute bottom-4 left-4 p-3 bg-gray-800 rounded-lg text-sm shadow-lg border border-gray-700 max-w-xs z-10">
            {getTooltipContent()}
          </div>
        )}
      </div>
    </div>
  );
}

export default ChipInternalsViewer;
