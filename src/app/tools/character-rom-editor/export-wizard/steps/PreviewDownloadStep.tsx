"use client";

import { useMemo } from "react";
import { UseExportWizardReturn } from "@/hooks/character-editor/useExportWizard";
import { getRomColor } from "@/lib/character-editor/exports/wizardTypes";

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
  const {
    roms,
    exportFormat,
    formatOptions,
    filename,
    setFilename,
    totalSize,
    isMultiRom,
  } = wizard;

  // Get file extension based on format
  const fileExtension = useMemo(() => {
    switch (exportFormat) {
      case "binary":
        return ".bin";
      case "source-code":
        return formatOptions.format === "source-code"
          ? formatOptions.language === "c-header"
            ? ".h"
            : ".asm"
          : ".h";
      case "png":
        return ".png";
      case "reference-sheet":
        return ".pdf";
      case "json":
        return ".json";
      default:
        return ".bin";
    }
  }, [exportFormat, formatOptions]);

  // Ensure filename has correct extension
  const displayFilename = useMemo(() => {
    if (!filename) return `export${fileExtension}`;
    const baseName = filename.replace(/\.[^.]+$/, "");
    return `${baseName}${fileExtension}`;
  }, [filename, fileExtension]);

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Left: Preview */}
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-gray-300">Preview</h3>

        <div className="card-retro p-4">
          {/* Format-specific preview placeholder */}
          <div className="bg-black/30 rounded-lg p-4 min-h-[200px] flex items-center justify-center">
            <div className="text-center">
              <svg className="w-12 h-12 mx-auto mb-3 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                />
              </svg>
              <p className="text-sm text-gray-500">
                Preview will be available in a future update
              </p>
              <p className="text-xs text-gray-600 mt-1">
                Format: {exportFormat.toUpperCase()}
              </p>
            </div>
          </div>

          {/* File info */}
          <div className="mt-4 pt-4 border-t border-retro-grid/30 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Character Sets:</span>
              <span className="text-gray-300">{roms.length}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Total Characters:</span>
              <span className="text-gray-300">
                {roms.reduce((sum, rom) => sum + rom.characterCount, 0)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Estimated Size:</span>
              <span className="text-gray-300">{formatByteSize(totalSize)}</span>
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
            <input
              type="text"
              id="filename"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder={`export${fileExtension}`}
              className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-retro-cyan"
            />
            <p className="text-xs text-gray-500 mt-1">
              Will be saved as: <span className="text-retro-cyan">{displayFilename}</span>
            </p>
          </div>

          {/* ROM list summary */}
          <div>
            <h4 className="text-xs font-medium text-gray-400 mb-2">Included Character Sets</h4>
            <div className="space-y-1 max-h-[200px] overflow-y-auto">
              {roms.map((rom) => {
                const color = getRomColor(rom.colorIndex);
                return (
                  <div
                    key={rom.id}
                    className="flex items-center gap-2 p-2 rounded bg-retro-dark/50"
                  >
                    <div
                      className="w-2 h-6 rounded-sm"
                      style={{ backgroundColor: color.value }}
                    />
                    <span className="text-xs text-gray-300 truncate flex-1">
                      {rom.name}
                    </span>
                    <span className="text-xs text-gray-500">
                      {rom.characterCount} chars
                    </span>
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
                <span className="text-gray-500">Format:</span>
                <span className="text-gray-300 capitalize">{exportFormat.replace("-", " ")}</span>
              </div>
              {formatOptions.format === "binary" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Padding:</span>
                    <span className="text-gray-300 capitalize">{formatOptions.padding}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Bit Direction:</span>
                    <span className="text-gray-300 uppercase">{formatOptions.bitDirection}</span>
                  </div>
                  {isMultiRom && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Layout Mode:</span>
                      <span className="text-gray-300 capitalize">{formatOptions.layoutOptions.mode}</span>
                    </div>
                  )}
                </>
              )}
              {formatOptions.format === "source-code" && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Language:</span>
                  <span className="text-gray-300">
                    {formatOptions.language === "c-header" ? "C/C++ Header" : "Assembly"}
                  </span>
                </div>
              )}
              {formatOptions.format === "png" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Scale:</span>
                    <span className="text-gray-300">{formatOptions.pngOptions.scale}x</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Columns:</span>
                    <span className="text-gray-300">{formatOptions.pngOptions.columns}</span>
                  </div>
                </>
              )}
              {formatOptions.format === "reference-sheet" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Layout:</span>
                    <span className="text-gray-300 capitalize">
                      {formatOptions.referenceSheetOptions.layout}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Output:</span>
                    <span className="text-gray-300 uppercase">
                      {formatOptions.referenceSheetOptions.outputFormat}
                    </span>
                  </div>
                </>
              )}
              {formatOptions.format === "json" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Pretty Print:</span>
                    <span className="text-gray-300">{formatOptions.prettyPrint ? "Yes" : "No"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Include Pixels:</span>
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
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
            Copy to Clipboard
          </button>
        )}
      </div>
    </div>
  );
}
