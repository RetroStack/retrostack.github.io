/**
 * CompareView Component
 *
 * Main view for comparing two binary files side-by-side.
 * Supports file upload via drop zones, diff navigation, and statistics.
 *
 * @module app/tools/binary-rom-editor/compare/CompareView
 */
"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ToolLayout, ToolContent } from "@/layout/ToolLayout";
import { DiffView } from "@/tools/binary-editor/views/compare/components/DiffView";
import { DiffNavigator, DiffStats } from "@/tools/binary-editor/views/compare/components/DiffNavigator";
import { DiffLegend } from "@/tools/binary-editor/views/compare/components/DiffHighlight";
import {
  compareBinary,
  getDiffSummary,
  getRegionIndexAtOffset,
  steppedRegionIndex,
  type DiffResult,
  type DiffRegion,
} from "@/tools/binary-editor/lib/diff/compare";
import { fileTooLargeMessage, formatFileSize } from "@/core/lib/utils/formatting";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import { useToast } from "@/core/components/toast/useToast";
import { CloseIcon } from "@/core/components/icons/ActionIcons";
import { UploadIcon, SwapIcon } from "@/core/components/icons/FileIcons";
import { FileDropZone } from "@/core/components/FileDropZone";
import { useCompareAgentTools } from "@/tools/binary-editor/views/compare/useCompareAgentTools";
import Link from "next/link";
import { BINARY_EDITOR_PATH, editHref } from "@/tools/binary-editor/lib/library/documentActions";
import { BACK_TO_EDITOR } from "@/core/hooks/useEditorReturn";
import { useLatest } from "@/core/hooks/useLatest";
import { createLogger } from "@/core/lib/log";
import { couldNot } from "@/core/lib/storage/storageErrors";
import { useBinaryLibrary } from "@/tools/binary-editor/hooks/useBinaryLibrary";
import { BACK_TO_LIBRARY } from "@/tools/binary-editor/lib/messages";
import { ROM_FILE_ACCEPT } from "@/tools/binary-editor/lib/romFiles";

const log = createLogger("binary-editor");

/**
 * File info for display
 */
interface FileInfo {
  name: string;
  size: number;
  data: Uint8Array;
}

/**
 * Simple file drop zone for binary files
 */
interface CompareDropZoneProps {
  onDrop: (files: FileList) => void;
  label?: string;
  className?: string;
}

function CompareDropZone({ onDrop, label = "Drop file here", className = "" }: CompareDropZoneProps) {
  return (
    <FileDropZone
      onFiles={onDrop}
      accept={ROM_FILE_ACCEPT}
      ariaLabel={label}
      className={(isDragging) => `
        flex flex-col items-center justify-center
        border-2 border-dashed rounded-lg p-8 cursor-pointer
        transition-colors
        ${
          isDragging
            ? "border-retro-cyan bg-retro-cyan/10"
            : "border-retro-grid/50 hover:border-retro-cyan/50 hover:bg-retro-dark/50"
        }
        ${className}
      `}
    >
      {(isDragging) => (
        <>
          <UploadIcon className={`w-10 h-10 mb-3 ${isDragging ? "text-retro-cyan" : "text-gray-400"}`} />
          <span className={`text-sm ${isDragging ? "text-retro-cyan" : "text-gray-400"}`}>{label}</span>
          <span className="text-xs text-gray-400 mt-1">or click to browse</span>
        </>
      )}
    </FileDropZone>
  );
}

/**
 * CompareView Component
 */
export function Page() {
  const router = useRouter();
  const toast = useToast();
  // The document the editor's Compare sent, named in the address.
  const documentId = useSearchParams().get("id");
  const { getById, loadCharacterRom } = useBinaryLibrary();
  const toastRef = useLatest(toast);

  // File state
  const [leftFile, setLeftFile] = useState<FileInfo | null>(null);
  const [rightFile, setRightFile] = useState<FileInfo | null>(null);

  // Diff state
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null);
  // The files the result was made from: until a new comparison lands, the result is the last pair's.
  const [diffFiles, setDiffFiles] = useState<readonly [FileInfo, FileInfo] | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  // Navigation state
  const [focusOffset, setFocusOffset] = useState(0);
  const [currentRegionIndex, setCurrentRegionIndex] = useState(-1);

  /*
   * The document the address names becomes the original. The editor's Compare
   * led to two empty drop zones: what was open had to be found on disk again,
   * if it was on disk at all.
   */
  useEffect(() => {
    if (!documentId) return;
    let superseded = false;
    const open = documentId.startsWith("char-") ? loadCharacterRom(documentId.replace("char-", ""), { rethrow: true }) : getById(documentId, { rethrow: true });
    open
      .then((doc) => {
        if (superseded) return;
        if (!doc) return toastRef.current.error("Could not open the document to compare: it is no longer in the library.");
        setLeftFile({ name: doc.metadata.fileName || doc.name, size: doc.data.length, data: doc.data });
      })
      .catch((error: unknown) => {
        if (superseded) return;
        log.error(`document "${documentId}" could not be opened to compare:`, error);
        toastRef.current.error(couldNot("open the document to compare", error));
      });
    return () => {
      superseded = true;
    };
  }, [documentId, getById, loadCharacterRom, toastRef]);

  // Load file from drop. The comparison holds both files plus a per-byte
  // index in memory, so the editor's file size limit applies here too.
  const loadFile = useCallback(
    async (file: File): Promise<FileInfo | null> => {
      if (file.size > MAX_FILE_SIZE) {
        toast.error(fileTooLargeMessage(MAX_FILE_SIZE));
        return null;
      }
      const buffer = await file.arrayBuffer();
      return {
        name: file.name,
        size: buffer.byteLength,
        data: new Uint8Array(buffer),
      };
    },
    [toast],
  );

  // Handle left file drop
  const handleLeftDrop = useCallback(
    async (files: FileList) => {
      if (files.length > 0) {
        const fileInfo = await loadFile(files[0]);
        if (fileInfo) setLeftFile(fileInfo);
      }
    },
    [loadFile],
  );

  // Handle right file drop
  const handleRightDrop = useCallback(
    async (files: FileList) => {
      if (files.length > 0) {
        const fileInfo = await loadFile(files[0]);
        if (fileInfo) setRightFile(fileInfo);
      }
    },
    [loadFile],
  );

  // Compare files when both are loaded
  // This effect legitimately needs to trigger state updates when file inputs change
  useEffect(() => {
    if (leftFile && rightFile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Legitimate: showing loading state while async comparison runs
      setIsComparing(true);

      // Use timeout to allow UI to update
      const timer = setTimeout(() => {
        const result = compareBinary(leftFile.data, rightFile.data);
        setDiffResult(result);
        setDiffFiles([leftFile, rightFile]);
        setIsComparing(false);

        // Jump to first difference if any
        if (result.regions.length > 0) {
          setFocusOffset(result.regions[0].startOffset);
          setCurrentRegionIndex(0);
        } else {
          setFocusOffset(0);
          setCurrentRegionIndex(-1);
        }
      }, 10);

      return () => clearTimeout(timer);
    } else {
      setDiffResult(null);
      setCurrentRegionIndex(-1);
    }
  }, [leftFile, rightFile]);

  // Handle navigation to a region
  const handleNavigate = useCallback((region: DiffRegion, index: number) => {
    setFocusOffset(region.startOffset);
    setCurrentRegionIndex(index);
  }, []);

  // Handle focus change from clicking a byte
  const handleFocusChange = useCallback(
    (offset: number) => {
      setFocusOffset(offset);
      if (diffResult) {
        const regionIndex = getRegionIndexAtOffset(diffResult, offset);
        setCurrentRegionIndex(regionIndex);
      }
    },
    [diffResult],
  );

  // Clear files
  const handleClear = useCallback(() => {
    setLeftFile(null);
    setRightFile(null);
    setDiffResult(null);
    setFocusOffset(0);
    setCurrentRegionIndex(-1);
  }, []);

  // Swap files
  const handleSwap = useCallback(() => {
    setLeftFile(rightFile);
    setRightFile(leftFile);
  }, [leftFile, rightFile]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!diffResult || diffResult.regions.length === 0) return;

      // F7 = next, Shift+F7 = previous
      if (e.key === "F7") {
        e.preventDefault();
        const index = steppedRegionIndex(diffResult.regions.length, currentRegionIndex, e.shiftKey ? "previous" : "next");
        handleNavigate(diffResult.regions[index], index);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [diffResult, currentRegionIndex, handleNavigate]);

  useCompareAgentTools({
    leftFile,
    rightFile,
    diffResult: diffResult && !isComparing && diffFiles?.[0] === leftFile && diffFiles?.[1] === rightFile ? diffResult : null,
    focusOffset,
    currentRegionIndex,
    setLeftFile,
    setRightFile,
    swap: handleSwap,
    clear: handleClear,
    navigate: handleNavigate,
    focus: handleFocusChange,
    push: router.push,
  });

  // Summary for display
  const summary = useMemo(() => {
    if (!diffResult) return null;
    return getDiffSummary(diffResult);
  }, [diffResult]);

  // Sidebar content
  const sidebarContent = (
    <>
      {/* File info */}
      <div className="p-3 border-b border-retro-grid/30">
        <h3 className="text-sm font-medium text-white mb-3">Files</h3>
        <div className="space-y-2 text-sm">
          <div>
            <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">Original</div>
            <div className="text-gray-300 font-mono truncate">{leftFile?.name ?? "-"}</div>
            {leftFile && <div className="text-gray-400 text-xs">{formatFileSize(leftFile.size)}</div>}
          </div>
          <div>
            <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">Modified</div>
            <div className="text-gray-300 font-mono truncate">{rightFile?.name ?? "-"}</div>
            {rightFile && <div className="text-gray-400 text-xs">{formatFileSize(rightFile.size)}</div>}
          </div>
        </div>
      </div>

      {/* Statistics */}
      {diffResult && (
        <div className="p-3 border-b border-retro-grid/30">
          <h3 className="text-sm font-medium text-white mb-3">Statistics</h3>
          <DiffStats diffResult={diffResult} />
        </div>
      )}

      {/* Legend */}
      {diffResult && (
        <div className="p-3 border-b border-retro-grid/30">
          <h3 className="text-sm font-medium text-white mb-3">Legend</h3>
          <DiffLegend
            counts={{
              modified: diffResult.stats.modifiedBytes,
              added: diffResult.stats.addedBytes,
              removed: diffResult.stats.removedBytes,
            }}
          />
        </div>
      )}

      {/* Navigation panel */}
      {diffResult && diffResult.regions.length > 0 && (
        <div className="p-3">
          <h3 className="text-sm font-medium text-white mb-3">Navigation</h3>
          <DiffNavigator
            diffResult={diffResult}
            currentRegionIndex={currentRegionIndex}
            onNavigate={handleNavigate}
            variant="panel"
          />
        </div>
      )}

      {/* Help */}
      <div className="p-3 mt-auto border-t border-retro-grid/30">
        <div className="text-xs text-gray-400">
          <p className="mb-1">
            <span className="text-gray-400">F7</span> Next difference
          </p>
          <p>
            <span className="text-gray-400">Shift+F7</span> Previous difference
          </p>
        </div>
      </div>
    </>
  );

  return (
    <ToolLayout title="Compare ROMs" toolName="Binary ROM Editor" toolNameShort="Binary">
      <ToolContent rightSidebar={sidebarContent} rightSidebarWidth="280px" rightSidebarTitle="Info">
        <div className="flex flex-col h-full w-full">
          {/*
            What this page is and the way back. The layout's own heading is for
            screen readers only, so the page opened on two drop zones and no
            name; the name shown here is hidden from them, not to say it twice.
          */}
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-1 pb-3">
            <Link href={documentId ? editHref(documentId) : BINARY_EDITOR_PATH} className="text-sm text-retro-cyan hover:text-retro-pink transition-colors">
              <span aria-hidden="true">← </span>
              {documentId ? BACK_TO_EDITOR : BACK_TO_LIBRARY}
            </Link>
            <p aria-hidden="true" className="font-ui text-base text-retro-amber-text">
              Compare ROMs
            </p>
            <p className="text-sm text-gray-400">Load two files to see where they differ, byte by byte.</p>
          </div>
          <div className="flex-1 min-h-0 flex">
        {/*
          Both branches below are `w-full`, because the shared content area
          centres its child.

          `ToolContent`'s desktop main area is `flex items-center
          justify-center`, which makes its child a shrink-to-fit flex item — and
          `DiffView`'s rows are absolutely positioned, so they contribute nothing
          to its intrinsic width. The result collapsed to 476px at 1440, 1920 and
          2560 alike: on a 2560px screen roughly 1800px sat empty while a
          two-pane diff scrolled sideways inside its 476.

          The fix belongs here rather than in the shared centring, which is
          deliberate — two other consumers opt out of it in writing and a third
          relies on it for an error state. Changing the default was measured and
          does not work anyway: `align-items` governs the cross axis of a row, so
          it cannot widen a child.
        */}

        {/* No files loaded - show drop zones */}
        {!leftFile || !rightFile ? (
          <div className="flex flex-col lg:flex-row gap-4 h-full w-full">
            {/* Left file drop zone */}
            <div className="flex-1 flex flex-col">
              <div className="text-sm text-gray-400 mb-2 px-1">Original File</div>
              {leftFile ? (
                <div className="flex-1 flex flex-col bg-retro-dark border border-retro-grid/50 rounded p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-white font-mono">{leftFile.name}</div>
                    <button
                      onClick={() => setLeftFile(null)}
                      className="text-gray-400 hover:text-white transition-colors"
                      title="Remove"
                    >
                      <CloseIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm text-gray-400">{formatFileSize(leftFile.size)}</div>
                </div>
              ) : (
                <CompareDropZone onDrop={handleLeftDrop} label="Drop original file" className="flex-1" />
              )}
            </div>

            {/* Right file drop zone */}
            <div className="flex-1 flex flex-col">
              <div className="text-sm text-gray-400 mb-2 px-1">Modified File</div>
              {rightFile ? (
                <div className="flex-1 flex flex-col bg-retro-dark border border-retro-grid/50 rounded p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-white font-mono">{rightFile.name}</div>
                    <button
                      onClick={() => setRightFile(null)}
                      className="text-gray-400 hover:text-white transition-colors"
                      title="Remove"
                    >
                      <CloseIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm text-gray-400">{formatFileSize(rightFile.size)}</div>
                </div>
              ) : (
                <CompareDropZone onDrop={handleRightDrop} label="Drop modified file" className="flex-1" />
              )}
            </div>
          </div>
        ) : (
          /* Files loaded - show diff view */
          <div className="flex flex-col h-full w-full">
            {/* Toolbar */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-retro-grid/30 bg-retro-dark/30">
              <div className="flex items-center gap-4">
                {/* Navigation */}
                {diffResult && (
                  <DiffNavigator
                    diffResult={diffResult}
                    currentRegionIndex={currentRegionIndex}
                    onNavigate={handleNavigate}
                    variant="toolbar"
                  />
                )}

                {/* Summary */}
                {summary && <span className="text-sm text-gray-400">{summary}</span>}
              </div>

              <div className="flex items-center gap-2">
                {/* Swap button */}
                <button
                  onClick={handleSwap}
                  className="p-1.5 text-gray-400 hover:text-white transition-colors"
                  title="Swap files"
                >
                  <SwapIcon className="w-4 h-4" />
                </button>

                {/* Clear button */}
                <button
                  onClick={handleClear}
                  className="p-1.5 text-gray-400 hover:text-white transition-colors"
                  title="Clear files"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Comparing indicator */}
            {isComparing && (
              <div className="flex items-center justify-center py-4 bg-retro-dark/50">
                <span className="text-gray-400 animate-pulse">Comparing files...</span>
              </div>
            )}

            {/* Diff view */}
            {diffResult && !isComparing && (
              <div className="flex-1 overflow-hidden">
                <DiffView
                  leftData={leftFile.data}
                  rightData={rightFile.data}
                  diffResult={diffResult}
                  focusOffset={focusOffset}
                  onFocusChange={handleFocusChange}
                />
              </div>
            )}
          </div>
        )}
          </div>
        </div>
      </ToolContent>
    </ToolLayout>
  );
}
