/**
 * The image importer's settings for where the cells are on the sheet and how
 * their pixels are read: the offset of the first character, the size of a
 * source pixel, the gap between characters, a forced count of columns and
 * rows, the brightness that counts as ink, and whether ink is dark or light.
 */
"use client";

import { useId } from "react";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { clampInt } from "@/tools/character-editor/lib/utils";
import type { ImageImportOptions } from "@/tools/character-editor/lib/import/imageImport";
import { pickerInstruction, type PickerMode, type PickerState } from "@/tools/character-editor/lib/import/imagePicker";

export interface ImageCellSettingsProps {
  options: ImageImportOptions;
  updateOption: <K extends keyof ImageImportOptions>(key: K, value: ImageImportOptions[K]) => void;
  picker: PickerState;
  startPicker: (mode: PickerMode) => void;
  cancelPicker: () => void;
}

export function ImageCellSettings({
  options,
  updateOption,
  picker,
  startPicker,
  cancelPicker,
}: ImageCellSettingsProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  return (
    <>
      {/* Offset */}
      {picker.mode === "offset" ? (
        <div className="p-3 bg-retro-pink/20 border border-retro-pink/50 rounded">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-retro-pink">Setting Offset</span>
            <button onClick={cancelPicker} className="text-[10px] text-gray-400 hover:text-white">
              Cancel
            </button>
          </div>
          <p className="text-[10px] text-gray-300">{pickerInstruction(picker)}</p>
        </div>
      ) : (
        <div role="group" aria-labelledby={`${fieldId}-offset`}>
          <div className="flex items-center justify-between mb-2">
            <span id={`${fieldId}-offset`} className="text-xs text-gray-400">Offset</span>
            <button
              onClick={() => startPicker("offset")}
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
                {options.offsetX !== 0 && (
                  <button
                    onClick={() => updateOption("offsetX", 0)}
                    className="text-[10px] text-retro-cyan hover:text-retro-pink"
                  >
                    Reset
                  </button>
                )}
              </div>
              <input
                id={`${fieldId}-x`}
                type="number"
                min={0}
                value={options.offsetX}
                onChange={(e) => updateOption("offsetX", parseInt(e.target.value) || 0)}
                title="Horizontal offset from the left edge to the first character (in source pixels)"
                className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={`${fieldId}-y`} className="text-xs text-gray-400">Y</label>
                {options.offsetY !== 0 && (
                  <button
                    onClick={() => updateOption("offsetY", 0)}
                    className="text-[10px] text-retro-cyan hover:text-retro-pink"
                  >
                    Reset
                  </button>
                )}
              </div>
              <input
                id={`${fieldId}-y`}
                type="number"
                min={0}
                value={options.offsetY}
                onChange={(e) => updateOption("offsetY", parseInt(e.target.value) || 0)}
                title="Vertical offset from the top edge to the first character (in source pixels)"
                className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
              />
            </div>
          </div>
        </div>
      )}

      <div className="border-t border-retro-grid/30" />

      {/* Pixel size (for scaled images) */}
      {picker.mode === "pixelSize" ? (
        <div className="p-3 bg-retro-pink/20 border border-retro-pink/50 rounded">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-retro-pink">
              Setting Pixel Size ({picker.step}/2)
            </span>
            <button onClick={cancelPicker} className="text-[10px] text-gray-400 hover:text-white">
              Cancel
            </button>
          </div>
          <p className="text-[10px] text-gray-300">{pickerInstruction(picker)}</p>
          {picker.points.length > 0 && (
            <div className="mt-2 text-[10px] text-gray-400">
              First point: ({picker.points[0].x}, {picker.points[0].y})
            </div>
          )}
        </div>
      ) : (
        <div role="group" aria-labelledby={`${fieldId}-pixel-size`}>
          <div className="flex items-center justify-between mb-2">
            <span id={`${fieldId}-pixel-size`} className="text-xs text-gray-400">Pixel Size</span>
            <button
              onClick={() => startPicker("pixelSize")}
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
                <label htmlFor={`${fieldId}-width`} className="text-xs text-gray-400">Width</label>
                {options.pixelWidth !== 1 && (
                  <button
                    onClick={() => updateOption("pixelWidth", 1)}
                    className="text-[10px] text-retro-cyan hover:text-retro-pink"
                  >
                    Reset
                  </button>
                )}
              </div>
              <input
                id={`${fieldId}-width`}
                type="number"
                min={1}
                max={100}
                value={options.pixelWidth}
                onChange={(e) =>
                  updateOption(
                    "pixelWidth",
                    Math.max(1, Math.min(100, parseInt(e.target.value) || 1)),
                  )
                }
                title="Source pixels per logical pixel width. Use >1 for scaled/zoomed images"
                className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={`${fieldId}-height`} className="text-xs text-gray-400">Height</label>
                {options.pixelHeight !== 1 && (
                  <button
                    onClick={() => updateOption("pixelHeight", 1)}
                    className="text-[10px] text-retro-cyan hover:text-retro-pink"
                  >
                    Reset
                  </button>
                )}
              </div>
              <input
                id={`${fieldId}-height`}
                type="number"
                min={1}
                max={100}
                value={options.pixelHeight}
                onChange={(e) =>
                  updateOption(
                    "pixelHeight",
                    Math.max(1, Math.min(100, parseInt(e.target.value) || 1)),
                  )
                }
                title="Source pixels per logical pixel height. Use >1 for scaled/zoomed images"
                className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
              />
            </div>
          </div>
        </div>
      )}

      <div className="border-t border-retro-grid/30" />

      {/* Gap between characters */}
      {picker.mode === "gap" ? (
        <div className="p-3 bg-retro-pink/20 border border-retro-pink/50 rounded">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-retro-pink">Setting Gap ({picker.step}/4)</span>
            <button onClick={cancelPicker} className="text-[10px] text-gray-400 hover:text-white">
              Cancel
            </button>
          </div>
          <p className="text-[10px] text-gray-300">{pickerInstruction(picker)}</p>
          {picker.points.length > 0 && (
            <div className="mt-2 text-[10px] text-gray-400">
              Points: {picker.points.map((p) => `(${p.x}, ${p.y})`).join(" → ")}
            </div>
          )}
        </div>
      ) : (
        <div role="group" aria-labelledby={`${fieldId}-gap`}>
          <div className="flex items-center justify-between mb-2">
            <span id={`${fieldId}-gap`} className="text-xs text-gray-400">Gap</span>
            <button
              onClick={() => startPicker("gap")}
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
                <label htmlFor={`${fieldId}-x-2`} className="text-xs text-gray-400">X</label>
                {options.gapX !== 0 && (
                  <button
                    onClick={() => updateOption("gapX", 0)}
                    className="text-[10px] text-retro-cyan hover:text-retro-pink"
                  >
                    Reset
                  </button>
                )}
              </div>
              <input
                id={`${fieldId}-x-2`}
                type="number"
                min={0}
                value={options.gapX}
                onChange={(e) => updateOption("gapX", clampInt(e.target.value, 0, 1000, 0))}
                title="Horizontal gap between characters in source pixels"
                className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={`${fieldId}-y-2`} className="text-xs text-gray-400">Y</label>
                {options.gapY !== 0 && (
                  <button
                    onClick={() => updateOption("gapY", 0)}
                    className="text-[10px] text-retro-cyan hover:text-retro-pink"
                  >
                    Reset
                  </button>
                )}
              </div>
              <input
                id={`${fieldId}-y-2`}
                type="number"
                min={0}
                value={options.gapY}
                onChange={(e) => updateOption("gapY", clampInt(e.target.value, 0, 1000, 0))}
                title="Vertical gap between characters in source pixels"
                className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
              />
            </div>
          </div>
        </div>
      )}

      <div className="border-t border-retro-grid/30" />

      {/* Force columns/rows */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor={`${fieldId}-columns`} className="text-xs text-gray-400">Columns</label>
            {options.forceColumns !== 0 && (
              <button
                onClick={() => updateOption("forceColumns", 0)}
                className="text-[10px] text-retro-cyan hover:text-retro-pink"
              >
                Reset
              </button>
            )}
          </div>
          <input
            id={`${fieldId}-columns`}
            type="number"
            min={0}
            max={256}
            value={options.forceColumns}
            onChange={(e) => updateOption("forceColumns", clampInt(e.target.value, 0, 256, 0))}
            title="Force number of columns. Set to 0 for automatic detection based on image width"
            className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor={`${fieldId}-rows`} className="text-xs text-gray-400">Rows</label>
            {options.forceRows !== 0 && (
              <button
                onClick={() => updateOption("forceRows", 0)}
                className="text-[10px] text-retro-cyan hover:text-retro-pink"
              >
                Reset
              </button>
            )}
          </div>
          <input
            id={`${fieldId}-rows`}
            type="number"
            min={0}
            max={256}
            value={options.forceRows}
            onChange={(e) => updateOption("forceRows", clampInt(e.target.value, 0, 256, 0))}
            title="Force number of rows. Set to 0 for automatic detection based on image height"
            className="w-full px-3 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan"
          />
        </div>
      </div>

      <div className="border-t border-retro-grid/30" />

      {/* Threshold slider */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor={`${fieldId}-threshold`} className="text-xs text-gray-400">Threshold</label>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">{options.threshold}</span>
            {options.threshold !== 128 && (
              <button
                onClick={() => updateOption("threshold", 128)}
                className="text-[10px] text-retro-cyan hover:text-retro-pink"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <input
          id={`${fieldId}-threshold`}
          type="range"
          min={0}
          max={255}
          value={options.threshold}
          onChange={(e) => updateOption("threshold", parseInt(e.target.value))}
          title="Brightness threshold for converting to black/white. Lower values = more black pixels"
          className="w-full accent-retro-pink"
        />
        <div className="flex justify-between text-[10px] text-gray-600 mt-1">
          <span>Dark (0)</span>
          <span>Light (255)</span>
        </div>
      </div>

      {/* Invert toggle */}
      <div className="flex items-center gap-2">
        <ToggleSwitch
          id={`${fieldId}-invert`}
          checked={options.invert}
          onChange={(checked) => updateOption("invert", checked)}
        />
        {/* Tied to the switch, which a click on it presses: a handler of its own made that two changes. */}
        <label htmlFor={`${fieldId}-invert`} className="text-xs text-gray-400 cursor-pointer">
          Invert colors
        </label>
      </div>
    </>
  );
}
