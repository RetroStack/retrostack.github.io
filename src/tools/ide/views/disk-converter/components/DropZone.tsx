"use client";

import { useCallback, useState, useRef } from "react";
import { readFileBytes } from "@/tools/ide/lib/read-file";

interface DropZoneProps {
  onFile: (name: string, data: Uint8Array) => void;
}

export default function DropZone({ onFile }: DropZoneProps) {
  const [dragging, setDragging] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    (file: File) => {
      setReadError(null);
      readFileBytes(file).then(
        (data) => onFile(file.name, data),
        (e: Error) => setReadError(e.message),
      );
    },
    [onFile]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
        dragging
          ? "border-blue-400 bg-blue-900/20"
          : "border-[#3a3a5a] hover:border-[#5a5a7a]"
      }`}
    >
      <p className="text-gray-400">
        Drop a disk image here or click to browse
      </p>
      <p className="text-xs text-gray-600 mt-2">
        Supported: .jv1, .jv3, .dmk, .dsk
      </p>
      {readError && <p className="text-xs text-red-400 mt-2">{readError}</p>}
      <input
        ref={inputRef}
        type="file"
        accept=".jv1,.jv3,.dmk,.dsk"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
    </div>
  );
}
