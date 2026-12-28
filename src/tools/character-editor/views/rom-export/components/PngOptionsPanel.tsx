"use client";

import { useId } from "react";
import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { ColorPresetSelector } from "@/tools/character-editor/components/selectors/ColorPresetSelector";
import { CRTEffectsPanel } from "@/tools/character-editor/components/editor/CRTEffectsPanel";
import { isPngFormat, MultiRomOutputMode } from "@/tools/character-editor/lib/export/wizardTypes";
import { CustomColors } from "@/tools/character-editor/lib/data/colorPresets";

interface PngOptionsPanelProps {
  wizard: UseExportWizardReturn;
}

/**
 * PNG format options panel
 */
export function PngOptionsPanel({ wizard }: PngOptionsPanelProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const { formatOptions, updatePngOptions, isMultiRom } = wizard;

  // Type guard
  if (!isPngFormat(formatOptions)) {
    return null;
  }

  const pngOptions = formatOptions.pngOptions;

  const handleMultiRomOutputChange = (multiRomOutput: MultiRomOutputMode) => {
    updatePngOptions({ multiRomOutput });
  };

  return (
    <div className="space-y-6">
      {/* Layout Options */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Layout</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <span className="block text-xs font-medium text-gray-400 mb-1">Columns</span>
            <SingleSelectDropdown
              options={[
                { value: 8, label: "8" },
                { value: 16, label: "16" },
                { value: 32, label: "32" },
              ]}
              value={pngOptions.columns}
              onChange={(value) => updatePngOptions({ pngOptions: { ...pngOptions, columns: value } })}
              ariaLabel="Columns"
              numericSort
            />
          </div>
          <div>
            <span className="block text-xs font-medium text-gray-400 mb-1">Scale</span>
            <SingleSelectDropdown
              options={[
                { value: 1, label: "1x" },
                { value: 2, label: "2x" },
                { value: 4, label: "4x" },
                { value: 8, label: "8x" },
              ]}
              value={pngOptions.scale}
              onChange={(value) => updatePngOptions({ pngOptions: { ...pngOptions, scale: value } })}
              ariaLabel="Scale"
            />
          </div>
        </div>
      </div>

      {/* Colors */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Colors</h3>

        <div className="space-y-4">
          <div role="group" aria-labelledby={`${fieldId}-color-scheme`}>
            <span id={`${fieldId}-color-scheme`} className="block text-xs font-medium text-gray-400 mb-1">Color Scheme</span>
            <ColorPresetSelector
              colors={{
                foreground: pngOptions.foregroundColor,
                background: pngOptions.backgroundColor,
                gridColor: pngOptions.gridColor,
              }}
              onColorsChange={(colors: CustomColors) =>
                updatePngOptions({
                  pngOptions: {
                    ...pngOptions,
                    foregroundColor: colors.foreground,
                    backgroundColor: colors.background,
                  },
                })
              }
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                <ToggleSwitch
                  checked={pngOptions.showGrid}
                  onChange={(checked) => updatePngOptions({ pngOptions: { ...pngOptions, showGrid: checked } })}
                />
                Show grid lines
              </label>
              {pngOptions.showGrid && (
                <input
                  type="color"
                  value={pngOptions.gridColor}
                  onChange={(e) => updatePngOptions({ pngOptions: { ...pngOptions, gridColor: e.target.value } })}
                  className="w-6 h-6 rounded border border-retro-grid/50 cursor-pointer"
                  title="Grid color"
                />
              )}
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
              <ToggleSwitch
                checked={pngOptions.transparent}
                onChange={(checked) => updatePngOptions({ pngOptions: { ...pngOptions, transparent: checked } })}
              />
              Transparent background
            </label>
          </div>
        </div>
      </div>

      {/* Effects */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Effects</h3>

        <CRTEffectsPanel
          showAspectRatio={false}
          settings={{
            scanlines: pngOptions.scanlines,
            scanlinesIntensity: pngOptions.scanlinesIntensity,
            bloom: pngOptions.bloom,
            bloomIntensity: pngOptions.bloomIntensity,
          }}
          onChange={(settings) =>
            updatePngOptions({
              pngOptions: {
                ...pngOptions,
                scanlines: settings.scanlines,
                scanlinesIntensity: settings.scanlinesIntensity,
                bloom: settings.bloom,
                bloomIntensity: settings.bloomIntensity,
              },
            })
          }
          defaultCollapsed={false}
        />
      </div>

      {/* Multi-ROM output options */}
      {isMultiRom && (
        <div className="card-retro p-4">
          <h3 id={`${fieldId}-multi-rom`} className="text-sm font-medium text-gray-300 mb-4">Multi-ROM Output</h3>

          <div role="group" aria-labelledby={`${fieldId}-multi-rom`} className="space-y-2">
            <button
              onClick={() => handleMultiRomOutputChange("combined")}
              aria-pressed={formatOptions.multiRomOutput === "combined"}
              className={`w-full px-3 py-2 rounded-lg border-2 text-left transition-colors ${
                formatOptions.multiRomOutput === "combined"
                  ? "border-retro-amber bg-retro-amber/10 text-retro-amber-text"
                  : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/50"
              }`}
            >
              <div className="text-sm font-medium">Combined Grid</div>
              <div className="text-xs mt-0.5 opacity-70">All ROMs in one image</div>
            </button>
            <button
              onClick={() => handleMultiRomOutputChange("separate-zip")}
              aria-pressed={formatOptions.multiRomOutput === "separate-zip"}
              className={`w-full px-3 py-2 rounded-lg border-2 text-left transition-colors ${
                formatOptions.multiRomOutput === "separate-zip"
                  ? "border-retro-amber bg-retro-amber/10 text-retro-amber-text"
                  : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/50"
              }`}
            >
              <div className="text-sm font-medium">Separate Files (ZIP)</div>
              <div className="text-xs mt-0.5 opacity-70">One image per ROM</div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
