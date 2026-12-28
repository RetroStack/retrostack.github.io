"use client";

import { useId } from "react";
import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { ColorPresetSelector } from "@/tools/character-editor/components/selectors/ColorPresetSelector";
import { CRTEffectsPanel } from "@/tools/character-editor/components/editor/CRTEffectsPanel";
import { isReferenceSheetFormat } from "@/tools/character-editor/lib/export/wizardTypes";
import { CustomColors } from "@/tools/character-editor/lib/data/colorPresets";
import { TextInput } from "@/core/components/TextInput";

interface ReferenceSheetOptionsPanelProps {
  wizard: UseExportWizardReturn;
}

/**
 * Calculate relative luminance of a hex color
 */
function getLuminance(hexColor: string): number {
  const hex = hexColor.replace("#", "");
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;

  const rLinear = r <= 0.03928 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4);
  const gLinear = g <= 0.03928 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4);
  const bLinear = b <= 0.03928 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4);

  return 0.2126 * rLinear + 0.7152 * gLinear + 0.0722 * bLinear;
}

function isBrightColor(hexColor: string): boolean {
  return getLuminance(hexColor) > 0.5;
}

const DARK_LABEL_COLORS = {
  titleColor: "#000000",
  groupLabelColor: "#000000",
  hexColor: "#444444",
  decimalColor: "#444444",
  octalColor: "#444444",
  binaryColor: "#444444",
  asciiColor: "#000000",
  nonPrintableAsciiColor: "#666666",
};

const LIGHT_LABEL_COLORS = {
  titleColor: "#ffffff",
  groupLabelColor: "#ffffff",
  hexColor: "#888888",
  decimalColor: "#888888",
  octalColor: "#888888",
  binaryColor: "#888888",
  asciiColor: "#ffffff",
  nonPrintableAsciiColor: "#666666",
};

/**
 * Reference sheet format options panel
 */
export function ReferenceSheetOptionsPanel({ wizard }: ReferenceSheetOptionsPanelProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const { formatOptions, updateReferenceSheetOptions, isMultiRom } = wizard;

  // Type guard
  if (!isReferenceSheetFormat(formatOptions)) {
    return null;
  }

  const sheetOptions = formatOptions.referenceSheetOptions;

  const handleSheetBackgroundChange = (newColor: string) => {
    const isBright = isBrightColor(newColor);
    const labelColors = isBright ? DARK_LABEL_COLORS : LIGHT_LABEL_COLORS;

    updateReferenceSheetOptions({
      referenceSheetOptions: {
        ...sheetOptions,
        sheetBackgroundColor: newColor,
        ...labelColors,
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Output Format */}
      <div className="card-retro p-4">
        <h3 id={`${fieldId}-output-format`} className="text-sm font-medium text-gray-300 mb-4">Output Format</h3>

        <div role="group" aria-labelledby={`${fieldId}-output-format`} className="flex gap-2">
          <button
            onClick={() =>
              updateReferenceSheetOptions({
                referenceSheetOptions: { ...sheetOptions, outputFormat: "png" },
              })
            }
            aria-pressed={sheetOptions.outputFormat === "png"}
            className={`flex-1 px-4 py-3 rounded-lg border-2 transition-colors ${
              sheetOptions.outputFormat === "png"
                ? "border-retro-violet bg-retro-violet/10 text-retro-violet-text"
                : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/50"
            }`}
          >
            <div className="text-sm font-medium">PNG Image</div>
            <div className="text-xs mt-1 opacity-70">.png file</div>
          </button>
          <button
            onClick={() =>
              updateReferenceSheetOptions({
                referenceSheetOptions: { ...sheetOptions, outputFormat: "pdf" },
              })
            }
            aria-pressed={sheetOptions.outputFormat === "pdf"}
            className={`flex-1 px-4 py-3 rounded-lg border-2 transition-colors ${
              sheetOptions.outputFormat === "pdf"
                ? "border-retro-violet bg-retro-violet/10 text-retro-violet-text"
                : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/50"
            }`}
          >
            <div className="text-sm font-medium">PDF Document</div>
            <div className="text-xs mt-1 opacity-70">.pdf file</div>
          </button>
        </div>

        {isMultiRom && sheetOptions.outputFormat === "pdf" && (
          <p className="text-xs text-gray-400 mt-2">Multi-page PDF: one page per ROM</p>
        )}
      </div>

      {/* Title and Layout */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Layout</h3>

        <div className="space-y-4">
          <div>
            <label htmlFor={`${fieldId}-title`} className="block text-xs font-medium text-gray-400 mb-1">Title</label>
            <TextInput
              id={`${fieldId}-title`}
              type="text"
              value={sheetOptions.title}
              onChange={(e) =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, title: e.target.value },
                })
              }
              placeholder="ROM Title"
            />
          </div>

          <div role="group" aria-label="Sheet layout" className="flex gap-2">
            <button
              onClick={() =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, layout: "grid" },
                })
              }
              aria-pressed={sheetOptions.layout === "grid"}
              className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                sheetOptions.layout === "grid"
                  ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                  : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
              }`}
            >
              Grid Layout
            </button>
            <button
              onClick={() =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, layout: "table" },
                })
              }
              aria-pressed={sheetOptions.layout === "table"}
              className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                sheetOptions.layout === "table"
                  ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                  : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
              }`}
            >
              Table Layout
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {sheetOptions.layout === "grid" && (
              <div>
                <span className="block text-xs font-medium text-gray-400 mb-1">Columns</span>
                <SingleSelectDropdown
                  options={[
                    { value: 8, label: "8" },
                    { value: 16, label: "16" },
                    { value: 32, label: "32" },
                  ]}
                  value={sheetOptions.columns}
                  onChange={(value) =>
                    updateReferenceSheetOptions({
                      referenceSheetOptions: { ...sheetOptions, columns: value },
                    })
                  }
                  ariaLabel="Columns"
                />
              </div>
            )}
            <div>
              <span className="block text-xs font-medium text-gray-400 mb-1">Scale</span>
              <SingleSelectDropdown
                options={[
                  { value: 3, label: "3x" },
                  { value: 4, label: "4x" },
                  { value: 5, label: "5x" },
                  { value: 6, label: "6x" },
                  { value: 8, label: "8x" },
                ]}
                value={sheetOptions.scale}
                onChange={(value) =>
                  updateReferenceSheetOptions({
                    referenceSheetOptions: { ...sheetOptions, scale: value },
                  })
                }
                ariaLabel="Scale"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Colors */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Colors</h3>

        <div className="space-y-4">
          <div role="group" aria-labelledby={`${fieldId}-character-colors`}>
            <span id={`${fieldId}-character-colors`} className="block text-xs font-medium text-gray-400 mb-1">Character Colors</span>
            <ColorPresetSelector
              colors={{
                foreground: sheetOptions.foregroundColor,
                background: sheetOptions.backgroundColor,
                gridColor: "#4a4a4a",
              }}
              onColorsChange={(colors: CustomColors) =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: {
                    ...sheetOptions,
                    foregroundColor: colors.foreground,
                    backgroundColor: colors.background,
                  },
                })
              }
            />
          </div>

          <div role="group" aria-labelledby={`${fieldId}-sheet-background`}>
            <span id={`${fieldId}-sheet-background`} className="block text-xs font-medium text-gray-400 mb-1">Sheet Background</span>
            <div className="flex gap-2">
              {[
                { color: "#0d1117", label: "GitHub" },
                { color: "#1a1a2e", label: "Dark" },
                { color: "#1e1e1e", label: "VS Code" },
                { color: "#282c34", label: "One Dark" },
                { color: "#cacaca", label: "Gray" },
                { color: "#ffffff", label: "White" },
              ].map((preset) => (
                <button
                  key={preset.color}
                  onClick={() => handleSheetBackgroundChange(preset.color)}
                  aria-label={preset.label}
                  aria-pressed={sheetOptions.sheetBackgroundColor === preset.color}
                  className={`w-8 h-8 rounded border-2 transition-all ${
                    sheetOptions.sheetBackgroundColor === preset.color
                      ? "border-retro-cyan scale-110"
                      : "border-retro-grid/50 hover:border-retro-grid"
                  }`}
                  style={{ backgroundColor: preset.color }}
                  title={preset.label}
                />
              ))}
              <input
                aria-label="Custom color"
                type="color"
                value={sheetOptions.sheetBackgroundColor}
                onChange={(e) => handleSheetBackgroundChange(e.target.value)}
                className="w-8 h-8 rounded border border-retro-grid/50 cursor-pointer"
                title="Custom color"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Labels */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Labels</h3>

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <ToggleSwitch
              checked={sheetOptions.showTitle}
              onChange={(checked) =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, showTitle: checked },
                })
              }
            />
            Title header
          </label>
          {sheetOptions.layout === "table" && (
            <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
              <ToggleSwitch
                checked={sheetOptions.showGroupLabel}
                onChange={(checked) =>
                  updateReferenceSheetOptions({
                    referenceSheetOptions: { ...sheetOptions, showGroupLabel: checked },
                  })
                }
              />
              Group labels
            </label>
          )}
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <ToggleSwitch
              checked={sheetOptions.showHex}
              onChange={(checked) =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, showHex: checked },
                })
              }
            />
            Hex codes ($00)
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <ToggleSwitch
              checked={sheetOptions.showDecimal}
              onChange={(checked) =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, showDecimal: checked },
                })
              }
            />
            Decimal codes
          </label>
          {/* The sheet has always drawn these three; the panel had no switch for them. */}
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <ToggleSwitch
              checked={sheetOptions.showOctal}
              onChange={(checked) =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, showOctal: checked },
                })
              }
            />
            Octal codes
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <ToggleSwitch
              checked={sheetOptions.showBinary}
              onChange={(checked) =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, showBinary: checked },
                })
              }
            />
            Binary codes
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <ToggleSwitch
              checked={sheetOptions.showAscii}
              onChange={(checked) =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, showAscii: checked },
                })
              }
            />
            ASCII printable
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
            <ToggleSwitch
              checked={sheetOptions.showNonPrintableAscii}
              onChange={(checked) =>
                updateReferenceSheetOptions({
                  referenceSheetOptions: { ...sheetOptions, showNonPrintableAscii: checked },
                })
              }
            />
            ASCII non-printable (NUL, ESC)
          </label>
        </div>
      </div>

      {/* Effects */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Effects</h3>

        <CRTEffectsPanel
          showAspectRatio={false}
          settings={{
            scanlines: sheetOptions.scanlines,
            scanlinesIntensity: sheetOptions.scanlinesIntensity,
            bloom: sheetOptions.bloom,
            bloomIntensity: sheetOptions.bloomIntensity,
          }}
          onChange={(settings) =>
            updateReferenceSheetOptions({
              referenceSheetOptions: {
                ...sheetOptions,
                scanlines: settings.scanlines,
                scanlinesIntensity: settings.scanlinesIntensity,
                bloom: settings.bloom,
                bloomIntensity: settings.bloomIntensity,
              },
            })
          }
          defaultCollapsed={true}
        />
      </div>
    </div>
  );
}
