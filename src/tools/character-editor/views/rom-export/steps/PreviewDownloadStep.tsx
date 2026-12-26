"use client";

import Link from "next/link";
import { Button } from "@/core/components/Button";
import { formatCount } from "@/core/lib/utils/formatting";
import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { exportFilename } from "@/tools/character-editor/lib/export/buildRomExport";
import { formatWords, getRomColor } from "@/tools/character-editor/lib/export/wizardTypes";
import { TextInput } from "@/core/components/TextInput";
import { ExportFilePreview } from "@/tools/character-editor/views/rom-export/components/ExportFilePreview";
import { useExportFilePreview } from "@/tools/character-editor/views/rom-export/useExportFilePreview";
import { CopyIcon } from "@/core/components/icons/ActionIcons";

interface PreviewDownloadStepProps {
  wizard: UseExportWizardReturn;
}

/**
 * Format byte size for display
 */
function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Step 4: Preview and Download
 */
export function PreviewDownloadStep({ wizard }: PreviewDownloadStepProps) {
  const { roms, exportFormat, formatOptions, filename, setFilename, sizeLine, isMultiRom, exported, goToStep, backNavigation } = wizard;

  // The name Download saves under, asked of the builder's own rule. Worked out here from the
  // format alone it said ".pdf" for a sheet saved as ".png", and ".h" for a zip of headers.
  const placeholderFilename = exportFilename("export", formatOptions, roms.length);
  const displayFilename = filename ? exportFilename(filename, formatOptions, roms.length) : placeholderFilename;
  const filePreview = useExportFilePreview(wizard);

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* What Download saved, and the two ways on: the step had nothing to say of it but a toast. */}
      {exported && (
        <div
          role="status"
          aria-label="Export saved"
          className="lg:col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded border border-retro-cyan/40 bg-retro-cyan/10 px-4 py-3 text-sm text-gray-200"
        >
          <span>
            Saved <span className="text-retro-cyan">{exported.filename}</span> ({formatByteSize(exported.size)})
          </span>
          <div className="flex-1" />
          <Button variant="ghost" size="sm" onClick={() => goToStep(2)}>
            Export Another Format
          </Button>
          <Link href={backNavigation.url} className="text-retro-cyan hover:text-retro-pink transition-colors">
            {backNavigation.text}
          </Link>
        </div>
      )}

      {/* Left: Preview */}
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-gray-300">Preview</h3>

        <div className="card-retro p-4">
          <ExportFilePreview state={filePreview} filename={displayFilename} />

          {/* File info */}
          <div className="mt-4 pt-4 border-t border-retro-grid/30 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-gray-400">ROMs:</span>
              <span className="text-gray-300">{roms.length}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-400">Total Characters:</span>
              <span className="text-gray-300">{roms.reduce((sum, rom) => sum + rom.characterCount, 0)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-400">{sizeLine.label}:</span>
              <span className="text-gray-300">{formatByteSize(sizeLine.bytes)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Download options */}
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-gray-300">Download</h3>

        <div className="card-retro p-4 space-y-4">
          {/* Filename input */}
          <div>
            <label htmlFor="filename" className="block text-xs font-medium text-gray-400 mb-1">
              Filename
            </label>
            <TextInput
              type="text"
              id="filename"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder={placeholderFilename}
            />
            <p className="text-xs text-gray-400 mt-1">
              Will be saved as: <span className="text-retro-cyan">{displayFilename}</span>
            </p>
          </div>

          {/* ROM list summary */}
          <div>
            <h4 className="text-xs font-medium text-gray-400 mb-2">Included ROMs</h4>
            <div className="space-y-1 max-h-[200px] overflow-y-auto">
              {roms.map((rom) => {
                const color = getRomColor(rom.colorIndex);
                return (
                  <div key={rom.id} className="flex items-center gap-2 p-2 rounded bg-retro-dark/50">
                    <div className="w-2 h-6 rounded-sm" style={{ backgroundColor: color.value }} />
                    <span className="text-xs text-gray-300 truncate flex-1">{rom.name}</span>
                    <span className="text-xs text-gray-400">{formatCount(rom.characterCount, "char")}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Export format summary */}
          <div className="pt-4 border-t border-retro-grid/30">
            <h4 className="text-xs font-medium text-gray-400 mb-2">Export Settings</h4>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400">Format:</span>
                <span className="text-gray-300 capitalize">{formatWords(exportFormat)}</span>
              </div>
              {formatOptions.format === "binary" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Padding:</span>
                    <span className="text-gray-300 capitalize">{formatOptions.padding}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Bit Direction:</span>
                    <span className="text-gray-300 uppercase">{formatOptions.bitDirection}</span>
                  </div>
                  {isMultiRom && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Layout Mode:</span>
                      <span className="text-gray-300 capitalize">{formatOptions.layoutOptions.mode}</span>
                    </div>
                  )}
                </>
              )}
              {formatOptions.format === "source-code" && (
                <div className="flex justify-between">
                  <span className="text-gray-400">Language:</span>
                  <span className="text-gray-300">
                    {formatOptions.language === "c-header" ? "C/C++ Header" : "Assembly"}
                  </span>
                </div>
              )}
              {formatOptions.format === "png" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Scale:</span>
                    <span className="text-gray-300">{formatOptions.pngOptions.scale}x</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Columns:</span>
                    <span className="text-gray-300">{formatOptions.pngOptions.columns}</span>
                  </div>
                </>
              )}
              {formatOptions.format === "psf" && (
                <div className="flex justify-between">
                  <span className="text-gray-400">Unicode Table:</span>
                  <span className="text-gray-300">{formatOptions.unicodeTable ? "Yes" : "No"}</span>
                </div>
              )}
              {formatOptions.format === "bdf" && !isMultiRom && formatOptions.fontName && (
                <div className="flex justify-between gap-4">
                  <span className="text-gray-400">Font Name:</span>
                  <span className="text-gray-300 truncate">{formatOptions.fontName}</span>
                </div>
              )}
              {formatOptions.format === "reference-sheet" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Layout:</span>
                    <span className="text-gray-300 capitalize">{formatOptions.referenceSheetOptions.layout}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Output:</span>
                    <span className="text-gray-300 uppercase">{formatOptions.referenceSheetOptions.outputFormat}</span>
                  </div>
                </>
              )}
              {formatOptions.format === "json" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Pretty Print:</span>
                    <span className="text-gray-300">{formatOptions.prettyPrint ? "Yes" : "No"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Include Pixels:</span>
                    <span className="text-gray-300">{formatOptions.includePixelData ? "Yes" : "No"}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Copy to clipboard for source code */}
        {exportFormat === "source-code" && (
          <button
            onClick={() => wizard.copyToClipboard()}
            className="w-full py-2 text-sm text-gray-400 hover:text-retro-cyan border border-retro-grid/30 hover:border-retro-cyan rounded transition-colors flex items-center justify-center gap-2"
          >
            <CopyIcon className="w-4 h-4" />
            Copy to Clipboard
          </button>
        )}
      </div>
    </div>
  );
}
