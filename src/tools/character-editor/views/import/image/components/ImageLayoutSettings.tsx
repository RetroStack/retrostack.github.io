/**
 * The image importer's settings for how the sheet is laid out: the order its
 * characters are read in, the size of a character, where the alignment lines
 * start, and how far the sheet is turned.
 */
"use client";

import { useId } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { DimensionPresetSelector } from "@/tools/character-editor/components/selectors/DimensionPresetSelector";
import { clampInt } from "@/tools/character-editor/lib/utils";
import type { ImageImportOptions, ReadingOrder } from "@/tools/character-editor/lib/import/imageImport";
import { pickerInstruction, type PickerMode, type PickerState } from "@/tools/character-editor/lib/import/imagePicker";
import type { CharacterSizeSuggestion } from "@/tools/character-editor/lib/import/imageImport";
import { formatCount } from "@/core/lib/utils/formatting";

export interface ImageLayoutSettingsProps {
  options: ImageImportOptions;
  updateOption: <K extends keyof ImageImportOptions>(key: K, value: ImageImportOptions[K]) => void;
  /** Where the alignment lines start. They help with turning the sheet and change nothing that is read. */
  gridLineOffsetX: number;
  gridLineOffsetY: number;
  setGridLineOffsetX: (x: number) => void;
  setGridLineOffsetY: (y: number) => void;
  picker: PickerState;
  startPicker: (mode: PickerMode) => void;
  cancelPicker: () => void;
  /** The sizes this sheet's dimensions could be cut into; none for a PNG that carries its own settings. */
  suggestedSizes: CharacterSizeSuggestion[];
}

export function ImageLayoutSettings({
  options,
  updateOption,
  gridLineOffsetX,
  gridLineOffsetY,
  setGridLineOffsetX,
  setGridLineOffsetY,
  picker,
  startPicker,
  cancelPicker,
  suggestedSizes,
}: ImageLayoutSettingsProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  return (
    <>
      {/* Reading order */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-400">Reading Order</span>
          {options.readingOrder !== "ltr-ttb" && (
            <button
              onClick={() => updateOption("readingOrder", "ltr-ttb")}
              className="text-[10px] text-retro-cyan hover:text-retro-pink"
            >
              Reset
            </button>
          )}
        </div>
        <SingleSelectDropdown<ReadingOrder>
          value={options.readingOrder}
          onChange={(value) => updateOption("readingOrder", value)}
          ariaLabel="Order in which characters are read from the image"
          options={[
            { value: "ltr-ttb", label: "→ ↓ Left to right, top to bottom" },
            { value: "rtl-ttb", label: "← ↓ Right to left, top to bottom" },
            { value: "ltr-btt", label: "→ ↑ Left to right, bottom to top" },
            { value: "rtl-btt", label: "← ↑ Right to left, bottom to top" },
            { value: "ttb-ltr", label: "↓ → Top to bottom, left to right" },
            { value: "ttb-rtl", label: "↓ ← Top to bottom, right to left" },
            { value: "btt-ltr", label: "↑ → Bottom to top, left to right" },
            { value: "btt-rtl", label: "↑ ← Bottom to top, right to left" },
          ]}
        />
      </div>

      <div className="border-t border-retro-grid/30" />

      {/* Standard dimension presets */}
      <div role="group" aria-labelledby={`${fieldId}-character-size`}>
        <span id={`${fieldId}-character-size`} className="block text-xs text-gray-400 mb-2">Character Size</span>
        {/* Offered, never applied: what the sheet's dimensions allow says little about how it was drawn. */}
        {suggestedSizes.length > 0 && (
          <div role="group" aria-label="Sizes that fit this image" className="mb-2">
            <div className="text-[10px] text-gray-400 mb-1">Sizes that fit this image:</div>
            <div className="flex flex-wrap gap-1">
              {suggestedSizes.map((size) => {
                const chosen = options.charWidth === size.width && options.charHeight === size.height;
                return (
                  <button
                    key={`${size.width}x${size.height}`}
                    type="button"
                    aria-pressed={chosen}
                    aria-label={`${size.width}x${size.height}: a ${size.columns} x ${size.rows} grid, ${formatCount(size.columns * size.rows, "character")}`}
                    onClick={() => {
                      updateOption("charWidth", size.width);
                      updateOption("charHeight", size.height);
                    }}
                    className={`px-2 py-0.5 rounded border text-xs font-mono transition-colors ${
                      chosen
                        ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                        : "border-retro-grid/50 text-gray-300 hover:border-retro-cyan/60"
                    }`}
                  >
                    {size.width}x{size.height}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <DimensionPresetSelector
          currentWidth={options.charWidth}
          currentHeight={options.charHeight}
          onSelect={(width, height) => {
            updateOption("charWidth", width);
            updateOption("charHeight", height);
          }}
        />
      </div>

      {/* Manual dimensions */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor={`${fieldId}-char-width`} className="text-xs text-gray-400">Char Width</label>
            {options.charWidth !== 8 && (
              <button
                onClick={() => updateOption("charWidth", 8)}
                className="text-[10px] text-retro-cyan hover:text-retro-pink"
              >
                Reset
              </button>
            )}
          </div>
          <input
            id={`${fieldId}-char-width`}
            type="number"
            min={1}
            max={32}
            value={options.charWidth}
            onChange={(e) => updateOption("charWidth", clampInt(e.target.value, 1, 32, 8))}
            title="Width of each character in logical pixels (not source pixels)"
            className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor={`${fieldId}-char-height`} className="text-xs text-gray-400">Char Height</label>
            {options.charHeight !== 8 && (
              <button
                onClick={() => updateOption("charHeight", 8)}
                className="text-[10px] text-retro-cyan hover:text-retro-pink"
              >
                Reset
              </button>
            )}
          </div>
          <input
            id={`${fieldId}-char-height`}
            type="number"
            min={1}
            max={32}
            value={options.charHeight}
            onChange={(e) => updateOption("charHeight", clampInt(e.target.value, 1, 32, 8))}
            title="Height of each character in logical pixels (not source pixels)"
            className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
          />
        </div>
      </div>

      <div className="border-t border-retro-grid/30" />

      {/* Grid line offset for alignment */}
      {picker.mode === "gridLineOffset" ? (
        <div className="p-3 bg-retro-pink/20 border border-retro-pink/50 rounded">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-retro-pink">Setting Grid Line Offset</span>
            <button onClick={cancelPicker} className="text-[10px] text-gray-400 hover:text-white">
              Cancel
            </button>
          </div>
          <p className="text-[10px] text-gray-300">{pickerInstruction(picker)}</p>
        </div>
      ) : (
        <div role="group" aria-labelledby={`${fieldId}-grid-line-offset`}>
          <div className="flex items-center justify-between mb-2">
            <span id={`${fieldId}-grid-line-offset`} className="text-xs text-gray-400">Grid Line Offset</span>
            <button
              onClick={() => startPicker("gridLineOffset")}
              className="flex items-center gap-1 px-2 py-0.5 text-[10px] bg-retro-pink/20 text-retro-pink hover:bg-retro-pink/30 rounded border border-retro-pink/50"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
                />
              </svg>
              Pick from image
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={`${fieldId}-x`} className="text-xs text-gray-400">X</label>
                {gridLineOffsetX !== 0 && (
                  <button
                    onClick={() => setGridLineOffsetX(0)}
                    className="text-[10px] text-retro-cyan hover:text-retro-pink"
                  >
                    Reset
                  </button>
                )}
              </div>
              <input
                id={`${fieldId}-x`}
                type="number"
                value={gridLineOffsetX}
                onChange={(e) => setGridLineOffsetX(parseInt(e.target.value) || 0)}
                title="Horizontal offset for alignment grid lines"
                className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={`${fieldId}-y`} className="text-xs text-gray-400">Y</label>
                {gridLineOffsetY !== 0 && (
                  <button
                    onClick={() => setGridLineOffsetY(0)}
                    className="text-[10px] text-retro-cyan hover:text-retro-pink"
                  >
                    Reset
                  </button>
                )}
              </div>
              <input
                id={`${fieldId}-y`}
                type="number"
                value={gridLineOffsetY}
                onChange={(e) => setGridLineOffsetY(parseInt(e.target.value) || 0)}
                title="Vertical offset for alignment grid lines"
                className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
              />
            </div>
          </div>
        </div>
      )}

      {/* Rotation slider */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor={`${fieldId}-rotation`} className="text-xs text-gray-400">Rotation</label>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">{options.rotation.toFixed(2)}°</span>
            {options.rotation !== 0 && (
              <button
                onClick={() => updateOption("rotation", 0)}
                className="text-[10px] text-retro-cyan hover:text-retro-pink"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <input
          id={`${fieldId}-rotation`}
          type="range"
          min={-2}
          max={2}
          step={0.05}
          value={options.rotation}
          onChange={(e) => updateOption("rotation", parseFloat(e.target.value))}
          title="Rotate the image around the top-left corner to align skewed scans"
          className="w-full accent-retro-pink"
        />
        <div className="flex justify-between text-[10px] text-gray-600 mt-1">
          <span>-2°</span>
          <span>0°</span>
          <span>+2°</span>
        </div>
      </div>
    </>
  );
}
