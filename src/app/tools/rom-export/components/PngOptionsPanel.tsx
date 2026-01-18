"use client";

import { UseExportWizardReturn } from "@/hooks/character-editor/useExportWizard";
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { ColorPresetSelector } from "@/components/character-editor/selectors/ColorPresetSelector";
import { BloomEffectPanel } from "@/components/character-editor/editor/BloomEffectPanel";
import {
  isPngFormat,
  MultiRomOutputMode,
} from "@/lib/character-editor/exports/wizardTypes";
import { CustomColors } from "@/lib/character-editor/data/colorPresets";

interface PngOptionsPanelProps {
  wizard: UseExportWizardReturn;
}

/**
 * PNG format options panel
 */
export function PngOptionsPanel({ wizard }: PngOptionsPanelProps) {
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
            <label className="block text-xs font-medium text-gray-400 mb-1">Columns</label>
            <SingleSelectDropdown
              options={[
                { value: 8, label: "8" },
                { value: 16, label: "16" },
                { value: 32, label: "32" },
              ]}
              value={pngOptions.columns}
              onChange={(value) =>
                updatePngOptions({ pngOptions: { ...pngOptions, columns: value } })
              }
              ariaLabel="Columns"
              numericSort
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1">Scale</label>
            <SingleSelectDropdown
              options={[
                { value: 1, label: "1x" },
                { value: 2, label: "2x" },
                { value: 4, label: "4x" },
                { value: 8, label: "8x" },
              ]}
              value={pngOptions.scale}
              onChange={(value) =>
                updatePngOptions({ pngOptions: { ...pngOptions, scale: value } })
              }
              ariaLabel="Scale"
            />
          </div>
        </div>
      </div>

      {/* Colors */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Colors</h3>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1">Color Scheme</label>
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
                  onChange={(checked) =>
                    updatePngOptions({ pngOptions: { ...pngOptions, showGrid: checked } })
                  }
                />
                Show grid lines
              </label>
              {pngOptions.showGrid && (
                <input
                  type="color"
                  value={pngOptions.gridColor}
                  onChange={(e) =>
                    updatePngOptions({ pngOptions: { ...pngOptions, gridColor: e.target.value } })
                  }
                  className="w-6 h-6 rounded border border-retro-grid/50 cursor-pointer"
                  title="Grid color"
                />
              )}
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
              <ToggleSwitch
                checked={pngOptions.transparent}
                onChange={(checked) =>
                  updatePngOptions({ pngOptions: { ...pngOptions, transparent: checked } })
                }
              />
              Transparent background
            </label>
          </div>
        </div>
      </div>

      {/* Effects */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Effects</h3>

        <BloomEffectPanel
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
          <h3 className="text-sm font-medium text-gray-300 mb-4">Multi-ROM Output</h3>

          <div className="space-y-2">
            <button
              onClick={() => handleMultiRomOutputChange("combined")}
              className={`w-full px-3 py-2 rounded-lg border-2 text-left transition-colors ${
                formatOptions.multiRomOutput === "combined"
                  ? "border-retro-amber bg-retro-amber/10 text-retro-amber"
                  : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/50"
              }`}
            >
              <div className="text-sm font-medium">Combined Grid</div>
              <div className="text-xs mt-0.5 opacity-70">All ROMs in one image</div>
            </button>
            <button
              onClick={() => handleMultiRomOutputChange("separate-zip")}
              className={`w-full px-3 py-2 rounded-lg border-2 text-left transition-colors ${
                formatOptions.multiRomOutput === "separate-zip"
                  ? "border-retro-amber bg-retro-amber/10 text-retro-amber"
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
