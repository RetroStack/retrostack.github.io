"use client";

import { useCallback, useState } from "react";
import { FileDropZone } from "@/core/components/FileDropZone";
import { DISK_IMAGE_EXTENSIONS } from "@/tools/ide/lib/blank-disk";
import { readFileBytes } from "@/tools/ide/lib/read-file";

interface DropZoneProps {
  onFile: (name: string, data: Uint8Array) => void;
}

const PROMPT = "Drop a disk image here or click to browse";
const SUPPORTED = `Supported: ${DISK_IMAGE_EXTENSIONS.join(", ")}`;

export default function DropZone({ onFile }: DropZoneProps) {
  const [readError, setReadError] = useState<string | null>(null);

  const handleFiles = useCallback(
    (files: FileList) => {
      const file = files[0]!;
      setReadError(null);
      readFileBytes(file).then(
        (data) => onFile(file.name, data),
        (e: Error) => setReadError(e.message),
      );
    },
    [onFile]
  );

  return (
    <FileDropZone
      onFiles={handleFiles}
      accept={DISK_IMAGE_EXTENSIONS.join(",")}
      // The zone is a button, and a button is read by its name: the error is part of it while there is one.
      ariaLabel={[PROMPT, SUPPORTED, readError].filter(Boolean).join(". ")}
      className={(dragging) =>
        `border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
          dragging
            ? "border-blue-400 bg-blue-900/20"
            : "border-retro-grid/50 hover:border-retro-grid"
        }`
      }
    >
      <p className="text-text-muted">
        {PROMPT}
      </p>
      <p className="text-xs text-text-muted mt-2">
        {SUPPORTED}
      </p>
      {readError && <p className="text-xs text-status-error mt-2">{readError}</p>}
    </FileDropZone>
  );
}
