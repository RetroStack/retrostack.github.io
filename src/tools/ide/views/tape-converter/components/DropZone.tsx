"use client";

import React, { useCallback } from "react";
import { FileDropZone } from "@/core/components/FileDropZone";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { ACCEPTED_EXTENSIONS } from "@/tools/ide/lib/tape-converter/constants";

export default function DropZone() {
  const loadFile = useTapeConverterStore((s) => s.loadFile);
  const reset = useTapeConverterStore((s) => s.reset);
  const inputFileName = useTapeConverterStore((s) => s.inputFileName);

  const handleFiles = useCallback((files: FileList) => {
    reset();
    loadFile(files[0]!);
  }, [loadFile, reset]);

  const prompt = inputFileName
    ? "Drop another file to replace, or click to browse"
    : "Drop a tape file here, or click to browse";
  const supported = `Supported: ${ACCEPTED_EXTENSIONS.split(",").join(" ")}`;

  return (
    <FileDropZone
      onFiles={handleFiles}
      accept={ACCEPTED_EXTENSIONS}
      ariaLabel={`${prompt}. ${supported}`}
      className={(dragOver) =>
        `rounded-lg border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
          dragOver ? "border-blue-400 bg-blue-400/5" : "border-retro-grid/50 hover:border-retro-grid"
        }`
      }
      style={(dragOver) => ({ background: dragOver ? undefined : "var(--surface-secondary)" })}
    >
      {/* Cassette icon */}
      <svg width="48" height="48" viewBox="0 0 48 48" className="mx-auto mb-3 opacity-40">
        <rect x="4" y="10" width="40" height="28" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="17" cy="24" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="31" cy="24" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 24 Q24 32 36 24" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" />
      </svg>

      <p className="text-sm text-text-muted mb-1">{prompt}</p>
      <p className="text-xs text-text-muted">{supported}</p>
    </FileDropZone>
  );
}
