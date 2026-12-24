"use client";

import { useState, useCallback } from "react";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { FileIcon, FileWithLinesIcon } from "@/core/components/icons/FileIcons";
import { ErrorIcon } from "@/core/components/icons/StatusIcons";
import { FileDropZone } from "@/core/components/FileDropZone";
import { binaryFileProblem, MAX_BINARY_FILE_SIZE } from "@/tools/character-editor/lib/import/importFiles";

export interface ImportDropZoneProps {
  /** Callback when a file is selected */
  onFileSelect: (file: File, data: ArrayBuffer) => void;
  /** Currently selected file */
  selectedFile?: File | null;
  /** Whether the component is in a loading state */
  loading?: boolean;
  /** Error message to display */
  error?: string | null;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Drag-and-drop file upload zone for binary ROM files
 */
export function ImportDropZone({
  onFileSelect,
  selectedFile,
  loading = false,
  error = null,
  className = "",
}: ImportDropZoneProps) {
  const [localError, setLocalError] = useState<string | null>(null);

  const displayError = error || localError;

  const handleFiles = useCallback(
    async (files: FileList) => {
      const file = files[0];
      setLocalError(null);

      // A file of any name: a ROM dump has no extension of its own. It is called after its
      // socket (901225-01.u5), after the tool that made it (.64c), or nothing at all.

      const problem = binaryFileProblem(file);
      if (problem) {
        setLocalError(problem);
        return;
      }

      // Read file
      try {
        const data = await file.arrayBuffer();
        onFileSelect(file, data);
      } catch {
        setLocalError("Failed to read file. Please try again.");
      }
    },
    [onFileSelect],
  );

  return (
    <div className={className}>
      <FileDropZone
        onFiles={handleFiles}
        ariaLabel="Drop a ROM file or click to browse"
        className={(isDragging) => `
          relative flex flex-col items-center justify-center
          p-8 sm:p-12
          border-2 border-dashed rounded-lg
          cursor-pointer
          transition-all
          ${
            isDragging
              ? "border-retro-cyan bg-retro-cyan/10"
              : selectedFile
                ? "border-retro-pink/50 bg-retro-pink/5"
                : "border-retro-grid/50 hover:border-retro-cyan/50 bg-retro-navy/30"
          }
          ${displayError ? "border-red-500/50 bg-red-500/5" : ""}
          ${loading ? "pointer-events-none opacity-50" : ""}
        `}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-gray-400">Reading file...</span>
          </div>
        ) : selectedFile ? (
          <div className="flex flex-col items-center gap-3">
            {/* File icon */}
            <div className="w-16 h-16 rounded-lg bg-retro-pink/20 flex items-center justify-center">
              <FileIcon className="w-8 h-8 text-retro-pink" />
            </div>

            {/* File info */}
            <div className="text-center">
              <p className="text-sm font-medium text-gray-200 truncate max-w-[200px]">{selectedFile.name}</p>
              <p className="text-xs text-gray-400">{formatFileSize(selectedFile.size)}</p>
            </div>

            {/* Change file link */}
            <button type="button" className="text-xs text-retro-cyan hover:text-retro-pink transition-colors">
              Choose a different file
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            {/* Upload icon */}
            <div className="w-16 h-16 rounded-full bg-retro-cyan/20 flex items-center justify-center">
              <FileWithLinesIcon className="w-8 h-8 text-retro-cyan" />
            </div>

            {/* Instructions */}
            <div className="text-center">
              <p className="text-sm text-gray-300">Drag and drop a ROM file here</p>
              <p className="text-xs text-gray-400 mt-1">or click to browse</p>
            </div>

            {/* Accepted formats */}
            <div className="text-[10px] text-gray-400">Any ROM dump, whatever its extension, up to {formatFileSize(MAX_BINARY_FILE_SIZE)}</div>
          </div>
        )}
      </FileDropZone>

      {/* Error message */}
      {displayError && (
        <div role="alert" className="mt-3 flex items-center gap-2 text-sm text-red-400">
          <ErrorIcon className="w-4 h-4 flex-shrink-0" />
          <span>{displayError}</span>
        </div>
      )}
    </div>
  );
}
