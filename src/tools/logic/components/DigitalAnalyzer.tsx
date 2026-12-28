"use client";

/**
 * DigitalAnalyzer Component
 *
 * A docked panel that displays signal traces for sniffers.
 * Shows waveforms like a digital logic analyzer:
 * - Vertical axis: different sniffers
 * - Horizontal axis: time (ticks)
 * - Each signal shows its logic value over time
 */

import { memo, useState, useCallback, useMemo, useRef } from "react";
import type { SnifferData, LogicValue, SignalValue, SnifferId, BusValue } from "@/tools/logic/lib/types";
import { isBusValue } from "@/tools/logic/lib/types";
import { useSchematicMode, useSchematicRuntime, useSchematicDebug } from "@/tools/logic/lib/SchematicContext";
import { useRuntimeStatus } from "@/tools/logic/hooks/useRuntimeStatus";
import { formatBusValue } from "@/tools/logic/lib/utils";
import { tickColumns } from "@/tools/logic/lib/sniffer-timeline";
import { isImeComposing } from "@/core/lib/utils/composition";
import { downloadText } from "@/core/lib/downloadFile";
import { hasSamples, snifferTracesToVcd, VCD_FILE_NAME, VCD_MEDIA_TYPE } from "@/tools/logic/lib/export/vcd";

/** Height of each signal row */
const ROW_HEIGHT = 40;
/** Width of each tick column */
const TICK_WIDTH = 24;
/** Width of the sniffer name label area */
const LABEL_WIDTH = 100;
/** Padding around the waveform */
const WAVEFORM_PADDING = 4;

/** Download icon */
const DownloadIcon = () => (
  <svg width="14" height="14" viewBox="0 0 18 18" fill="none">
    <path d="M9 3V11M9 11L6 8M9 11L12 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4 14H14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Clear history icon */
const ClearHistoryIcon = () => (
  <svg width="14" height="14" viewBox="0 0 18 18" fill="none">
    <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.5" />
    <path d="M9 5V9L12 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M3 3L5 5M3 3V6M3 3H6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

interface DigitalAnalyzerProps {
  /** When true, hide the header (used when embedded in TabbedBottomPanel) */
  embedded?: boolean;
}

/**
 * DigitalAnalyzer component
 */
function DigitalAnalyzerComponent({ embedded = false }: DigitalAnalyzerProps) {
  const { mode } = useSchematicMode();
  const { runtime } = useSchematicRuntime();
  const { sniffers, snifferData, selectedSniffer, setSelectedSniffer, renameSniffer, clearSnifferHistory } = useSchematicDebug();

  // Collapse state (only used when not embedded)
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Editing state for renaming
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  // Calculate dimensions
  const snifferCount = sniffers.size;
  // A sample is drawn in the column of the tick it was taken at. It was drawn
  // in the column of its number in its own sniffer's list, so a sniffer that
  // was added later was drawn from the left edge, under earlier ticks.
  const columns = useMemo(() => tickColumns(snifferData.values()), [snifferData]);
  const maxTicks = Math.max(10, columns.size);

  // Handle rename
  // Set by Escape, so that a blur the closing field may still send commits nothing
  const renameCancelledRef = useRef(false);

  const handleStartRename = useCallback((id: string, currentName: string) => {
    renameCancelledRef.current = false;
    setEditingId(id);
    setEditValue(currentName);
  }, []);

  const handleFinishRename = useCallback(() => {
    if (renameCancelledRef.current) return;
    if (editingId && editValue.trim()) {
      renameSniffer(editingId as SnifferId, editValue.trim());
    }
    setEditingId(null);
    setEditValue("");
  }, [editingId, editValue, renameSniffer]);

  // Escape closes the field and keeps the name. It put the old name back
  // into the field and then finished the rename, with the handler of that
  // same render, which still held what had been typed: Escape committed it.
  const handleCancelRename = useCallback(() => {
    renameCancelledRef.current = true;
    setEditingId(null);
    setEditValue("");
  }, []);

  const currentTick = useRuntimeStatus(runtime.status, (s) => s.tickCount);

  // The samples as a file GTKWave and PulseView open
  const canDownload = hasSamples(snifferData.values());
  const handleDownloadVcd = useCallback(() => {
    downloadText(snifferTracesToVcd(snifferData.values()), VCD_FILE_NAME, VCD_MEDIA_TYPE);
  }, [snifferData]);

  // Only show in debug mode with sniffers
  const shouldShow = mode === "debug" && snifferCount > 0;

  if (!shouldShow) {
    // Return empty div to maintain component tree stability
    return <div style={{ display: "none" }} />;
  }

  // When embedded, always show content (no collapse)
  const showContent = embedded || !isCollapsed;

  return (
    <div
      style={{
        backgroundColor: "var(--surface-secondary)",
        borderTop: embedded ? "none" : "1px solid var(--border-default)",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        flex: embedded ? 1 : undefined,
      }}
    >
      {/* Header (only shown when not embedded) */}
      {!embedded && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "8px 12px",
            backgroundColor: "var(--retro-dark)",
            borderBottom: isCollapsed ? "none" : "1px solid var(--border-default)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ color: "var(--text-primary)", fontSize: 13, fontWeight: 600 }}>
              Digital Analyzer
            </span>
            <span
              style={{
                color: "var(--text-muted)",
                fontSize: 11,
                backgroundColor: "var(--border-default)",
                padding: "2px 6px",
                borderRadius: 4,
              }}
            >
              Tick: {currentTick}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              onClick={handleDownloadVcd}
              disabled={!canDownload}
              title="Download VCD"
              aria-label="Download VCD"
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary)",
                cursor: canDownload ? "pointer" : "not-allowed",
                opacity: canDownload ? 1 : 0.5,
                padding: 4,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <DownloadIcon />
            </button>
            <button
              onClick={clearSnifferHistory}
              title="Clear History"
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary)",
                cursor: "pointer",
                padding: 4,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ClearHistoryIcon />
            </button>
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary)",
                cursor: "pointer",
                padding: 4,
                fontSize: 12,
              }}
            >
              {isCollapsed ? "▼" : "▲"}
            </button>
          </div>
        </div>
      )}

      {/* Mini header when embedded */}
      {embedded && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "4px 8px",
            backgroundColor: "var(--surface-secondary)",
            borderBottom: "1px solid var(--border-default)",
          }}
        >
          <span
            style={{
              color: "var(--text-muted)",
              fontSize: 10,
              backgroundColor: "var(--border-default)",
              padding: "2px 6px",
              borderRadius: 4,
            }}
          >
            Tick: {currentTick}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <button
              onClick={handleDownloadVcd}
              disabled={!canDownload}
              title="Download VCD"
              aria-label="Download VCD"
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary)",
                cursor: canDownload ? "pointer" : "not-allowed",
                opacity: canDownload ? 1 : 0.5,
                padding: 2,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <DownloadIcon />
            </button>
            <button
              onClick={clearSnifferHistory}
              title="Clear History"
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary)",
                cursor: "pointer",
                padding: 2,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ClearHistoryIcon />
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      {showContent && (
        <div
          className="analyzer-content"
          style={{
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            flex: embedded ? 1 : undefined,
          }}
        >
          {/* Signal traces area */}
          <div
            style={{
              display: "flex",
              overflow: "auto",
              maxHeight: 200,
            }}
          >
            {/* Labels column (fixed) */}
            <div
              style={{
                flexShrink: 0,
                width: LABEL_WIDTH,
                borderRight: "1px solid var(--border-default)",
                backgroundColor: "var(--surface-secondary)",
              }}
            >
              {Array.from(snifferData.values()).map((data) => (
                <SignalLabel
                  key={data.sniffer.id}
                  data={data}
                  isSelected={selectedSniffer === data.sniffer.id}
                  isEditing={editingId === data.sniffer.id}
                  editValue={editValue}
                  onSelect={() => setSelectedSniffer(data.sniffer.id)}
                  onStartRename={() => handleStartRename(data.sniffer.id, data.sniffer.name)}
                  onEditChange={setEditValue}
                  onFinishRename={handleFinishRename}
                  onCancelRename={handleCancelRename}
                />
              ))}
            </div>

            {/* Waveforms area (scrollable) */}
            <div
              style={{
                flex: 1,
                overflow: "auto",
              }}
            >
              <svg
                width={maxTicks * TICK_WIDTH}
                height={snifferCount * ROW_HEIGHT}
                style={{ display: "block" }}
              >
                {/* Grid lines */}
                <g stroke="var(--border-default)" strokeWidth={0.5}>
                  {/* Vertical tick lines */}
                  {Array.from({ length: maxTicks + 1 }).map((_, i) => (
                    <line
                      key={`v${i}`}
                      x1={i * TICK_WIDTH}
                      y1={0}
                      x2={i * TICK_WIDTH}
                      y2={snifferCount * ROW_HEIGHT}
                    />
                  ))}
                  {/* Horizontal row separators */}
                  {Array.from({ length: snifferCount + 1 }).map((_, i) => (
                    <line
                      key={`h${i}`}
                      x1={0}
                      y1={i * ROW_HEIGHT}
                      x2={maxTicks * TICK_WIDTH}
                      y2={i * ROW_HEIGHT}
                    />
                  ))}
                </g>

                {/* Waveforms */}
                {Array.from(snifferData.values()).map((data, index) => (
                  <SignalWaveform
                    key={data.sniffer.id}
                    data={data}
                    rowIndex={index}
                    columns={columns}
                    tickWidth={TICK_WIDTH}
                    rowHeight={ROW_HEIGHT}
                    totalWidth={maxTicks * TICK_WIDTH}
                  />
                ))}
              </svg>
            </div>
          </div>

          {/* Legend */}
          <div
            style={{
              display: "flex",
              gap: 16,
              padding: "8px 12px",
              borderTop: "1px solid var(--border-default)",
              backgroundColor: "var(--retro-dark)",
              fontSize: 10,
              color: "var(--text-secondary)",
            }}
          >
            <LegendItem color="var(--status-ok)" label="HIGH (1)" />
            <LegendItem color="var(--status-error)" label="LOW (0)" />
            <LegendItem color="var(--text-muted)" label="High-Z" />
            <LegendItem color="var(--status-warn)" label="Invalid" />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Signal label row
 */
function SignalLabel({
  data,
  isSelected,
  isEditing,
  editValue,
  onSelect,
  onStartRename,
  onEditChange,
  onFinishRename,
  onCancelRename,
}: {
  data: SnifferData;
  isSelected: boolean;
  isEditing: boolean;
  editValue: string;
  onSelect: () => void;
  onStartRename: () => void;
  onEditChange: (value: string) => void;
  onFinishRename: () => void;
  onCancelRename: () => void;
}) {
  const { sniffer } = data;

  return (
    <div
      onClick={onSelect}
      onDoubleClick={onStartRename}
      style={{
        height: ROW_HEIGHT,
        display: "flex",
        alignItems: "center",
        padding: "0 8px",
        backgroundColor: isSelected ? "var(--border-default)" : "transparent",
        cursor: "pointer",
        borderLeft: `3px solid ${sniffer.color}`,
      }}
    >
      {isEditing ? (
        <input
          aria-label="Signal name"
          value={editValue}
          onChange={(e) => onEditChange(e.target.value)}
          onBlur={onFinishRename}
          onKeyDown={(e) => {
            if (isImeComposing(e)) return;
            if (e.key === "Enter") onFinishRename();
            if (e.key === "Escape") onCancelRename();
          }}
          autoFocus
          style={{
            width: "100%",
            backgroundColor: "var(--retro-dark)",
            border: "1px solid var(--retro-cyan)",
            borderRadius: 4,
            padding: "4px 6px",
            color: "var(--text-primary)",
            fontSize: 11,
            outline: "none",
          }}
        />
      ) : (
        <div
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            color: sniffer.color,
            fontSize: 11,
            fontWeight: isSelected ? 600 : 400,
          }}
          title={sniffer.name}
        >
          {sniffer.name}
        </div>
      )}
    </div>
  );
}

/**
 * Convert hex color to rgba with alpha
 */
function hexToRgba(hex: string, alpha: number): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return `rgba(100, 100, 100, ${alpha})`;
  const r = parseInt(result[1], 16);
  const g = parseInt(result[2], 16);
  const b = parseInt(result[3], 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Check if a SignalValue is a bus value
 */
function isBusSignal(value: SignalValue): value is BusValue {
  return isBusValue(value);
}

/**
 * Get color for a bus value (based on mixed/uniform states)
 */
function getBusValueColor(value: BusValue): string {
  const signals = Object.values(value);
  if (signals.length === 0) return "var(--text-muted)"; // Gray for empty

  const hasInvalid = signals.some((s) => s === undefined);
  if (hasInvalid) return "var(--status-warn)"; // Amber for invalid

  const hasHigh = signals.some((s) => s === true);
  const hasLow = signals.some((s) => s === false);
  const allHighZ = signals.every((s) => s === null);

  if (allHighZ) return "var(--text-muted)"; // Gray for High-Z
  if (hasHigh && hasLow) return "#a855f7"; // Purple for mixed
  if (hasHigh) return "var(--status-ok)"; // Green for all HIGH
  if (hasLow) return "var(--status-error)"; // Red for all LOW

  return "var(--text-muted)";
}

/**
 * Signal waveform for a single sniffer
 */
function SignalWaveform({
  data,
  rowIndex,
  columns,
  tickWidth,
  rowHeight,
  totalWidth,
}: {
  data: SnifferData;
  rowIndex: number;
  /** The column of each sampled tick (tickColumns). */
  columns: ReadonlyMap<number, number>;
  tickWidth: number;
  rowHeight: number;
  totalWidth: number;
}) {
  const { sniffer, samples } = data;
  const leftOf = (tick: number) => (columns.get(tick) ?? 0) * tickWidth;
  const y = rowIndex * rowHeight;
  const highY = y + WAVEFORM_PADDING;
  const lowY = y + rowHeight - WAVEFORM_PADDING;
  const midY = y + rowHeight / 2;

  // Background color from sniffer color (subtle shade)
  const bgColor = hexToRgba(sniffer.color, 0.1);

  if (samples.length === 0) {
    // Show empty state with background
    return (
      <g>
        <rect x={0} y={y} width={totalWidth} height={rowHeight} fill={bgColor} />
        <text
          x={tickWidth}
          y={midY}
          fill="var(--text-muted)"
          fontSize={9}
          textAnchor="start"
          dominantBaseline="middle"
        >
          No data
        </text>
      </g>
    );
  }

  // Check if this is a bus signal (check first sample)
  const isBus = samples.length > 0 && isBusSignal(samples[0].value);

  if (isBus) {
    // Render bus waveform (show values as text/colored rectangles)
    return (
      <g>
        {/* Row background with sniffer color shade */}
        <rect x={0} y={y} width={totalWidth} height={rowHeight} fill={bgColor} />

        {/* Bus value rectangles for each sample */}
        {samples.map((sample, i) => {
          const x = leftOf(sample.tick);
          const busValue = sample.value as BusValue;
          const color = getBusValueColor(busValue);
          const displayValue = formatBusValue(busValue);

          return (
            <g key={i}>
              {/* Colored rectangle for this tick */}
              <rect
                x={x + 1}
                y={y + 4}
                width={tickWidth - 2}
                height={rowHeight - 8}
                fill={color}
                opacity={0.3}
                rx={2}
              />
              {/* Value text (show hex value) */}
              <text
                x={x + tickWidth / 2}
                y={midY}
                fill="var(--text-primary)"
                fontSize={8}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {displayValue}
              </text>
            </g>
          );
        })}
      </g>
    );
  }

  // Build the waveform path for single-bit signals
  let pathD = "";
  let lastValue: LogicValue = null;

  samples.forEach((sample, i) => {
    const x = leftOf(sample.tick);
    const singleValue = sample.value as LogicValue;
    const valueY = getValueY(singleValue, highY, lowY, midY);

    if (i === 0) {
      pathD = `M ${x} ${valueY}`;
    } else {
      const lastValueY = getValueY(lastValue, highY, lowY, midY);
      // Draw vertical transition if value changed
      if (valueY !== lastValueY) {
        pathD += ` L ${x} ${lastValueY} L ${x} ${valueY}`;
      }
    }

    // Draw horizontal line to end of tick
    pathD += ` L ${x + tickWidth} ${valueY}`;

    lastValue = singleValue;
  });

  return (
    <g>
      {/* Row background with sniffer color shade */}
      <rect x={0} y={y} width={totalWidth} height={rowHeight} fill={bgColor} />

      {/* Waveform path - near white for visibility */}
      <path
        d={pathD}
        fill="none"
        stroke="var(--text-primary)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Value indicators at each sample point (colored by logic value) */}
      {samples.map((sample, i) => {
        const x = leftOf(sample.tick) + tickWidth / 2;
        const singleValue = sample.value as LogicValue;
        const color = getValueColor(singleValue);
        return (
          <circle
            key={i}
            cx={x}
            cy={getValueY(singleValue, highY, lowY, midY)}
            r={3}
            fill={color}
            opacity={0.9}
          />
        );
      })}
    </g>
  );
}

/**
 * Get Y position for a logic value
 */
function getValueY(value: LogicValue, highY: number, lowY: number, midY: number): number {
  if (value === true) return highY;
  if (value === false) return lowY;
  return midY; // null or undefined
}

/**
 * Get color for a logic value
 */
function getValueColor(value: LogicValue): string {
  if (value === true) return "var(--status-ok)"; // Green for HIGH
  if (value === false) return "var(--status-error)"; // Red for LOW
  if (value === null) return "var(--text-muted)"; // Gray for High-Z
  return "var(--status-warn)"; // Amber for invalid
}

/**
 * Legend item
 */
function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <div
        style={{
          width: 8,
          height: 8,
          borderRadius: 2,
          backgroundColor: color,
        }}
      />
      <span>{label}</span>
    </div>
  );
}

export const DigitalAnalyzer = memo(DigitalAnalyzerComponent);
DigitalAnalyzer.displayName = "DigitalAnalyzer";
