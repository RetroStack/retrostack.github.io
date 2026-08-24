"use client";

import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { formatSize } from "@/tools/ide/lib/tape-converter/convert";

const btnClass =
  "px-3 py-1.5 rounded text-xs font-mono border border-gray-600 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors";

export default function DirectConversion() {
  const convertDirect = useTapeConverterStore((s) => s.convertDirect);
  const downloadResult = useTapeConverterStore((s) => s.downloadResult);
  const conversionCache = useTapeConverterStore((s) => s.conversionCache);
  const convertingId = useTapeConverterStore((s) => s.convertingId);
  const conversionErrors = useTapeConverterStore((s) => s.conversionErrors);

  const wavResult = conversionCache.get("direct-wav");
  const cswResult = conversionCache.get("direct-csw");
  const wavError = conversionErrors.get("direct-wav");
  const cswError = conversionErrors.get("direct-csw");

  function handleDownload(formatId: "wav" | "csw") {
    const key = `direct-${formatId}`;
    if (!conversionCache.has(key)) {
      convertDirect(formatId);
      // Download after conversion (next tick)
      setTimeout(() => {
        useTapeConverterStore.getState().downloadResult(key);
      }, 10);
    } else {
      downloadResult(key);
    }
  }

  return (
    <div className="rounded-lg border p-4" style={{ background: "#1a1a2e", borderColor: "#2a2a4a" }}>
      <h2 className="text-sm font-semibold text-gray-300 mb-1">Direct Conversion</h2>
      <p className="text-xs text-gray-500 mb-3">Preserves exact transition timing from the source file</p>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm text-gray-300">WAV</span>
            <span className="text-xs text-gray-500 ml-2">44.1 kHz, 16-bit PCM</span>
            {wavResult && (
              <span className="text-xs text-gray-500 ml-2">{formatSize(wavResult.size)}</span>
            )}
            {wavError && <span className="text-xs text-red-400 ml-2">{wavError}</span>}
          </div>
          <button
            className={btnClass}
            onClick={() => handleDownload("wav")}
            disabled={convertingId === "direct-wav"}
          >
            {convertingId === "direct-wav" ? "Converting..." : wavResult ? "Download WAV" : "Convert & Download WAV"}
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <span className="text-sm text-gray-300">CSW</span>
            <span className="text-xs text-gray-500 ml-2">RLE-compressed transitions</span>
            {cswResult && (
              <span className="text-xs text-gray-500 ml-2">{formatSize(cswResult.size)}</span>
            )}
            {cswError && <span className="text-xs text-red-400 ml-2">{cswError}</span>}
          </div>
          <button
            className={btnClass}
            onClick={() => handleDownload("csw")}
            disabled={convertingId === "direct-csw"}
          >
            {convertingId === "direct-csw" ? "Converting..." : cswResult ? "Download CSW" : "Convert & Download CSW"}
          </button>
        </div>
      </div>
    </div>
  );
}
