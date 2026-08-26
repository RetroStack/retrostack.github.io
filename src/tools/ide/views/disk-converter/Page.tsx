"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";
import { detectAndParse, convertDisk, formatBytes, DISK_FORMATS } from "@/tools/ide/lib/disk-converter/convert";
import DropZone from "./components/DropZone";
import { triggerDownload } from "@/core/lib/download";

export function Page() {
  const inputFileName = useDiskConverterStore((s) => s.inputFileName);
  const inputFileSize = useDiskConverterStore((s) => s.inputFileSize);
  const inputFormatId = useDiskConverterStore((s) => s.inputFormatId);
  const inputFormatName = useDiskConverterStore((s) => s.inputFormatName);
  const inputDiskInfo = useDiskConverterStore((s) => s.inputDiskInfo);
  const parseError = useDiskConverterStore((s) => s.parseError);

  const handleFile = useCallback((name: string, data: Uint8Array) => {
    const store = useDiskConverterStore.getState();
    store.loadFile(name, data);

    try {
      const result = detectAndParse(data, name);
      // A file that is not a disk image reports why rather than being parsed
      // into a plausible-looking zero-track disk and offered for conversion.
      if ("error" in result) {
        store.setParseError(result.error);
        return;
      }
      store.setInputFormat(result.formatId, result.formatName, result.info);
    } catch (e) {
      store.setParseError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const handleConvert = useCallback((targetId: string) => {
    const store = useDiskConverterStore.getState();
    const data = store._inputData;
    const sourceFormat = store.inputFormatId;
    if (!data || !sourceFormat) return;

    try {
      const converted = convertDisk(data, sourceFormat, targetId);
      const target = DISK_FORMATS.find((f) => f.id === targetId);
      const baseName = store.inputFileName?.replace(/\.[^.]+$/, "") ?? "disk";
      const fileName = baseName + (target?.extension ?? ".bin");

      // Download
      // See persistence.downloadBinary — BlobPart needs an ArrayBuffer-backed view.
      triggerDownload(new Blob([new Uint8Array(converted)], { type: "application/octet-stream" }), fileName);
    } catch (e) {
      useDiskConverterStore.getState().setParseError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const handleReset = useCallback(() => {
    useDiskConverterStore.getState().reset();
  }, []);

  return (
    <div className="force-dark min-h-screen" style={{ background: "#0a0a1a", color: "#e0e0e0" }}>
      {/* Header */}
      <header
        className="flex items-center justify-between px-6 py-4 border-b"
        style={{ borderColor: "#2a2a4a" }}
      >
        <div>
          <h1 className="text-xl font-bold tracking-tight">Disk Format Converter</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Convert between TRS-80 floppy disk image formats
          </p>
        </div>
        <Link
          href="/tools/ide/"
          className="text-sm text-gray-400 hover:text-gray-200"
        >
          &larr; Back to IDE
        </Link>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        {/* Drop Zone */}
        <DropZone onFile={handleFile} />

        {/* Parse Error */}
        {parseError && (
          <div className="px-4 py-3 rounded bg-red-900/30 border border-red-800 text-red-300 text-sm">
            {parseError}
          </div>
        )}

        {/* Input File Info */}
        {inputFormatId && inputDiskInfo && (
          <div className="rounded-lg border border-[#2a2a4a] bg-[#1a1a2e] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{inputFileName}</h2>
              <button
                onClick={handleReset}
                className="text-xs text-gray-500 hover:text-gray-300"
              >
                Clear
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div>
                <span className="text-gray-500 text-xs block">Format</span>
                <span className="text-gray-200">{inputFormatName}</span>
              </div>
              <div>
                <span className="text-gray-500 text-xs block">File Size</span>
                <span className="text-gray-200">{formatBytes(inputFileSize)}</span>
              </div>
              <div>
                <span className="text-gray-500 text-xs block">Tracks</span>
                <span className="text-gray-200">{inputDiskInfo.tracks}</span>
              </div>
              <div>
                <span className="text-gray-500 text-xs block">Sectors/Track</span>
                <span className="text-gray-200">{inputDiskInfo.sectorsPerTrack}</span>
              </div>
            </div>

            {/* Convert Buttons */}
            <div>
              <h3 className="text-sm font-medium text-gray-400 mb-2">Convert to:</h3>
              <div className="flex flex-wrap gap-2">
                {DISK_FORMATS.filter((f) => f.id !== inputFormatId).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => handleConvert(f.id)}
                    className="px-4 py-2 rounded bg-[#2a2a4a] border border-[#3a3a5a] text-sm text-gray-200 hover:bg-[#3a3a5a] hover:border-[#5a5a7a] transition-colors"
                  >
                    {f.name} ({f.extension})
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Format Reference */}
        <div className="rounded-lg border border-[#2a2a4a] bg-[#1a1a2e] p-5">
          <h2 className="text-sm font-semibold text-gray-300 mb-3">Supported Formats</h2>
          <div className="space-y-3 text-xs text-gray-400">
            <div>
              <span className="text-gray-300 font-medium">JV1</span> &mdash; Simplest TRS-80 format. Raw sequential sectors, 256 bytes each, 10 sectors/track. No headers or metadata.
            </div>
            <div>
              <span className="text-gray-300 font-medium">JV3</span> &mdash; Flexible TRS-80 format. Header with up to 2901 sector entries supporting variable sector sizes, single/double density, and double-sided disks.
            </div>
            <div>
              <span className="text-gray-300 font-medium">DMK</span> &mdash; Raw track-level format preserving exact sector layout including address marks, gaps, and CRC bytes. Highest fidelity for TRS-80 disk images.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
