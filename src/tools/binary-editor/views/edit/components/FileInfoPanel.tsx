/**
 * File Info Panel
 *
 * Panel displaying file information including size, checksums,
 * and metadata about the loaded binary document.
 *
 * @module tools/binary-editor/views/edit/components/FileInfoPanel
 */
"use client";

import { useCallback } from "react";
import { useCopyFeedback } from "@/core/hooks/useCopyFeedback";
import type { BinaryDocument, Region } from "@/tools/binary-editor/lib/types";
import { isTemplateApplied, type TemplateFit } from "@/tools/binary-editor/lib/analysis/templates";
import { formatOffset, getRegionTypeColor, getRegionTypeLabel } from "@/tools/binary-editor/lib/utils/formatting";
import { useChecksum } from "@/tools/binary-editor/hooks/useChecksum";
import { ChevronDownIcon } from "@/core/components/icons/NavigationIcons";
import { CopyIcon } from "@/core/components/icons/ActionIcons";
import { CheckmarkStrokeIcon, WarningIcon } from "@/core/components/icons/StatusIcons";
import { formatTimestamp, formatFileSize } from "@/core/lib/utils/formatting";
import { originLabel } from "@/tools/binary-editor/lib/origins";

/**
 * Props for FileInfoPanel
 */
export interface FileInfoPanelProps {
  /** The built-in ROM templates that fit the file; the Regions section offers the ones not applied */
  templates?: TemplateFit[];
  /** Lay a template out as the document's regions, in place of any it has */
  onApplyTemplate?: (templateId: string) => void;
  /** Take the document's regions away */
  onRemoveRegions?: () => void;
  /** A region's row was clicked */
  onSelectRegion?: (region: Region) => void;
  /** Binary document to display info for */
  document: BinaryDocument | null;
  /** Whether to show checksums */
  showChecksums?: boolean;
  /** Opens the Checksums dialog, which also gives a selected region's; the panel offers it where this is given. */
  onOpenChecksums?: () => void;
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
  /**
   * Text to copy, when it differs from what is displayed.
   *
   * Checksums are shown truncated; copying the truncation would be useless.
   */
  copyValue?: string | null;
}

function InfoRow({ label, value, mono = false, copyable = false, copyValue }: InfoRowProps) {
  // The tick is for a copy that was made; it used to show on the click.
  const { state, message, copy } = useCopyFeedback();

  const handleCopy = useCallback(() => {
    const text = copyValue ?? value;
    if (text != null && copyable) void copy(String(text));
  }, [value, copyValue, copyable, copy]);

  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-xs text-gray-400">{label}</span>
      <div className="flex items-center gap-1">
        <span className={`text-xs text-gray-300 ${mono ? "font-mono" : ""}`}>{value ?? "-"}</span>
        {copyable && value && (
          <button
            onClick={handleCopy}
            className="p-0.5 text-gray-400 hover:text-white transition-colors"
            title={state === "failed" ? (message ?? "Copy failed") : "Copy"}
          >
            {state === "copied" ? (
              <CheckmarkStrokeIcon className="w-3 h-3 text-green-400" />
            ) : state === "failed" ? (
              <WarningIcon className="w-3 h-3 text-status-error" />
            ) : (
              <CopyIcon className="w-3 h-3" />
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
  onOpenChecksums,
  collapsed = false,
  onToggleCollapse,
  variant = "sidebar",
  templates = [],
  onApplyTemplate,
  onRemoveRegions,
  onSelectRegion,
}: FileInfoPanelProps) {
  // Calculate checksums if document exists
  const checksum = useChecksum({
    data: document?.data ?? new Uint8Array(0),
    autoCalculate: showChecksums && !collapsed && !!document,
  });

  if (!document) {
    return <div className="p-3 text-center text-gray-400 text-sm">No file loaded</div>;
  }

  const { metadata, data, regions, bookmarks } = document;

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
              <ChevronDownIcon className={`w-4 h-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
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
                <InfoRow label="Origin" value={originLabel(metadata.origin)} />
              </div>
            </div>

            {/* Timestamps */}
            <div>
              <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">Dates</div>
              {/* testid lets visual tests mask these - they change every run */}
              <div className="space-y-1" data-testid="file-info-dates">
                <InfoRow label="Created" value={formatTimestamp(metadata.createdAt)} />
                <InfoRow label="Modified" value={formatTimestamp(metadata.updatedAt)} />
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

            {/* Regions: the ones the document has, and the built-in templates that would lay it out */}
            {(regions.length > 0 || templates.length > 0) && (
              <section aria-label="Regions">
                <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">Regions</div>
                {regions.length > 0 && (
                  <ul className="space-y-0.5 mb-2">
                    {regions.map((region) => (
                      <li key={region.id}>
                        <button
                          type="button"
                          onClick={() => onSelectRegion?.(region)}
                          title={region.description}
                          className="w-full flex items-center gap-2 rounded px-1 py-0.5 text-left text-xs hover:bg-retro-grid/20 transition-colors"
                        >
                          {/* The region's own colour, as the grid tints its bytes. */}
                          <span aria-hidden="true" className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: region.color || getRegionTypeColor(region.type) }} />
                          <span className="flex-1 min-w-0 truncate text-gray-200">{region.name}</span>
                          <span className="text-gray-400">{getRegionTypeLabel(region.type)}</span>
                          <span className="font-mono text-gray-400">
                            0x{formatOffset(region.start, "hex", data.length)}–0x{formatOffset(region.end, "hex", data.length)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-col items-start gap-1">
                  {templates
                    .filter(({ template }) => !isTemplateApplied(template, regions))
                    .map(({ template }) => (
                      <button
                        key={template.id}
                        type="button"
                        onClick={() => onApplyTemplate?.(template.id)}
                        title={template.description}
                        className="text-xs text-retro-cyan hover:text-retro-pink transition-colors text-left"
                      >
                        Apply {template.name}
                      </button>
                    ))}
                  {regions.length > 0 && onRemoveRegions && (
                    <button type="button" onClick={onRemoveRegions} className="text-xs text-gray-400 hover:text-white transition-colors">
                      Remove Regions
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Checksums */}
            {showChecksums && (
              <div>
                <div className="text-xs text-gray-400 uppercase tracking-wider mb-2">Checksums</div>
                {checksum.isCalculating ? (
                  <div className="text-xs text-gray-400 animate-pulse">Calculating...</div>
                ) : checksum.error ? (
                  // Not four rows of "-", which is what a document not yet hashed shows.
                  <p role="alert" className="text-xs text-status-error">
                    Checksums could not be calculated: {checksum.error}
                  </p>
                ) : (
                  <div className="space-y-1">
                    <InfoRow label="CRC32" value={checksum.crc32} mono copyable />
                    <InfoRow label="MD5" value={checksum.md5} mono copyable />
                    <InfoRow
                      label="SHA-1"
                      value={checksum.sha1 ? `${checksum.sha1.substring(0, 16)}\u2026` : null}
                      copyValue={checksum.sha1}
                      mono
                      copyable
                    />
                    <InfoRow
                      label="SHA-256"
                      value={checksum.sha256 ? `${checksum.sha256.substring(0, 16)}\u2026` : null}
                      copyValue={checksum.sha256}
                      mono
                      copyable
                    />
                  </div>
                )}
                {onOpenChecksums && (
                  <button
                    type="button"
                    onClick={onOpenChecksums}
                    title="Checksums in full, and of the selected bytes"
                    className="mt-2 text-xs text-retro-cyan hover:text-retro-pink transition-colors"
                  >
                    Open Checksums
                  </button>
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
        <span className="text-gray-400 ml-2">{formatFileSize(data.length)}</span>
      </span>
      {showChecksums && checksum.crc32 && (
        <span className="text-gray-400">
          CRC32: <span className="font-mono text-gray-400">{checksum.crc32}</span>
        </span>
      )}
      {regions.length > 0 && (
        <span className="text-gray-400">
          {regions.length} region{regions.length !== 1 ? "s" : ""}
        </span>
      )}
      {bookmarks.length > 0 && (
        <span className="text-gray-400">
          {bookmarks.length} bookmark{bookmarks.length !== 1 ? "s" : ""}
        </span>
      )}
    </div>
  );
}
