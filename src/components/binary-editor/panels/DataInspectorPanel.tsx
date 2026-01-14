/**
 * Data Inspector Panel
 *
 * Displays selected bytes interpreted as various data types.
 * Features:
 * - 8/16/32/64-bit integers (signed/unsigned)
 * - 32/64-bit floating point
 * - ASCII and UTF-8 text
 * - Binary representation
 * - Endianness toggle
 * - Collapsible sections
 *
 * @module components/binary-editor/panels/DataInspectorPanel
 */
"use client";

import { useState, useCallback, memo } from "react";
import type { ByteSelection, DisplaySettings, DataInspectorValues } from "@/lib/binary-editor/types";
import { formatOffset } from "@/lib/binary-editor/utils/formatting";
import { useDataInspector, getDataTypesForEndian } from "@/hooks/binary-editor/useDataInspector";

/**
 * Props for DataInspectorPanel
 */
export interface DataInspectorPanelProps {
  /** Binary data */
  data: Uint8Array;
  /** Current selection */
  selection: ByteSelection | null;
  /** Current cursor offset */
  cursorOffset: number;
  /** Display settings */
  displaySettings: DisplaySettings;
  /** Called when endianness changes */
  onEndianChange?: (endian: "big" | "little") => void;
  /** Whether panel is collapsed */
  collapsed?: boolean;
  /** Called when collapse state changes */
  onToggleCollapse?: () => void;
}

/**
 * Copy button component
 */
function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [value]);

  if (value === "-" || value === "") return null;

  return (
    <button
      onClick={handleCopy}
      className="p-0.5 text-gray-500 hover:text-white transition-colors opacity-0 group-hover:opacity-100"
      title={`Copy ${label}`}
    >
      {copied ? (
        <svg className="w-3 h-3 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
          />
        </svg>
      )}
    </button>
  );
}

/**
 * Value row component
 */
interface ValueRowProps {
  label: string;
  value: string;
  bytes: number;
  availableBytes: number;
  mono?: boolean;
}

const ValueRow = memo(function ValueRow({ label, value, bytes, availableBytes, mono = true }: ValueRowProps) {
  const isAvailable = availableBytes >= bytes;

  return (
    <div className="group flex items-center justify-between py-0.5 px-1 hover:bg-retro-grid/10 rounded">
      <span className="text-xs text-gray-500 truncate flex-shrink-0 w-28">{label}</span>
      <div className="flex items-center gap-1 min-w-0 flex-1 justify-end">
        <span
          className={`
            text-xs truncate
            ${mono ? "font-mono" : ""}
            ${isAvailable ? "text-gray-300" : "text-gray-600"}
          `}
          title={isAvailable ? value : "Not enough bytes"}
        >
          {isAvailable ? value : "-"}
        </span>
        {isAvailable && <CopyButton value={value} label={label} />}
      </div>
    </div>
  );
});

/**
 * Collapsible section component
 */
interface SectionProps {
  title: string;
  children: React.ReactNode;
  defaultExpanded?: boolean;
}

function Section({ title, children, defaultExpanded = true }: SectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="border-b border-retro-grid/20 last:border-b-0">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-2 py-1.5 hover:bg-retro-grid/10 transition-colors"
      >
        <span className="text-xs text-gray-400 uppercase tracking-wider">{title}</span>
        <svg
          className={`w-3 h-3 text-gray-500 transition-transform ${expanded ? "rotate-0" : "-rotate-90"}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {expanded && <div className="px-1 pb-2">{children}</div>}
    </div>
  );
}

/**
 * DataInspectorPanel Component
 */
export const DataInspectorPanel = memo(function DataInspectorPanel({
  data,
  selection,
  cursorOffset,
  displaySettings,
  onEndianChange,
  collapsed = false,
  onToggleCollapse,
}: DataInspectorPanelProps) {
  // Determine offset to inspect (cursor or selection start)
  const inspectOffset = selection
    ? Math.min(selection.start, selection.end)
    : cursorOffset;

  // Get inspector values
  const { values, availableBytes, formatValue } = useDataInspector({
    data,
    offset: inspectOffset,
    endianMode: displaySettings.endianMode,
  });

  // Get data types based on current endianness
  const dataTypes = getDataTypesForEndian(displaySettings.endianMode);

  if (data.length === 0) {
    return (
      <div className="p-3 text-center text-gray-500 text-sm">No data loaded</div>
    );
  }

  if (collapsed) {
    return (
      <div className="flex items-center justify-between px-3 py-2 border-b border-retro-grid/30">
        <h3 className="text-sm font-medium text-white">Data Inspector</h3>
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className="p-1 text-gray-400 hover:text-white transition-colors"
            title="Expand"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col bg-retro-navy">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-retro-grid/30">
        <div>
          <h3 className="text-sm font-medium text-white">Data Inspector</h3>
          <div className="text-xs text-gray-500 font-mono">
            {formatOffset(inspectOffset, displaySettings.offsetBase, data.length)}
            {availableBytes > 0 && (
              <span className="text-gray-600 ml-1">({availableBytes} bytes)</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Endianness toggle */}
          <div className="flex items-center bg-retro-dark rounded overflow-hidden border border-retro-grid/30">
            <button
              onClick={() => onEndianChange?.("little")}
              className={`px-2 py-0.5 text-xs transition-colors ${
                displaySettings.endianMode === "little"
                  ? "bg-retro-cyan/20 text-retro-cyan"
                  : "text-gray-500 hover:text-white"
              }`}
              title="Little Endian"
            >
              LE
            </button>
            <button
              onClick={() => onEndianChange?.("big")}
              className={`px-2 py-0.5 text-xs transition-colors ${
                displaySettings.endianMode === "big"
                  ? "bg-retro-cyan/20 text-retro-cyan"
                  : "text-gray-500 hover:text-white"
              }`}
              title="Big Endian"
            >
              BE
            </button>
          </div>
          {/* Collapse button */}
          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="p-1 text-gray-400 hover:text-white transition-colors"
              title="Collapse"
            >
              <svg className="w-4 h-4 rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="overflow-y-auto max-h-80">
        {availableBytes === 0 ? (
          <div className="p-4 text-center text-gray-500 text-sm">
            Select bytes to inspect
          </div>
        ) : (
          <>
            {/* Integers */}
            <Section title="Integers">
              {dataTypes.integers.map((type) => (
                <ValueRow
                  key={type.key}
                  label={type.label}
                  value={formatValue(type.key as keyof DataInspectorValues)}
                  bytes={type.bytes}
                  availableBytes={availableBytes}
                />
              ))}
            </Section>

            {/* Floating Point */}
            <Section title="Floating Point" defaultExpanded={false}>
              {dataTypes.floats.map((type) => (
                <ValueRow
                  key={type.key}
                  label={type.label}
                  value={formatValue(type.key as keyof DataInspectorValues)}
                  bytes={type.bytes}
                  availableBytes={availableBytes}
                />
              ))}
            </Section>

            {/* Text */}
            <Section title="Text">
              <ValueRow
                label="ASCII"
                value={values.ascii}
                bytes={1}
                availableBytes={availableBytes}
                mono={false}
              />
              <ValueRow
                label="UTF-8"
                value={values.utf8}
                bytes={1}
                availableBytes={availableBytes}
                mono={false}
              />
            </Section>

            {/* Binary */}
            <Section title="Binary" defaultExpanded={false}>
              <ValueRow
                label="Binary"
                value={values.binary}
                bytes={1}
                availableBytes={availableBytes}
              />
              <ValueRow
                label="Hex"
                value={
                  availableBytes > 0
                    ? Array.from(data.slice(inspectOffset, Math.min(inspectOffset + 4, data.length)))
                        .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
                        .join(" ")
                    : "-"
                }
                bytes={1}
                availableBytes={availableBytes}
              />
            </Section>
          </>
        )}
      </div>
    </div>
  );
});

DataInspectorPanel.displayName = "DataInspectorPanel";

export default DataInspectorPanel;
