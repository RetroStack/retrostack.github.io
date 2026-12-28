"use client";

import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { formatFileSize } from "@/core/lib/utils/formatting";

const dlBtnClass =
  "px-2 py-0.5 rounded text-xs font-mono border border-retro-grid/50 hover:bg-retro-purple/30 disabled:opacity-20 disabled:cursor-not-allowed transition-colors";

export default function EncodingTable() {
  const convertAndDownload = useTapeConverterStore((s) => s.convertAndDownload);
  const conversionCache = useTapeConverterStore((s) => s.conversionCache);
  const convertingId = useTapeConverterStore((s) => s.convertingId);
  const conversionErrors = useTapeConverterStore((s) => s.conversionErrors);
  const convertAll = useTapeConverterStore((s) => s.convertAll);

  const handleDownload = (targetId: string, outputFormat: "wav" | "csw") => void convertAndDownload(`re-${targetId}-${outputFormat}`);

  // Each conversion that failed, with why. The reason was the tooltip of a
  // button that read ERR, which a touch screen never shows.
  const failures = encodingAdapters.flatMap((adapter) =>
    (["wav", "csw"] as const).flatMap((format) => {
      const reason = conversionErrors.get(`re-${adapter.id}-${format}`);
      return reason ? [`${adapter.name} to ${format.toUpperCase()}: ${reason}`] : [];
    }),
  );

  return (
    <div>
      <div className="text-xs text-text-muted mb-2">Target Encodings</div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-muted border-b border-retro-grid/50">
              <th className="text-left py-1.5 font-normal">Encoding</th>
              <th className="text-left py-1.5 font-normal">System</th>
              <th className="text-left py-1.5 font-normal">Method</th>
              <th className="text-center py-1.5 font-normal w-24">WAV</th>
              <th className="text-center py-1.5 font-normal w-24">CSW</th>
            </tr>
          </thead>
          <tbody>
            {encodingAdapters.map((adapter) => {
              const wavKey = `re-${adapter.id}-wav`;
              const cswKey = `re-${adapter.id}-csw`;
              const wavResult = conversionCache.get(wavKey);
              const cswResult = conversionCache.get(cswKey);
              const wavError = conversionErrors.get(wavKey);
              const cswError = conversionErrors.get(cswKey);

              return (
                <tr
                  key={adapter.id}
                  className="border-b border-retro-grid/30 hover:bg-retro-purple/20"
                >
                  <td className="py-1.5 text-text-secondary">{adapter.name}</td>
                  <td className="py-1.5 text-text-muted">{adapter.system}</td>
                  <td className="py-1.5 text-text-muted font-mono" style={{ fontSize: "10px" }}>
                    {adapter.method}
                  </td>
                  <td className="py-1.5 text-center">
                    <button
                      className={dlBtnClass}
                      onClick={() => handleDownload(adapter.id, "wav")}
                      disabled={convertingId === wavKey}
                      title={wavError ?? (wavResult ? formatFileSize(wavResult.size) : "Convert to WAV")}
                    >
                      {convertingId === wavKey ? "..." : wavError ? "ERR" : "WAV"}
                    </button>
                    {/* The size in words: a tooltip is all it was, and a touch screen shows none. */}
                    {wavResult && <span className="block text-[10px] text-text-muted">{formatFileSize(wavResult.size)}</span>}
                  </td>
                  <td className="py-1.5 text-center">
                    <button
                      className={dlBtnClass}
                      onClick={() => handleDownload(adapter.id, "csw")}
                      disabled={convertingId === cswKey}
                      title={cswError ?? (cswResult ? formatFileSize(cswResult.size) : "Convert to CSW")}
                    >
                      {convertingId === cswKey ? "..." : cswError ? "ERR" : "CSW"}
                    </button>
                    {cswResult && <span className="block text-[10px] text-text-muted">{formatFileSize(cswResult.size)}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {failures.length > 0 && (
        <ul role="alert" className="mt-2 text-xs text-status-error">
          {failures.map((failure) => (
            <li key={failure}>{failure}</li>
          ))}
        </ul>
      )}

      <div className="mt-3">
        <button
          className="px-3 py-1.5 rounded text-xs font-mono border border-retro-grid/50 hover:bg-retro-purple/30 transition-colors"
          onClick={() => void convertAll()}
        >
          Convert All
        </button>
      </div>
    </div>
  );
}
