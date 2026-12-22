"use client";

import { useMemo } from "react";
import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { CharacterPreview } from "@/tools/character-editor/components/character/CharacterPreview";
import { getRomColor, isPngFormat } from "@/tools/character-editor/lib/exports/wizardTypes";

interface ExportPreviewSidebarProps {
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
 * Persistent preview sidebar for the export wizard
 * Visible during Steps 3-4, updates as options change
 */
export function ExportPreviewSidebar({ wizard }: ExportPreviewSidebarProps) {
  const { roms, loadedCharacterSets, exportFormat, formatOptions, sizeLine } = wizard;

  // Get preview data for first ROM
  const firstRomData = useMemo(() => {
    if (roms.length === 0) return null;
    const firstRom = roms[0];
    const characterSet = loadedCharacterSets.get(firstRom.id);
    if (!characterSet) return null;
    return characterSet;
  }, [roms, loadedCharacterSets]);

  // Calculate PNG preview parameters
  const pngPreview = useMemo(() => {
    if (!firstRomData || !isPngFormat(formatOptions)) return null;

    const pngOptions = formatOptions.pngOptions;
    const config = firstRomData.config;
    const characters = firstRomData.characters;

    // Calculate how many characters fit in preview
    const previewMaxWidth = 240;
    const previewMaxHeight = 240;
    const charWidth = config.width * pngOptions.scale;
    const charHeight = config.height * pngOptions.scale;
    const fittingColumns = Math.floor(previewMaxWidth / charWidth);
    const fittingRows = Math.floor(previewMaxHeight / charHeight);
    const previewColumns = Math.min(pngOptions.columns, fittingColumns);
    const previewRows = Math.min(Math.ceil(characters.length / pngOptions.columns), fittingRows);
    const previewCharCount = Math.min(previewColumns * previewRows, characters.length);
    const totalRows = Math.ceil(characters.length / pngOptions.columns);
    const isClipped =
      pngOptions.columns > fittingColumns || totalRows > fittingRows || characters.length > previewCharCount;

    return {
      characters: characters.slice(0, previewCharCount),
      config,
      pngOptions,
      previewColumns,
      previewMaxWidth,
      previewMaxHeight,
      isClipped,
      totalRows,
      totalChars: characters.length,
    };
  }, [firstRomData, formatOptions]);

  // Get format-specific info
  const formatInfo = useMemo(() => {
    switch (exportFormat) {
      case "binary":
        return {
          icon: "chip",
          label: "Binary ROM",
          details:
            formatOptions.format === "binary"
              ? `${formatOptions.padding} padding, ${formatOptions.bitDirection.toUpperCase()}`
              : "",
        };
      case "source-code":
        return {
          icon: "code",
          label:
            formatOptions.format === "source-code"
              ? formatOptions.language === "c-header"
                ? "C/C++ Header"
                : "Assembly"
              : "Source Code",
          details:
            formatOptions.format === "source-code"
              ? formatOptions.language === "c-header"
                ? formatOptions.cHeaderOptions.arrayName
                : formatOptions.assemblyOptions.labelName
              : "",
        };
      case "png":
        return {
          icon: "image",
          label: "PNG Image",
          details:
            formatOptions.format === "png"
              ? `${formatOptions.pngOptions.scale}x scale, ${formatOptions.pngOptions.columns} cols`
              : "",
        };
      case "reference-sheet":
        return {
          icon: "document",
          label: "Reference Sheet",
          details:
            formatOptions.format === "reference-sheet"
              ? `${formatOptions.referenceSheetOptions.layout} layout, ${formatOptions.referenceSheetOptions.outputFormat.toUpperCase()}`
              : "",
        };
      case "json":
        return {
          icon: "data",
          label: "JSON Data",
          details: formatOptions.format === "json" ? (formatOptions.prettyPrint ? "Formatted" : "Minified") : "",
        };
      default:
        return { icon: "file", label: "Export", details: "" };
    }
  }, [exportFormat, formatOptions]);

  return (
    <div className="space-y-4">
      {/* Format info */}
      <div className="card-retro p-4">
        <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">Export Format</h3>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-retro-cyan/20 flex items-center justify-center">
            {formatInfo.icon === "chip" && (
              <svg className="w-5 h-5 text-retro-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"
                />
              </svg>
            )}
            {formatInfo.icon === "code" && (
              <svg className="w-5 h-5 text-retro-amber" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
                />
              </svg>
            )}
            {formatInfo.icon === "image" && (
              <svg className="w-5 h-5 text-retro-pink" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            )}
            {formatInfo.icon === "document" && (
              <svg className="w-5 h-5 text-retro-violet" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            )}
            {formatInfo.icon === "data" && (
              <svg className="w-5 h-5 text-retro-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M4 6h16M4 10h16M4 14h16M4 18h16"
                />
              </svg>
            )}
          </div>
          <div>
            <div className="text-sm font-medium text-white">{formatInfo.label}</div>
            {formatInfo.details && <div className="text-xs text-gray-400">{formatInfo.details}</div>}
          </div>
        </div>
      </div>

      {/* PNG Preview - matches original export view style */}
      {pngPreview && exportFormat === "png" && (
        <div className="card-retro p-4">
          <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">Preview</h3>
          <div className="relative">
            <div
              className="rounded-lg p-3 flex items-start justify-start overflow-hidden"
              style={{
                backgroundColor: pngPreview.pngOptions.transparent ? "#1a1a2e" : pngPreview.pngOptions.backgroundColor,
              }}
            >
              <CharacterPreview
                characters={pngPreview.characters}
                config={pngPreview.config}
                maxCharacters={pngPreview.characters.length}
                maxWidth={pngPreview.previewMaxWidth}
                maxHeight={pngPreview.previewMaxHeight}
                scale={pngPreview.pngOptions.scale}
                forceColumns={pngPreview.previewColumns}
                foregroundColor={pngPreview.pngOptions.foregroundColor}
                backgroundColor={
                  pngPreview.pngOptions.transparent ? "transparent" : pngPreview.pngOptions.backgroundColor
                }
                showCharacterBorders={pngPreview.pngOptions.showGrid}
                characterBorderColor={pngPreview.pngOptions.gridColor}
                scanlinesIntensity={pngPreview.pngOptions.scanlines ? pngPreview.pngOptions.scanlinesIntensity : 0}
                bloomIntensity={pngPreview.pngOptions.bloom ? pngPreview.pngOptions.bloomIntensity : 0}
              />
              {pngPreview.pngOptions.columns > pngPreview.previewColumns && (
                <div className="flex items-center justify-center text-gray-400 pl-2">
                  <span className="text-lg">...</span>
                </div>
              )}
            </div>
            {pngPreview.isClipped && (
              <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-black/80 to-transparent rounded-b pointer-events-none flex items-end justify-center pb-1">
                <span className="text-[10px] text-gray-400 bg-black/60 px-2 py-0.5 rounded">
                  {pngPreview.totalRows} rows × {pngPreview.pngOptions.columns} cols ({pngPreview.totalChars} chars)
                </span>
              </div>
            )}
          </div>
          {roms.length > 1 && (
            <p className="text-xs text-gray-400 mt-2 text-center">Showing first of {roms.length} character sets</p>
          )}
        </div>
      )}

      {/* Default preview for non-PNG formats */}
      {firstRomData && exportFormat !== "png" && (
        <div className="card-retro p-4">
          <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">Preview</h3>
          <div className="bg-black/50 rounded-lg p-3 flex items-center justify-center">
            <CharacterPreview
              characters={firstRomData.characters.slice(0, 64)}
              config={firstRomData.config}
              maxWidth={200}
              maxHeight={200}
            />
          </div>
          {roms.length > 1 && (
            <p className="text-xs text-gray-400 mt-2 text-center">Showing first of {roms.length} character sets</p>
          )}
        </div>
      )}

      {/* ROM list */}
      <div className="card-retro p-4">
        <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">
          Character Sets ({roms.length})
        </h3>
        <div className="space-y-2 max-h-[200px] overflow-y-auto">
          {roms.map((rom) => {
            const color = getRomColor(rom.colorIndex);
            return (
              <div key={rom.id} className="flex items-center gap-2 text-xs">
                <div className="w-2 h-4 rounded-sm shrink-0" style={{ backgroundColor: color.value }} />
                <span className="text-gray-300 truncate flex-1">{rom.name}</span>
                <span className="text-gray-400">{rom.characterCount}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Size estimate */}
      <div className="card-retro p-4">
        <div className="flex justify-between items-center">
          <span className="text-xs text-gray-400">{sizeLine.label}</span>
          <span className="text-sm font-mono text-retro-cyan">{formatByteSize(sizeLine.bytes)}</span>
        </div>
      </div>
    </div>
  );
}
