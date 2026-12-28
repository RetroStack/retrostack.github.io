"use client";

import { formatCount } from "@/core/lib/utils/formatting";
import { useMemo, type Dispatch, type SetStateAction, useId } from "react";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import {
  BitmapFontImportPage,
  type BitmapFontAgentDeps,
  type BitmapFontFormat,
} from "@/tools/character-editor/components/import/BitmapFontImportPage";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { charromGoToBinding } from "@/tools/character-editor/lib/agent/navigation";
import { importBdf } from "@/tools/character-editor/lib/agent/imports";
import { IMPORT_BDF_SPECS } from "@/tools/character-editor/lib/agent/import/specs";
import { readBdfFile } from "@/tools/character-editor/lib/import/importFiles";
import {
  BdfFont,
  BdfImportOptions,
  bdfToCharacters,
  getDefaultBdfImportOptions,
  isValidBdfFile,
  getBdfCodeRange,
} from "@/tools/character-editor/lib/import/bdfImport";

function useBdfImportAgent({ save, nameExists, push }: BitmapFontAgentDeps) {
  useAgentTools(IMPORT_BDF_SPECS, {
    charrom_import_bdf: (input) => importBdf(input, { save, nameExists, push }),
    charrom_go_to: charromGoToBinding(push),
  });
}

/** The Configure step's fields: the cell's size, the range of codes, and how a glyph sits in its cell. */
function BdfOptions({
  font,
  options,
  setOptions,
}: {
  font: BdfFont | null;
  options: BdfImportOptions;
  setOptions: Dispatch<SetStateAction<BdfImportOptions>>;
}) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  // Font code range
  const codeRange = useMemo(() => (font ? getBdfCodeRange(font) : null), [font]);

  return (
    <>
      {/* Character dimensions */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${fieldId}-width`} className="block text-xs text-gray-400 mb-1">Width</label>
          <input
            id={`${fieldId}-width`}
            type="number"
            min={1}
            max={16}
            value={options.charWidth}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                charWidth: Math.max(1, Math.min(16, parseInt(e.target.value) || 1)),
              }))
            }
            className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
          />
        </div>
        <div>
          <label htmlFor={`${fieldId}-height`} className="block text-xs text-gray-400 mb-1">Height</label>
          <input
            id={`${fieldId}-height`}
            type="number"
            min={1}
            max={16}
            value={options.charHeight}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                charHeight: Math.max(1, Math.min(16, parseInt(e.target.value) || 1)),
              }))
            }
            className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
          />
        </div>
      </div>

      {/* Code range */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${fieldId}-start-code`} className="block text-xs text-gray-400 mb-1">Start Code</label>
          <input
            id={`${fieldId}-start-code`}
            type="number"
            min={0}
            max={options.endCode}
            value={options.startCode}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                startCode: Math.max(0, Math.min(prev.endCode, parseInt(e.target.value) || 0)),
              }))
            }
            className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
          />
        </div>
        <div>
          <label htmlFor={`${fieldId}-end-code`} className="block text-xs text-gray-400 mb-1">End Code</label>
          <input
            id={`${fieldId}-end-code`}
            type="number"
            min={options.startCode}
            max={65535}
            value={options.endCode}
            onChange={(e) =>
              setOptions((prev) => ({
                ...prev,
                endCode: Math.max(prev.startCode, parseInt(e.target.value) || 255),
              }))
            }
            className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white text-center focus:outline-none focus:border-retro-cyan"
          />
        </div>
      </div>

      {codeRange && (
        <p className="text-xs text-gray-400">
          Font contains codes {codeRange.min}-{codeRange.max} ({formatCount(codeRange.count, "glyph")})
        </p>
      )}

      {/* Options */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-300">Center glyphs</span>
          <ToggleSwitch
            checked={options.centerGlyphs}
            onChange={(checked) => setOptions((prev) => ({ ...prev, centerGlyphs: checked }))}
          />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-300">Preserve offsets</span>
          <ToggleSwitch
            checked={options.preserveOffset}
            onChange={(checked) => setOptions((prev) => ({ ...prev, preserveOffset: checked }))}
          />
        </div>
      </div>
    </>
  );
}

const BDF_FORMAT: BitmapFontFormat<BdfFont, BdfImportOptions, ReturnType<typeof bdfToCharacters>> = {
  label: "BDF",
  description: "Import characters from X11 Bitmap Distribution Format font files",
  accept: ".bdf",
  supports: "Supports .bdf files",
  refused: "Please select a valid BDF font file (.bdf)",
  isValid: isValidBdfFile,
  read: readBdfFile,
  defaultOptions: getDefaultBdfImportOptions,
  toCharacters: bdfToCharacters,
  summary: (font) => (
    <>
      {formatCount(font.glyphs.size, "glyph")}, {font.boundingBox.width}x{font.boundingBox.height} pixels
    </>
  ),
  renderOptions: (props) => <BdfOptions {...props} />,
  resultLine: (result) => (
    <>
      {formatCount(result.importedCount, "character")} imported, {result.missingCount} missing
    </>
  ),
  renderDetails: (font) => (
    <>
      {font.name && <p>Font: {font.name}</p>}
      <p>
        Bounding box: {font.boundingBox.width}x{font.boundingBox.height}
      </p>
      <p>Glyphs: {font.glyphs.size}</p>
    </>
  ),
  useAgent: useBdfImportAgent,
};

/**
 * BDF font import view - Import characters from X11 BDF font files
 */
export function Page() {
  return <BitmapFontImportPage format={BDF_FORMAT} />;
}
