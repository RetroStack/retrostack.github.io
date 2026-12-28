/**
 * Binary Editor - edit-view empty state
 *
 * The editor with nothing open: a place to drop a file, the file browser, and
 * the two ways on from here that open no file (a new document, the library).
 * It said "No file loaded" over one button.
 *
 * @module tools/binary-editor/views/edit/components/EmptyState
 */
"use client";

import Link from "next/link";
import { Button } from "@/core/components/Button";
import { FileDropZone } from "@/core/components/FileDropZone";
import { MicrochipIcon } from "@/core/components/icons/TechIcons";
import { BINARY_EDITOR_PATH } from "@/tools/binary-editor/lib/library/documentActions";
import { ROM_FILE_ACCEPT } from "@/tools/binary-editor/lib/romFiles";

interface EmptyStateProps {
  /** Open the file browser, as the toolbar's Open File does */
  onOpenFile: () => void;
  /** Take a file that was dropped here */
  onFile: (file: File) => void;
}

const WAY_ON = "text-sm text-retro-cyan hover:text-retro-pink underline transition-colors";

export function EmptyState({ onOpenFile, onFile }: EmptyStateProps) {
  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="text-center">
        <FileDropZone
          onFiles={(files) => onFile(files[0]!)}
          accept={ROM_FILE_ACCEPT}
          ariaLabel="Drop a ROM file here, or click to browse"
          className={(isDragging) =>
            `px-10 py-8 mb-4 rounded-lg border-2 border-dashed cursor-pointer transition-colors ${
              isDragging ? "border-retro-cyan bg-retro-cyan/10" : "border-retro-grid/50 hover:border-retro-grid"
            }`
          }
        >
          {(isDragging) => (
            <>
              <MicrochipIcon className={`w-16 h-16 mx-auto mb-4 ${isDragging ? "text-retro-cyan" : "text-gray-600"}`} />
              <p className="text-gray-400">{isDragging ? "Drop file here" : "No file loaded"}</p>
              <p className="text-xs text-gray-400 mt-1">Drop a ROM file here, or click to browse</p>
            </>
          )}
        </FileDropZone>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Button variant="pink" onClick={onOpenFile}>
            Open File
          </Button>
          <Link href={`${BINARY_EDITOR_PATH}/add`} className={WAY_ON}>
            Create Empty
          </Link>
          <Link href={BINARY_EDITOR_PATH} className={WAY_ON}>
            Back to Library
          </Link>
        </div>
      </div>
    </div>
  );
}
