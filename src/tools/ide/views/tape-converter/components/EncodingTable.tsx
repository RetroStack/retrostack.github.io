"use client";

import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { encodingAdapters } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import { formatSize } from "@/tools/ide/lib/tape-converter/convert";

const dlBtnClass =
  "px-2 py-0.5 rounded text-xs font-mono border border-gray-600 hover:bg-white/10 disabled:opacity-20 disabled:cursor-not-allowed transition-colors";

export default function EncodingTable() {
  const convertReEncoded = useTapeConverterStore((s) => s.convertReEncoded);
  const downloadResult = useTapeConverterStore((s) => s.downloadResult);
  const conversionCache = useTapeConverterStore((s) => s.conversionCache);
  const convertingId = useTapeConverterStore((s) => s.convertingId);
  const conversionErrors = useTapeConverterStore((s) => s.conversionErrors);
  const convertAll = useTapeConverterStore((s) => s.convertAll);

  function handleDownload(targetId: string, outputFormat: "wav" | "csw") {
    const key = `re-${targetId}-${outputFormat}`;
    if (!conversionCache.has(key)) {
      convertReEncoded(targetId, outputFormat);
      setTimeout(() => {
        useTapeConverterStore.getState().downloadResult(key);
      }, 10);
    } else {
      downloadResult(key);
    }
  }

  return (
    <div>
      <div className="text-xs text-gray-400 mb-2">Target Encodings</div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-gray-500 border-b" style={{ borderColor: "#2a2a4a" }}>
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
                  className="border-b hover:bg-white/5"
                  style={{ borderColor: "#1a1a2e" }}
                >
                  <td className="py-1.5 text-gray-300">{adapter.name}</td>
                  <td className="py-1.5 text-gray-500">{adapter.system}</td>
                  <td className="py-1.5 text-gray-600 font-mono" style={{ fontSize: "10px" }}>
                    {adapter.method}
                  </td>
                  <td className="py-1.5 text-center">
                    <button
                      className={dlBtnClass}
                      onClick={() => handleDownload(adapter.id, "wav")}
                      disabled={convertingId === wavKey}
                      title={wavError ?? (wavResult ? formatSize(wavResult.size) : "Convert to WAV")}
                    >
                      {convertingId === wavKey ? "..." : wavError ? "ERR" : "WAV"}
                    </button>
                  </td>
                  <td className="py-1.5 text-center">
                    <button
                      className={dlBtnClass}
                      onClick={() => handleDownload(adapter.id, "csw")}
                      disabled={convertingId === cswKey}
                      title={cswError ?? (cswResult ? formatSize(cswResult.size) : "Convert to CSW")}
                    >
                      {convertingId === cswKey ? "..." : cswError ? "ERR" : "CSW"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3">
        <button
          className="px-3 py-1.5 rounded text-xs font-mono border border-gray-600 hover:bg-white/10 transition-colors"
          onClick={() => void convertAll()}
        >
          Convert All
        </button>
      </div>
    </div>
  );
}
