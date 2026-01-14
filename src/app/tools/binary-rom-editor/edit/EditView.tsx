"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  ToolLayout,
  ToolContent,
} from "@/components/layout/ToolLayout";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";
import {
  type BinaryDocument,
  type ByteSelection,
  type DisplaySettings,
  DEFAULT_DISPLAY_SETTINGS,
  createEmptyDocument,
  createDocumentFromFile,
} from "@/lib/binary-editor/types";
import { base64ToBytes, readFileAsBytes } from "@/lib/binary-editor/utils/conversion";
import {
  formatFileSize,
  formatOffset,
  formatSelectionRange,
} from "@/lib/binary-editor/utils/formatting";

/**
 * Main editor view for the Binary ROM Editor
 */
export function EditView() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  // Document state
  const [document, setDocument] = useState<BinaryDocument | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDirty, setIsDirty] = useState(false);

  // Selection state
  const [selection, setSelection] = useState<ByteSelection | null>(null);
  const [cursorOffset, setCursorOffset] = useState(0);

  // Display settings
  const [displaySettings] = useState<DisplaySettings>(
    DEFAULT_DISPLAY_SETTINGS
  );

  // Load document on mount
  useEffect(() => {
    const loadDocument = async () => {
      setIsLoading(true);

      try {
        // Check for pending file in sessionStorage (from landing page)
        const pendingFileBase64 = sessionStorage.getItem(
          "binary-editor-pending-file"
        );
        const pendingFileName = sessionStorage.getItem(
          "binary-editor-pending-filename"
        );

        if (pendingFileBase64 && pendingFileName) {
          // Clear the pending file data
          sessionStorage.removeItem("binary-editor-pending-file");
          sessionStorage.removeItem("binary-editor-pending-filename");

          // Convert Base64 to bytes
          const bytes = base64ToBytes(pendingFileBase64);
          if (bytes) {
            const doc = createDocumentFromFile(
              { name: pendingFileName } as File,
              bytes
            );
            setDocument(doc);
            showToast(`Opened ${pendingFileName}`, "success");
          } else {
            throw new Error("Failed to decode file data");
          }
        } else {
          // Check for document ID in URL params
          const docId = searchParams.get("id");
          if (docId) {
            // TODO: Load from IndexedDB
            showToast("Document loading not yet implemented", "info");
            setDocument(createEmptyDocument());
          } else {
            // Create empty document
            setDocument(createEmptyDocument());
          }
        }
      } catch (error) {
        console.error("Failed to load document:", error);
        showToast("Failed to load document", "error");
        setDocument(createEmptyDocument());
      } finally {
        setIsLoading(false);
      }
    };

    loadDocument();
  }, [searchParams, showToast]);

  // Handle file open
  const handleOpenFile = useCallback(async () => {
    const input = window.document.createElement("input");
    input.type = "file";
    input.accept = ".bin,.rom,.chr,.fnt,.dat,.hex,.img,.prg";

    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const bytes = await readFileAsBytes(file);
        const doc = createDocumentFromFile(file, bytes);
        setDocument(doc);
        setSelection(null);
        setCursorOffset(0);
        setIsDirty(false);
        showToast(`Opened ${file.name}`, "success");
      } catch (error) {
        console.error("Failed to open file:", error);
        showToast("Failed to open file", "error");
      }
    };

    input.click();
  }, [showToast]);

  // Toolbar items
  const toolbarItems = useMemo(
    () => [
      {
        id: "open",
        label: "Open",
        icon: (
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z"
            />
          </svg>
        ),
        onClick: handleOpenFile,
      },
      {
        id: "save",
        label: "Save",
        icon: (
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
            />
          </svg>
        ),
        onClick: () => showToast("Save not yet implemented", "info"),
        disabled: !isDirty,
      },
    ],
    [handleOpenFile, showToast, isDirty]
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-retro-dark flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <svg
            className="animate-spin h-8 w-8 text-retro-cyan"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <p className="text-gray-400">Loading editor...</p>
        </div>
      </div>
    );
  }

  return (
    <ToolLayout
      title={document?.name || "Binary ROM Editor"}
      toolbar={toolbarItems}
      showFooter={false}
    >
      <ToolContent
        leftSidebar={
          <FileInfoPanel
            document={document}
            selection={selection}
            displaySettings={displaySettings}
          />
        }
        leftSidebarTitle="File Info"
        leftSidebarCollapsible
        rightSidebar={
          <DataInspectorPanel
            document={document}
            selection={selection}
            displaySettings={displaySettings}
          />
        }
        rightSidebarTitle="Inspector"
        rightSidebarCollapsible
      >
        {/* Main hex view area */}
        <div className="h-full flex flex-col bg-retro-dark">
          {document && document.data.length > 0 ? (
            <HexViewPlaceholder
              document={document}
              selection={selection}
              displaySettings={displaySettings}
              onSelectionChange={setSelection}
              onCursorChange={setCursorOffset}
            />
          ) : (
            <EmptyState onOpenFile={handleOpenFile} />
          )}

          {/* Status bar */}
          <StatusBar
            document={document}
            selection={selection}
            cursorOffset={cursorOffset}
            displaySettings={displaySettings}
            isDirty={isDirty}
          />
        </div>
      </ToolContent>
    </ToolLayout>
  );
}

// =============================================================================
// Sub-components
// =============================================================================

interface FileInfoPanelProps {
  document: BinaryDocument | null;
  selection: ByteSelection | null;
  displaySettings: DisplaySettings;
}

function FileInfoPanel({ document, selection, displaySettings }: FileInfoPanelProps) {
  if (!document) {
    return (
      <div className="p-4 text-gray-500 text-sm">No document loaded</div>
    );
  }

  return (
    <div className="p-4 space-y-4 text-sm">
      <div>
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">
          File Name
        </div>
        <div className="text-white font-medium truncate">
          {document.metadata.fileName || document.name}
        </div>
      </div>

      <div>
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">
          File Size
        </div>
        <div className="text-white">
          {formatFileSize(document.data.length)}
        </div>
        <div className="text-gray-500 text-xs">
          {document.data.length.toLocaleString()} bytes
        </div>
      </div>

      {selection && (
        <div>
          <div className="text-gray-500 text-xs uppercase tracking-wide mb-1">
            Selection
          </div>
          <div className="text-retro-cyan text-xs font-mono">
            {formatSelectionRange(
              selection.start,
              selection.end,
              displaySettings.offsetBase
            )}
          </div>
        </div>
      )}

      <div className="pt-4 border-t border-retro-grid/30">
        <div className="text-gray-500 text-xs uppercase tracking-wide mb-2">
          Checksums
        </div>
        <div className="text-gray-400 text-xs italic">
          Not calculated yet
        </div>
      </div>
    </div>
  );
}

interface DataInspectorPanelProps {
  document: BinaryDocument | null;
  selection: ByteSelection | null;
  displaySettings: DisplaySettings;
}

function DataInspectorPanel({
  document,
  selection,
  displaySettings,
}: DataInspectorPanelProps) {
  if (!document || !selection) {
    return (
      <div className="p-4 text-gray-500 text-sm">
        Select bytes to inspect their values
      </div>
    );
  }

  // Get the selected bytes (up to 8 for display)
  const startOffset = Math.min(selection.start, selection.end);
  const selectedBytes = document.data.slice(startOffset, startOffset + 8);

  if (selectedBytes.length === 0) {
    return (
      <div className="p-4 text-gray-500 text-sm">No bytes selected</div>
    );
  }

  return (
    <div className="p-4 space-y-3 text-sm font-mono">
      <div className="text-gray-500 text-xs uppercase tracking-wide mb-2">
        At offset {formatOffset(startOffset, displaySettings.offsetBase, document.data.length)}
      </div>

      <InspectorRow label="uint8" value={selectedBytes[0]?.toString() ?? "-"} />
      <InspectorRow
        label="int8"
        value={
          selectedBytes[0] !== undefined
            ? (selectedBytes[0] > 127
                ? selectedBytes[0] - 256
                : selectedBytes[0]
              ).toString()
            : "-"
        }
      />
      <InspectorRow
        label="hex"
        value={selectedBytes[0]?.toString(16).toUpperCase().padStart(2, "0") ?? "-"}
      />
      <InspectorRow
        label="binary"
        value={selectedBytes[0]?.toString(2).padStart(8, "0") ?? "-"}
      />
      <InspectorRow
        label="ASCII"
        value={
          selectedBytes[0] !== undefined && selectedBytes[0] >= 32 && selectedBytes[0] < 127
            ? String.fromCharCode(selectedBytes[0])
            : "."
        }
      />
    </div>
  );
}

function InspectorRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className="text-white">{value}</span>
    </div>
  );
}

interface HexViewPlaceholderProps {
  document: BinaryDocument;
  selection: ByteSelection | null;
  displaySettings: DisplaySettings;
  onSelectionChange: (selection: ByteSelection | null) => void;
  onCursorChange: (offset: number) => void;
}

function HexViewPlaceholder({
  document,
  selection,
  displaySettings,
  onSelectionChange,
  onCursorChange,
}: HexViewPlaceholderProps) {
  // Show first 256 bytes as a preview
  const previewBytes = document.data.slice(0, 256);
  const rows: Uint8Array[] = [];
  for (let i = 0; i < previewBytes.length; i += displaySettings.bytesPerRow) {
    rows.push(previewBytes.slice(i, i + displaySettings.bytesPerRow));
  }

  const handleByteClick = useCallback(
    (offset: number) => {
      onSelectionChange({ start: offset, end: offset, anchor: offset });
      onCursorChange(offset);
    },
    [onSelectionChange, onCursorChange]
  );

  return (
    <div className="flex-1 overflow-auto p-4 font-mono text-sm">
      <div className="min-w-max">
        {rows.map((row, rowIndex) => {
          const rowOffset = rowIndex * displaySettings.bytesPerRow;
          return (
            <div key={rowIndex} className="flex gap-4 hover:bg-retro-navy/30">
              {/* Offset column */}
              {displaySettings.showOffsets && (
                <div className="text-gray-500 w-20 flex-shrink-0 select-none">
                  {formatOffset(
                    rowOffset,
                    displaySettings.offsetBase,
                    document.data.length
                  )}
                </div>
              )}

              {/* Hex bytes */}
              <div className="flex gap-1 flex-shrink-0">
                {Array.from(row).map((byte, byteIndex) => {
                  const offset = rowOffset + byteIndex;
                  const isSelected =
                    selection &&
                    offset >= Math.min(selection.start, selection.end) &&
                    offset <= Math.max(selection.start, selection.end);

                  return (
                    <span
                      key={byteIndex}
                      onClick={() => handleByteClick(offset)}
                      className={`
                        cursor-pointer px-0.5 rounded
                        ${isSelected ? "bg-retro-cyan/30 text-retro-cyan" : "text-white hover:bg-retro-grid/30"}
                      `}
                    >
                      {byte.toString(16).toUpperCase().padStart(2, "0")}
                    </span>
                  );
                })}
              </div>

              {/* ASCII column */}
              {displaySettings.showAscii && (
                <div className="text-gray-400 flex-shrink-0 select-none">
                  {Array.from(row)
                    .map((byte) =>
                      byte >= 32 && byte < 127
                        ? String.fromCharCode(byte)
                        : "."
                    )
                    .join("")}
                </div>
              )}
            </div>
          );
        })}

        {document.data.length > 256 && (
          <div className="text-gray-500 mt-4 text-center">
            ... {(document.data.length - 256).toLocaleString()} more bytes ...
          </div>
        )}
      </div>
    </div>
  );
}

interface EmptyStateProps {
  onOpenFile: () => void;
}

function EmptyState({ onOpenFile }: EmptyStateProps) {
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center">
        <svg
          className="w-16 h-16 mx-auto text-gray-600 mb-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4"
          />
        </svg>
        <p className="text-gray-400 mb-4">No file loaded</p>
        <Button variant="pink" onClick={onOpenFile}>
          Open File
        </Button>
      </div>
    </div>
  );
}

interface StatusBarProps {
  document: BinaryDocument | null;
  selection: ByteSelection | null;
  cursorOffset: number;
  displaySettings: DisplaySettings;
  isDirty: boolean;
}

function StatusBar({
  document,
  selection,
  cursorOffset,
  displaySettings,
  isDirty,
}: StatusBarProps) {
  return (
    <div className="h-8 px-4 flex items-center justify-between bg-retro-navy border-t border-retro-grid/30 text-xs text-gray-400">
      <div className="flex items-center gap-4">
        {document && (
          <>
            <span>
              Offset:{" "}
              <span className="text-retro-cyan font-mono">
                {formatOffset(
                  cursorOffset,
                  displaySettings.offsetBase,
                  document.data.length
                )}
              </span>
            </span>
            {selection && (
              <span>
                Selected:{" "}
                <span className="text-retro-pink font-mono">
                  {Math.abs(selection.end - selection.start) + 1} bytes
                </span>
              </span>
            )}
          </>
        )}
      </div>

      <div className="flex items-center gap-4">
        {isDirty && <span className="text-retro-amber">Modified</span>}
        {document && (
          <span className="font-mono">
            {document.data.length.toLocaleString()} bytes
          </span>
        )}
      </div>
    </div>
  );
}
