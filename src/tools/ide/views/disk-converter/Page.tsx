"use client";

import { useCallback } from "react";
import { PageLayout } from "@/layout/PageLayout";
import { useDiskConverterStore } from "@/tools/ide/store/disk-converter-store";
import { DISK_FORMATS } from "@/tools/ide/lib/disk-converter/convert";
import { convertOpenImage, openDiskImage } from "@/tools/ide/lib/disk-converter/session";
import { useDiskConverterAgentTools } from "@/tools/ide/views/disk-converter/useDiskConverterAgentTools";
import DropZone from "./components/DropZone";
import { downloadBytes } from "@/core/lib/downloadFile";
import { formatFileSize } from "@/core/lib/utils/formatting";

export function Page() {
  const inputFileName = useDiskConverterStore((s) => s.inputFileName);
  const inputFileSize = useDiskConverterStore((s) => s.inputFileSize);
  const inputFormatId = useDiskConverterStore((s) => s.inputFormatId);
  const inputFormatName = useDiskConverterStore((s) => s.inputFormatName);
  const inputDiskInfo = useDiskConverterStore((s) => s.inputDiskInfo);
  const conversions = useDiskConverterStore((s) => s.conversions);
  const parseError = useDiskConverterStore((s) => s.parseError);
  const convertError = useDiskConverterStore((s) => s.convertError);

  const handleFile = useCallback((name: string, data: Uint8Array) => {
    openDiskImage(name, data);
  }, []);

  const handleConvert = useCallback((targetId: string) => {
    const converted = convertOpenImage(targetId);
    if (!converted) return;
    // See persistence.downloadBinary — BlobPart needs an ArrayBuffer-backed view.
    downloadBytes(converted.bytes, converted.fileName);
  }, []);

  const handleReset = useCallback(() => {
    useDiskConverterStore.getState().reset();
  }, []);

  useDiskConverterAgentTools();

  const targets = DISK_FORMATS.filter((f) => f.id !== inputFormatId);
  /** Whether a conversion has anything to say for itself: a refusal, or something it would lose. */
  const noted = (id: string) => Boolean(conversions[id]?.refused) || (conversions[id]?.losses.length ?? 0) > 0;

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
                <span className="text-text-primary">{formatFileSize(inputFileSize)}</span>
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
                {targets.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => handleConvert(f.id)}
                    disabled={Boolean(conversions[f.id]?.refused)}
                    aria-describedby={noted(f.id) ? `conversion-note-${f.id}` : undefined}
                    className="px-4 py-2 rounded bg-retro-grid/30 border border-retro-grid/50 text-sm text-text-primary hover:bg-retro-grid/50 hover:border-retro-grid transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-retro-grid/30 disabled:hover:border-retro-grid/50"
                  >
                    Download {f.id.toUpperCase()} ({f.extension})
                  </button>
                ))}
              </div>
              {/* What each conversion would lose, said before it is made: it used to be dropped without a word. */}
              {targets.some((f) => noted(f.id)) && (
                <ul aria-label="What converting this disk would lose" className="mt-3 space-y-2 text-xs text-text-secondary">
                  {targets.filter((f) => noted(f.id)).map((f) => (
                    <li key={f.id} id={`conversion-note-${f.id}`} className="border-l-2 border-status-warn pl-3">
                      <span className="font-medium text-text-primary">{f.name}</span>{" "}
                      {conversions[f.id].refused ? (
                        <>cannot be written. {conversions[f.id].refused}</>
                      ) : (
                        <>
                          will not hold everything on this disk.
                          {conversions[f.id].losses.map((loss) => (
                            <span key={loss} className="block">{loss}</span>
                          ))}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {/* Why the last conversion failed. Here, with the buttons: the disk above it is still open. */}
              {convertError && (
                <p role="alert" className="mt-3 text-xs text-status-error">
                  {convertError}
                </p>
              )}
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
              <span className="text-text-secondary font-medium">JV3</span> &mdash; Flexible TRS-80 format. A table of up to 2901 sectors, each with its own size, density, side and data mark.
            </div>
            <div>
              <span className="text-text-secondary font-medium">DMK</span> &mdash; Raw track-level format: each track as it was written, with its address marks, gaps and CRC bytes. It can hold what the other two cannot.
            </div>
            <div>
              <span className="text-text-secondary font-medium">DSK</span> &mdash; A name and not a format: JV1, JV3 and DMK images are all passed around as .dsk. The converter reads the file itself to tell which it is.
            </div>
            <div>
              <span className="text-text-secondary font-medium">What the converter writes</span> &mdash; Whichever format it writes, the image is one side, in 256-byte sectors with normal data marks; and single density, except a DMK, which keeps each sector&apos;s own. Where a disk holds more than that, the conversion says what it would lose before you make it, and is not offered where the result could not be read back.
            </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
