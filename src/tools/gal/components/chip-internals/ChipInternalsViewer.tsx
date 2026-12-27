'use client';

/**
 * Chip Internals Viewer Component
 * ================================
 *
 * Main container for the zoomable GAL chip internal visualization.
 * Shows the chip package with pins connecting to the AND-OR array and OLMCs.
 */

import { useRef, useState, useCallback, useEffect, useLayoutEffect, useMemo, type RefObject } from 'react';
import type { GalType, JedecData, OLMCConfig, PinInfo, OperatingMode } from '@/tools/gal/lib/compiler/types';
import { getChipConfig, PIN_TYPE_LABELS, TRICON_LABELS, type ControlSuffix } from '@/tools/gal/lib/compiler/constants';
import { useZoomPan } from '@/core/hooks/useZoomPan';
import { useChipLayout } from '@/tools/gal/hooks/chip-internals/useChipLayout';
import { getDetailLevel, type HoverTarget, type PseudoTermRole } from '@/tools/gal/lib/chip-internals/chipInternalsTypes';
import { traceActivePaths, tracePseudoTerms, formatOLMCEquation, getActiveFuseIndices } from '@/tools/gal/lib/chip-internals/fusePathTracer';
import { getPseudoTermInfos } from '@/tools/gal/lib/chip-internals/layoutCalculator';
import { ANDArray } from './ANDArray';
import { OLMCBlock } from './OLMCBlock';
import { ChipPackage } from './ChipPackage';
import { ZoomControls } from './ZoomControls';

/** What a row is called when it is no term of the output but one of the macrocell's controls. */
const CONTROL_TERM_TITLES: Readonly<Record<ControlSuffix | PseudoTermRole, string>> = {
  E: 'Enable Term',
  CLK: 'Clock Term',
  ARST: 'Async Reset Term',
  APRST: 'Async Preset Term',
  AR: 'Async Reset Term (AR)',
  SP: 'Sync Preset Term (SP)',
};

/** The zoom controls, for a caller that drives the view without its buttons. */
export interface InternalsZoomHandle {
  /** The first fit to the view has happened, so a zoom will not be undone by it. */
  ready: boolean;
  scale: number;
  zoomIn(): void;
  zoomOut(): void;
  reset(): void;
  fit(): void;
}

export interface ChipInternalsViewerProps {
  galType: GalType;
  mode?: OperatingMode;
  jedec: JedecData;
  pinInfo: PinInfo[];
  olmcConfigs: OLMCConfig[];
  /** Receives the zoom controls while the view is mounted. */
  zoomRef?: RefObject<InternalsZoomHandle | null>;
}

export function ChipInternalsViewer({
  galType,
  mode,
  jedec,
  pinInfo,
  olmcConfigs,
  zoomRef,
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
    () => traceActivePaths(galType, mode, jedec, inputColumns, olmcConfigs),
    [galType, mode, jedec, inputColumns, olmcConfigs],
  );

  /** The fuses on those paths, which the array rings. */
  const activeFuses = useMemo(() => getActiveFuseIndices(tracedOLMCs, layout.numColumns), [tracedOLMCs, layout.numColumns]);

  /** The device's terms that are no macrocell's: the GAL22V10's AR and SP. */
  const pseudoTerms = useMemo(() => getPseudoTermInfos(galType), [galType]);

  const termExpressions = useMemo(() => {
    const byRow = new Map<number, string>();
    for (const olmc of tracedOLMCs) {
      // The output's terms, and its control rows: each row's own expression, whatever it is for.
      for (const term of [...olmc.controlTerms, ...olmc.activeTerms]) {
        byRow.set(term.globalRow, term.booleanExpression);
      }
    }
    for (const term of tracePseudoTerms(galType, jedec, inputColumns)) byRow.set(term.globalRow, term.booleanExpression);
    return byRow;
  }, [tracedOLMCs, galType, jedec, inputColumns]);

  const { state: zoomPan, handlers, actions, isPanning } = useZoomPan({
    minScale: 0.1,
    maxScale: 5,
    initialScale: 0.6,
    containerRef,
  });

  const detailLevel = getDetailLevel(zoomPan.scale);

  // The handle reads through refs, so it reports what is on screen now even
  // when nothing has re-rendered since (the first fit sets a ref, not state).
  const latestZoom = useRef({ scale: zoomPan.scale, actions, layout });
  useLayoutEffect(() => {
    latestZoom.current = { scale: zoomPan.scale, actions, layout };
  });
  useEffect(() => {
    if (!zoomRef) return;
    zoomRef.current = {
      get ready() {
        return hasInitializedRef.current;
      },
      get scale() {
        return latestZoom.current.scale;
      },
      zoomIn: () => latestZoom.current.actions.zoomIn(),
      zoomOut: () => latestZoom.current.actions.zoomOut(),
      reset: () => latestZoom.current.actions.resetZoom(),
      fit: () => latestZoom.current.actions.fitToView(latestZoom.current.layout.totalWidth, latestZoom.current.layout.totalHeight),
    };
    return () => {
      zoomRef.current = null;
    };
  }, [zoomRef]);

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
            <div className="text-text-muted text-xs">
              Row {info.row}, Column {info.column}
            </div>
            <div className="text-text-muted text-xs">
              Signal: {info.isComplement ? '/' : ''}{info.signalName}
            </div>
            <div className={info.state === 'intact' ? 'text-status-ok' : 'text-text-muted'}>
              {info.state === 'intact' ? '● Connected' : '○ Blown'}
            </div>
          </div>
        );
      }
      case 'productTerm': {
        const { info } = hoverTarget;
        return (
          <div>
            <div className="font-semibold">{info.control ? CONTROL_TERM_TITLES[info.control] : `Product Term ${info.termIndex}`}</div>
            <div className="text-text-muted text-xs">
              {/* AR and SP are no macrocell's: they act on every register. */}
              {info.control === 'AR' || info.control === 'SP' ? 'All registers' : `OLMC ${info.olmcIndex}`}, Row {info.globalRow}
            </div>
            {info.booleanExpression && (
              <div className="text-status-info text-xs font-mono mt-1">
                {info.booleanExpression}
              </div>
            )}
            <div className={info.isActive ? 'text-status-ok' : 'text-text-muted'}>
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
            <div className="text-text-muted text-xs">
              Pin {info.pinNumber}: {info.pinName}
            </div>
            <div className="text-text-muted text-xs">
              Type: {PIN_TYPE_LABELS[info.config.pinType]}
            </div>
            <div className="text-text-muted text-xs">
              Polarity: {info.config.active}
            </div>
            {info.config.triCon !== 'NONE' && (
              <div className="text-text-muted text-xs">
                Tristate: {TRICON_LABELS[info.config.triCon]}
              </div>
            )}
            {traced && traced.activeTerms.length > 0 && (
              <div className="text-status-info text-xs font-mono mt-1 whitespace-pre-wrap">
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
            <div className="text-text-muted text-xs">
              Name: {info.pinName}
            </div>
            <div className="text-text-muted text-xs">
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
    <div className="h-full flex flex-col bg-retro-navy/50">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-retro-grid/50 bg-retro-navy">
        <div className="flex items-center gap-4">
          <h3 className="text-sm font-medium text-text-primary">
            {galType} Internal Architecture
          </h3>
          <span className="text-xs text-text-muted">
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
      <div className="flex flex-wrap gap-4 px-4 py-2 text-xs border-b border-retro-grid/50 bg-retro-navy/30">
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-status-ok" />
          <span className="text-text-muted">Intact fuse (connected)</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full border border-retro-grid" />
          <span className="text-text-muted">Blown fuse</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-4 h-3 border border-status-info rounded-sm" style={{ borderRight: 'none', borderTopRightRadius: '50%', borderBottomRightRadius: '50%' }} />
          <span className="text-text-muted">AND gate</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-4 h-3 border border-status-warn rounded-full" />
          <span className="text-text-muted">OR gate</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 border border-purple-400" />
          <span className="text-text-muted">D Flip-flop</span>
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
          className="bg-retro-dark"
          style={{ touchAction: 'none' }}
        >
          <defs>
            {/* Arrow marker for connections */}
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
              pseudoTerms={pseudoTerms}
              termExpressions={termExpressions}
              activeFuses={activeFuses}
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
                // In registered mode the /OE pin enables the registered outputs: the package wires it to their EN.
                enabledByPin={mode === 'MODE3' && olmcInfo.config.pinType === 'REGOUT'}
              />
            ))}
          </g>
        </svg>

        {/* Tooltip */}
        {hoverTarget && (
          <div className="absolute bottom-4 left-4 p-3 bg-retro-navy rounded-lg text-sm shadow-lg border border-retro-grid/50 max-w-xs z-10">
            {getTooltipContent()}
          </div>
        )}
      </div>
    </div>
  );
}
