/**
 * File Info Panel
 *
 * Panel displaying file information including size, checksums,
 * and metadata about the loaded binary document.
 *
 * @module components/binary-editor/panels/FileInfoPanel
 */
"use client";

import { useState, useCallback } from "react";
import type { BinaryDocument } from "@/lib/binary-editor/types";
import { formatFileSize } from "@/lib/binary-editor/utils/formatting";
import { useChecksum } from "@/hooks/binary-editor/useChecksum";

/**
 * Props for FileInfoPanel
 */
export interface FileInfoPanelProps {
  /** Binary document to display info for */
  document: BinaryDocument | null;
  /** Whether to show checksums */
  showChecksums?: boolean;
  /** Whether panel is collapsed */
  collapsed?: boolean;
  /** Callback when collapse state changes */
  onToggleCollapse?: () => void;
  /** Variant: inline (horizontal) or sidebar (vertical) */
  variant?: "inline" | "sidebar";
}

/**
 * Info row component
 */
interface InfoRowProps {
  label: string;
  value: string | number | null;
  mono?: boolean;
  copyable?: boolean;
}

function InfoRow({ label, value, mono = false, copyable = false }: InfoRowProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    if (value !== null && copyable) {
      navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [value, copyable]);

  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-xs text-gray-500">{label}</span>
      <div className="flex items-center gap-1">
        <span className={`text-xs text-gray-300 ${mono ? "font-mono" : ""}`}>
          {value ?? "-"}
        </span>
        {copyable && value && (
          <button
            onClick={handleCopy}
            className="p-0.5 text-gray-500 hover:text-white transition-colors"
            title="Copy"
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
        )}
      </div>
    </div>
  );
}

/**
 * FileInfoPanel Component
 */
export function FileInfoPanel({
  document,
  showChecksums = true,
  collapsed = false,
  onToggleCollapse,
  variant = "sidebar",
}: FileInfoPanelProps) {
  // Calculate checksums if document exists
  const checksum = useChecksum({
    data: document?.data ?? new Uint8Array(0),
    autoCalculate: showChecksums && !collapsed && !!document,
  });

  if (!document) {
    return (
      <div className="p-3 text-center text-gray-500 text-sm">
        No file loaded
      </div>
    );
  }

  const { metadata, data, regions, bookmarks } = document;

  // Format dates
  const formatDate = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString();
  };

  // Sidebar variant
  if (variant === "sidebar") {
    return (
      <div className="flex flex-col h-full bg-retro-navy border-l border-retro-grid/30">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-retro-grid/30">
          <h3 className="text-sm font-medium text-white">File Info</h3>
          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="p-1 text-gray-400 hover:text-white transition-colors"
              title={collapsed ? "Expand" : "Collapse"}
            >
              <svg
                className={`w-4 h-4 transition-transform ${collapsed ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          )}
        </div>

        {!collapsed && (
          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {/* Basic Info */}
            <div>
              <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">File</div>
              <div className="space-y-1">
                <InfoRow label="Name" value={metadata.name} />
                <InfoRow label="Original File" value={metadata.fileName || "-"} />
                <InfoRow label="Size" value={formatFileSize(data.length)} />
                <InfoRow label="Bytes" value={data.length.toLocaleString()} mono />
                <InfoRow label="Origin" value={metadata.origin} />
              </div>
            </div>

            {/* Timestamps */}
            <div>
              <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">Dates</div>
              <div className="space-y-1">
                <InfoRow label="Created" value={formatDate(metadata.createdAt)} />
                <InfoRow label="Modified" value={formatDate(metadata.updatedAt)} />
              </div>
            </div>

            {/* Statistics */}
            <div>
              <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">Statistics</div>
              <div className="space-y-1">
                <InfoRow label="Regions" value={regions.length} />
                <InfoRow label="Bookmarks" value={bookmarks.length} />
              </div>
            </div>

            {/* Checksums */}
            {showChecksums && (
              <div>
                <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">Checksums</div>
                {checksum.isCalculating ? (
                  <div className="text-xs text-gray-500 animate-pulse">Calculating...</div>
                ) : (
                  <div className="space-y-1">
                    <InfoRow label="CRC32" value={checksum.crc32} mono copyable />
                    <InfoRow label="MD5" value={checksum.md5} mono copyable />
                    <InfoRow label="SHA-1" value={checksum.sha1?.substring(0, 16) + "..."} mono copyable />
                    <InfoRow label="SHA-256" value={checksum.sha256?.substring(0, 16) + "..."} mono copyable />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Inline variant (compact horizontal)
  return (
    <div className="flex items-center gap-4 px-3 py-2 bg-retro-navy border-b border-retro-grid/30 text-xs">
      <span className="text-gray-400">
        <span className="text-white">{metadata.name}</span>
        <span className="text-gray-500 ml-2">{formatFileSize(data.length)}</span>
      </span>
      {showChecksums && checksum.crc32 && (
        <span className="text-gray-500">
          CRC32: <span className="font-mono text-gray-400">{checksum.crc32}</span>
        </span>
      )}
      {regions.length > 0 && (
        <span className="text-gray-500">
          {regions.length} region{regions.length !== 1 ? "s" : ""}
        </span>
      )}
      {bookmarks.length > 0 && (
        <span className="text-gray-500">
          {bookmarks.length} bookmark{bookmarks.length !== 1 ? "s" : ""}
        </span>
      )}
    </div>
  );
}

export default FileInfoPanel;
