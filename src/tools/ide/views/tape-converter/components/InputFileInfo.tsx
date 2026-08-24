"use client";

import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { formatSize, formatDuration } from "@/tools/ide/lib/tape-converter/convert";
import ContentTabs from "./ContentTabs";

export default function InputFileInfo() {
  const fileName = useTapeConverterStore((s) => s.inputFileName);
  const fileSize = useTapeConverterStore((s) => s.inputFileSize);
  const formatName = useTapeConverterStore((s) => s.formatName);
  const transitionCount = useTapeConverterStore((s) => s.transitionCount);
  const duration = useTapeConverterStore((s) => s.estimatedDurationSec);

  return (
    <div className="rounded-lg border p-4" style={{ background: "#1a1a2e", borderColor: "#2a2a4a" }}>
      <h2 className="text-sm font-semibold text-gray-300 mb-3">Input File</h2>

      <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm mb-4">
        <div>
          <span className="text-gray-500">File: </span>
          <span className="text-gray-200 font-mono">{fileName}</span>
        </div>
        <div>
          <span className="text-gray-500">Size: </span>
          <span className="text-gray-200">{formatSize(fileSize)}</span>
        </div>
        <div>
          <span className="text-gray-500">Format: </span>
          <span className="text-blue-400">{formatName}</span>
        </div>
        <div>
          <span className="text-gray-500">Duration: </span>
          <span className="text-gray-200">{formatDuration(duration)}</span>
        </div>
        <div>
          <span className="text-gray-500">Transitions: </span>
          <span className="text-gray-200">{transitionCount.toLocaleString()}</span>
        </div>
      </div>

      {/* Tabbed content area */}
      <ContentTabs />
    </div>
  );
}
