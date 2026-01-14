/**
 * CompareView Component
 *
 * Main view for comparing two binary files side-by-side.
 * Supports file upload via drop zones, diff navigation, and statistics.
 *
 * @module app/tools/binary-rom-editor/compare/CompareView
 */
"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { ToolLayout, ToolContent } from "@/components/layout/ToolLayout";
import { DiffView } from "@/components/binary-editor/diff/DiffView";
import { DiffNavigator, DiffStats } from "@/components/binary-editor/diff/DiffNavigator";
import { DiffLegend } from "@/components/binary-editor/diff/DiffHighlight";
import {
  compareBinary,
  getDiffSummary,
  getRegionIndexAtOffset,
  type DiffResult,
  type DiffRegion,
} from "@/lib/binary-editor/diff/compare";
import { formatFileSize } from "@/lib/binary-editor/utils/formatting";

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
interface FileDropZoneProps {
  onDrop: (files: FileList) => void;
  label?: string;
  className?: string;
}

function FileDropZone({ onDrop, label = "Drop file here", className = "" }: FileDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      onDrop(e.dataTransfer.files);
    }
  }, [onDrop]);

  const handleClick = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onDrop(e.target.files);
    }
  }, [onDrop]);

  return (
    <div
      className={`
        flex flex-col items-center justify-center
        border-2 border-dashed rounded-lg p-8 cursor-pointer
        transition-colors
        ${isDragging
          ? "border-retro-cyan bg-retro-cyan/10"
          : "border-retro-grid/50 hover:border-retro-cyan/50 hover:bg-retro-dark/50"
        }
        ${className}
      `}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
    >
      <svg
        className={`w-10 h-10 mb-3 ${isDragging ? "text-retro-cyan" : "text-gray-500"}`}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
      </svg>
      <span className={`text-sm ${isDragging ? "text-retro-cyan" : "text-gray-400"}`}>
        {label}
      </span>
      <span className="text-xs text-gray-500 mt-1">
        or click to browse
      </span>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept=".bin,.rom,.chr,.nes,.sms,.gb,.gbc,.gba,.sfc,.smc"
        onChange={handleChange}
      />
    </div>
  );
}

/**
 * CompareView Component
 */
export function CompareView() {
  // File state
  const [leftFile, setLeftFile] = useState<FileInfo | null>(null);
  const [rightFile, setRightFile] = useState<FileInfo | null>(null);

  // Diff state
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  // Navigation state
  const [focusOffset, setFocusOffset] = useState(0);
  const [currentRegionIndex, setCurrentRegionIndex] = useState(-1);

  // Load file from drop
  const loadFile = useCallback(async (file: File): Promise<FileInfo> => {
    const buffer = await file.arrayBuffer();
    return {
      name: file.name,
      size: buffer.byteLength,
      data: new Uint8Array(buffer),
    };
  }, []);

  // Handle left file drop
  const handleLeftDrop = useCallback(
    async (files: FileList) => {
      if (files.length > 0) {
        const fileInfo = await loadFile(files[0]);
        setLeftFile(fileInfo);
      }
    },
    [loadFile]
  );

  // Handle right file drop
  const handleRightDrop = useCallback(
    async (files: FileList) => {
      if (files.length > 0) {
        const fileInfo = await loadFile(files[0]);
        setRightFile(fileInfo);
      }
    },
    [loadFile]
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
    [diffResult]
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
        const regions = diffResult.regions;

        if (e.shiftKey) {
          // Previous
          const prevIndex = currentRegionIndex <= 0 ? regions.length - 1 : currentRegionIndex - 1;
          handleNavigate(regions[prevIndex], prevIndex);
        } else {
          // Next
          const nextIndex = currentRegionIndex >= regions.length - 1 ? 0 : currentRegionIndex + 1;
          handleNavigate(regions[nextIndex], nextIndex);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [diffResult, currentRegionIndex, handleNavigate]);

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
            <div className="text-gray-500 text-xs uppercase tracking-wider mb-1">Original</div>
            <div className="text-gray-300 font-mono truncate">
              {leftFile?.name ?? "-"}
            </div>
            {leftFile && (
              <div className="text-gray-500 text-xs">
                {formatFileSize(leftFile.size)}
              </div>
            )}
          </div>
          <div>
            <div className="text-gray-500 text-xs uppercase tracking-wider mb-1">Modified</div>
            <div className="text-gray-300 font-mono truncate">
              {rightFile?.name ?? "-"}
            </div>
            {rightFile && (
              <div className="text-gray-500 text-xs">
                {formatFileSize(rightFile.size)}
              </div>
            )}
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
        <div className="text-xs text-gray-500">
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
    <ToolLayout title="Compare ROMs">
      <ToolContent
        rightSidebar={sidebarContent}
        rightSidebarWidth="280px"
        rightSidebarTitle="Info"
      >
        {/* No files loaded - show drop zones */}
        {!leftFile || !rightFile ? (
          <div className="flex flex-col lg:flex-row gap-4 h-full">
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
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div className="text-sm text-gray-500">
                    {formatFileSize(leftFile.size)}
                  </div>
                </div>
              ) : (
                <FileDropZone
                  onDrop={handleLeftDrop}
                  label="Drop original file"
                  className="flex-1"
                />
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
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div className="text-sm text-gray-500">
                    {formatFileSize(rightFile.size)}
                  </div>
                </div>
              ) : (
                <FileDropZone
                  onDrop={handleRightDrop}
                  label="Drop modified file"
                  className="flex-1"
                />
              )}
            </div>
          </div>
        ) : (
          /* Files loaded - show diff view */
          <div className="flex flex-col h-full">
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
                {summary && (
                  <span className="text-sm text-gray-400">{summary}</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* Swap button */}
                <button
                  onClick={handleSwap}
                  className="p-1.5 text-gray-400 hover:text-white transition-colors"
                  title="Swap files"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                </button>

                {/* Clear button */}
                <button
                  onClick={handleClear}
                  className="p-1.5 text-gray-400 hover:text-white transition-colors"
                  title="Clear files"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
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
      </ToolContent>
    </ToolLayout>
  );
}

export default CompareView;
