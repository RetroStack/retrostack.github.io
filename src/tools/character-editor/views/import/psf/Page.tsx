"use client";

import { formatCount } from "@/core/lib/utils/formatting";
import { useMemo, type Dispatch, type SetStateAction, useId } from "react";
import {
  BitmapFontImportPage,
  type BitmapFontAgentDeps,
  type BitmapFontFormat,
} from "@/tools/character-editor/components/import/BitmapFontImportPage";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { importPsf } from "@/tools/character-editor/lib/agent/imports";
import { IMPORT_PSF_SPECS } from "@/tools/character-editor/lib/agent/import/specs";
import { PSF_FILE_REFUSED, readPsfFile } from "@/tools/character-editor/lib/import/importFiles";
import {
  PsfFont,
  PsfImportOptions,
  psfToCharacters,
  getDefaultPsfImportOptions,
  isValidPsfFile,
  getPsfFontInfo,
} from "@/tools/character-editor/lib/import/psfImport";

const ANCHOR_OPTIONS: Array<{ value: PsfImportOptions["anchor"]; label: string }> = [
  { value: "top-left", label: "Top Left" },
  { value: "top-center", label: "Top Center" },
  { value: "top-right", label: "Top Right" },
  { value: "middle-left", label: "Middle Left" },
  { value: "middle-center", label: "Center" },
  { value: "middle-right", label: "Middle Right" },
  { value: "bottom-left", label: "Bottom Left" },
  { value: "bottom-center", label: "Bottom Center" },
  { value: "bottom-right", label: "Bottom Right" },
];

function usePsfImportAgent({ save, nameExists, push }: BitmapFontAgentDeps) {
  useAgentTools(IMPORT_PSF_SPECS, {
    charrom_import_psf: (input) => importPsf(input, { save, nameExists, push }),
    charrom_go_to: charromGoToBinding(push),
  });
}

/** The Configure step's fields: the target size, the range of glyphs, and where a glyph sits when it is resized. */
function PsfOptions({
  font,
  options,
  setOptions,
}: {
  font: PsfFont | null;
  options: PsfImportOptions;
  setOptions: Dispatch<SetStateAction<PsfImportOptions>>;
}) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  // Font info
  const fontInfo = useMemo(() => (font ? getPsfFontInfo(font) : null), [font]);
  // A font with a Unicode table can be placed by it: the range is then of codes, not of places in the font.
  const tableSize = font?.unicodeMap?.size ?? 0;
  const byUnicode = options.mapping === "unicode";
  const lastOfRange = byUnicode ? 0xffff : font ? font.header.glyphCount - 1 : 255;

  return (
    <>
      {/* Target dimensions */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${fieldId}-target-width`} className="block text-xs text-gray-400 mb-1">Target Width</label>
          <input
            id={`${fieldId}-target-width`}
            type="number"
            min={1}
            max={16}
            value={options.targetWidth}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                targetWidth: Math.max(1, Math.min(16, parseInt(e.target.value) || 1)),
              }))
            }
            className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
          />
        </div>
        <div>
          <label htmlFor={`${fieldId}-target-height`} className="block text-xs text-gray-400 mb-1">Target Height</label>
          <input
            id={`${fieldId}-target-height`}
            type="number"
            min={1}
            max={16}
            value={options.targetHeight}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                targetHeight: Math.max(1, Math.min(16, parseInt(e.target.value) || 1)),
              }))
            }
            className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
          />
        </div>
      </div>

      {fontInfo && <p className="text-xs text-gray-400">Original dimensions: {fontInfo.dimensions}</p>}

      {/* Glyph range */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${fieldId}-start`} className="block text-xs text-gray-400 mb-1">{byUnicode ? "Start Code" : "Start Glyph"}</label>
          <input
            id={`${fieldId}-start`}
            type="number"
            min={0}
            max={options.endGlyph}
            value={options.startGlyph}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                startGlyph: Math.max(0, Math.min(prev.endGlyph, parseInt(e.target.value) || 0)),
              }))
            }
            className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
          />
        </div>
        <div>
          <label htmlFor={`${fieldId}-end`} className="block text-xs text-gray-400 mb-1">{byUnicode ? "End Code" : "End Glyph"}</label>
          <input
            id={`${fieldId}-end`}
            type="number"
            min={options.startGlyph}
            max={lastOfRange}
            value={options.endGlyph}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                endGlyph: Math.max(
                  prev.startGlyph,
                  Math.min(lastOfRange, parseInt(e.target.value) || 255),
                ),
              }))
            }
            className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
          />
        </div>
      </div>

      {font && (
        <p className="text-xs text-gray-400">
          {byUnicode ? `The font's table has ${formatCount(tableSize, "code")}` : `Font contains ${formatCount(font.header.glyphCount, "glyph")} (0-${font.header.glyphCount - 1})`}
        </p>
      )}

      {/* By the font's own order, or by the codes its table gives its glyphs */}
      {font && tableSize > 0 && (
        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-300">Place by Unicode</span>
            <ToggleSwitch
              checked={byUnicode}
              aria-label="Place glyphs by the font's Unicode table"
              onChange={(on) =>
                // What the range counts changes with it, so the range starts over: the first 256 codes, or glyphs.
                setOptions((prev) => ({ ...prev, mapping: on ? "unicode" : "glyph-index", startGlyph: 0, endGlyph: on ? 255 : Math.min(font.header.glyphCount - 1, 255) }))
              }
            />
          </div>
          <p className="text-xs text-gray-400 mt-1">
            {byUnicode ? "Each glyph goes to the code the font's table gives it. A code it has no glyph for stays blank." : "Glyphs keep the order the font has them in."}
          </p>
        </div>
      )}

      {/* Anchor selection for resizing */}
      {font &&
        (options.targetWidth !== font.header.width || options.targetHeight !== font.header.height) && (
          <div role="group" aria-labelledby={`${fieldId}-anchor`}>
            <span id={`${fieldId}-anchor`} className="block text-xs text-gray-400 mb-2">Anchor Point (for resize)</span>
            <div className="grid grid-cols-3 gap-1">
              {ANCHOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setOptions((prev) => ({ ...prev, anchor: opt.value }))}
                  className={`px-2 py-1 text-xs rounded border transition-colors ${
                    options.anchor === opt.value
                      ? "border-retro-cyan bg-retro-cyan/20 text-retro-cyan"
                      : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
    </>
  );
}

/** What the preview column says of the font. */
function PsfDetails({ font }: { font: PsfFont }) {
  const fontInfo = getPsfFontInfo(font);
  return (
    <>
      <p>PSF Version: {fontInfo.version}</p>
      <p>Dimensions: {fontInfo.dimensions}</p>
      <p>Glyphs: {fontInfo.glyphCount}</p>
      <p>Unicode table: {fontInfo.hasUnicode ? "Yes" : "No"}</p>
    </>
  );
}

const PSF_FORMAT: BitmapFontFormat<PsfFont, PsfImportOptions, ReturnType<typeof psfToCharacters>> = {
  label: "PSF",
  description: "Import characters from Linux PC Screen Font files",
  accept: ".psf,.psfu,.gz",
  supports: "Supports .psf and .psfu files, gzipped (.psf.gz) or not",
  refused: PSF_FILE_REFUSED,
  isValid: isValidPsfFile,
  read: readPsfFile,
  defaultOptions: getDefaultPsfImportOptions,
  toCharacters: psfToCharacters,
  summary: (font) => (
    <>
      PSF{font.header.version}, {formatCount(font.header.glyphCount, "glyph")}, {font.header.width}x
      {font.header.height} pixels
    </>
  ),
  renderOptions: (props) => <PsfOptions {...props} />,
  resultLine: (result) => (
    <>
      {formatCount(result.importedCount, "character")} will be imported
      {result.missingCount > 0 && `, ${formatCount(result.missingCount, "code")} with no glyph left blank`}
    </>
  ),
  renderDetails: (font) => <PsfDetails font={font} />,
  useAgent: usePsfImportAgent,
};

/**
 * PSF font import view - Import characters from Linux PSF font files
 */
export function Page() {
  return <BitmapFontImportPage format={PSF_FORMAT} />;
}
