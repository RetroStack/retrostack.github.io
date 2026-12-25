"use client";

import { formatCount } from "@/core/lib/utils/formatting";
import { useMemo, type Dispatch, type SetStateAction } from "react";
import {
  BitmapFontImportPage,
  type BitmapFontAgentDeps,
  type BitmapFontFormat,
} from "@/tools/character-editor/components/import/BitmapFontImportPage";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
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
  // Font info
  const fontInfo = useMemo(() => (font ? getPsfFontInfo(font) : null), [font]);

  return (
    <>
      {/* Target dimensions */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Target Width</label>
          <input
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
          <label className="block text-xs text-gray-400 mb-1">Target Height</label>
          <input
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
          <label className="block text-xs text-gray-400 mb-1">Start Glyph</label>
          <input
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
          <label className="block text-xs text-gray-400 mb-1">End Glyph</label>
          <input
            type="number"
            min={options.startGlyph}
            max={font ? font.header.glyphCount - 1 : 255}
            value={options.endGlyph}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                endGlyph: Math.max(
                  prev.startGlyph,
                  Math.min(font ? font.header.glyphCount - 1 : 255, parseInt(e.target.value) || 255),
                ),
              }))
            }
            className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
          />
        </div>
      </div>

      {font && (
        <p className="text-xs text-gray-400">
          Font contains {formatCount(font.header.glyphCount, "glyph")} (0-{font.header.glyphCount - 1})
        </p>
      )}

      {/* Anchor selection for resizing */}
      {font &&
        (options.targetWidth !== font.header.width || options.targetHeight !== font.header.height) && (
          <div>
            <label className="block text-xs text-gray-400 mb-2">Anchor Point (for resize)</label>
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
  resultLine: (result) => <>{formatCount(result.importedCount, "character")} will be imported</>,
  renderDetails: (font) => <PsfDetails font={font} />,
  useAgent: usePsfImportAgent,
};

/**
 * PSF font import view - Import characters from Linux PSF font files
 */
export function Page() {
  return <BitmapFontImportPage format={PSF_FORMAT} />;
}
