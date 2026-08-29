"use client";

import { useCallback } from "react";
import { PageLayout } from "@/layout/PageLayout";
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
    <PageLayout
      title="Disk Format Converter"
      titleColor="cyan"
      description="Convert between TRS-80 floppy disk image formats"
      backUrl="/tools"
      backText="Back to Tools"
      containerSize="narrow"
    >
      <div className="space-y-6">
        {/* Drop Zone */}
        <DropZone onFile={handleFile} />

        {/* Parse Error */}
        {parseError && (
          <div className="px-4 py-3 rounded bg-status-error/15 border border-status-error/40 text-status-error text-sm">
            {parseError}
          </div>
        )}

        {/* Input File Info */}
        {inputFormatId && inputDiskInfo && (
          <div className="rounded-lg border border-retro-grid/50 bg-retro-navy/50 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-text-primary">{inputFileName}</h2>
              <button
                onClick={handleReset}
                className="text-xs text-text-muted hover:text-text-primary transition-colors"
              >
                Clear
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div>
                <span className="text-text-muted text-xs block">Format</span>
                <span className="text-text-primary">{inputFormatName}</span>
              </div>
              <div>
                <span className="text-text-muted text-xs block">File Size</span>
                <span className="text-text-primary">{formatBytes(inputFileSize)}</span>
              </div>
              <div>
                <span className="text-text-muted text-xs block">Tracks</span>
                <span className="text-text-primary">{inputDiskInfo.tracks}</span>
              </div>
              <div>
                <span className="text-text-muted text-xs block">Sectors/Track</span>
                <span className="text-text-primary">{inputDiskInfo.sectorsPerTrack}</span>
              </div>
            </div>

            {/* Convert Buttons */}
            <div>
              <h3 className="text-sm font-medium text-text-muted mb-2">Convert to:</h3>
              <div className="flex flex-wrap gap-2">
                {DISK_FORMATS.filter((f) => f.id !== inputFormatId).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => handleConvert(f.id)}
                    className="px-4 py-2 rounded bg-retro-grid/30 border border-retro-grid/50 text-sm text-text-primary hover:bg-retro-grid/50 hover:border-retro-grid transition-colors"
                  >
                    {f.name} ({f.extension})
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Format Reference */}
        <div className="rounded-lg border border-retro-grid/50 bg-retro-navy/50 p-5">
          <h2 className="text-sm font-semibold text-text-secondary mb-3">Supported Formats</h2>
          <div className="space-y-3 text-xs text-text-muted">
            <div>
              <span className="text-text-secondary font-medium">JV1</span> &mdash; Simplest TRS-80 format. Raw sequential sectors, 256 bytes each, 10 sectors/track. No headers or metadata.
            </div>
            <div>
              <span className="text-text-secondary font-medium">JV3</span> &mdash; Flexible TRS-80 format. Header with up to 2901 sector entries supporting variable sector sizes, single/double density, and double-sided disks.
            </div>
            <div>
              <span className="text-text-secondary font-medium">DMK</span> &mdash; Raw track-level format preserving exact sector layout including address marks, gaps, and CRC bytes. Highest fidelity for TRS-80 disk images.
            </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
