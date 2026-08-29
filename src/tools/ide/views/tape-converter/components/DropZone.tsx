"use client";

import React, { useCallback, useRef, useState } from "react";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { ACCEPTED_EXTENSIONS } from "@/tools/ide/lib/tape-converter/constants";

export default function DropZone() {
  const loadFile = useTapeConverterStore((s) => s.loadFile);
  const reset = useTapeConverterStore((s) => s.reset);
  const inputFileName = useTapeConverterStore((s) => s.inputFileName);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback((file: File) => {
    reset();
    loadFile(file);
  }, [loadFile, reset]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }, [handleFile]);

  return (
    <div
      className={`rounded-lg border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
        dragOver ? "border-blue-400 bg-blue-400/5" : "border-retro-grid/50 hover:border-retro-grid"
      }`}
      style={{ background: dragOver ? undefined : "var(--surface-secondary)" }}
      onClick={() => fileInputRef.current?.click()}
      onDrop={handleDrop}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
    >
      {/* Cassette icon */}
      <svg width="48" height="48" viewBox="0 0 48 48" className="mx-auto mb-3 opacity-40">
        <rect x="4" y="10" width="40" height="28" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="17" cy="24" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="31" cy="24" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 24 Q24 32 36 24" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" />
      </svg>

      <p className="text-sm text-text-muted mb-1">
        {inputFileName
          ? "Drop another file to replace, or click to browse"
          : "Drop a tape file here, or click to browse"}
      </p>
      <p className="text-xs text-text-muted">
        Supported: {ACCEPTED_EXTENSIONS.split(",").join(" ")}
      </p>

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_EXTENSIONS}
        className="hidden"
        onChange={handleChange}
      />
    </div>
  );
}
