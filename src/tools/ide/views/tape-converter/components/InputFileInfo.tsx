"use client";

import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { formatDuration } from "@/tools/ide/lib/tape-converter/convert";
import { formatFileSize } from "@/core/lib/utils/formatting";
import ContentTabs from "./ContentTabs";

export default function InputFileInfo() {
  const fileName = useTapeConverterStore((s) => s.inputFileName);
  const fileSize = useTapeConverterStore((s) => s.inputFileSize);
  const formatName = useTapeConverterStore((s) => s.formatName);
  const transitionCount = useTapeConverterStore((s) => s.transitionCount);
  const duration = useTapeConverterStore((s) => s.estimatedDurationSec);

  return (
    <div className="rounded-lg border border-retro-grid/50 bg-retro-navy/50 p-4">
      <h2 className="text-sm font-semibold text-text-secondary mb-3">Input File</h2>

      <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm mb-4">
        <div>
          <span className="text-text-muted">File: </span>
          <span className="text-text-primary font-mono">{fileName}</span>
        </div>
        <div>
          <span className="text-text-muted">Size: </span>
          <span className="text-text-primary">{formatFileSize(fileSize)}</span>
        </div>
        <div>
          <span className="text-text-muted">Format: </span>
          <span className="text-status-info">{formatName}</span>
        </div>
        <div>
          <span className="text-text-muted">Duration: </span>
          <span className="text-text-primary">{formatDuration(duration)}</span>
        </div>
        <div>
          <span className="text-text-muted">Transitions: </span>
          <span className="text-text-primary">{transitionCount.toLocaleString()}</span>
        </div>
      </div>

      {/* Tabbed content area */}
      <ContentTabs />
    </div>
  );
}
