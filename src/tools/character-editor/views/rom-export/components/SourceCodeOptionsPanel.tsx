"use client";

import { useMemo, useId } from "react";
import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { BinaryFormatSection } from "@/tools/character-editor/components/selectors/BinaryFormatSection";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import {
  isSourceCodeFormat,
  SourceCodeLanguage,
  MultiRomOutputMode,
} from "@/tools/character-editor/lib/export/wizardTypes";
import { PaddingDirection, BitDirection, ByteOrder } from "@/tools/character-editor/lib/types";

interface SourceCodeOptionsPanelProps {
  wizard: UseExportWizardReturn;
}

/**
 * Source code format options panel
 */
export function SourceCodeOptionsPanel({ wizard }: SourceCodeOptionsPanelProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
  const { formatOptions, updateSourceCodeOptions, isMultiRom, roms, loadedCharacterSets } = wizard;

  // All hooks must be called before any conditional returns
  // Get max character width for byte order visibility
  const maxCharacterWidth = useMemo(() => {
    let maxWidth = 8;
    for (const rom of roms) {
      const cs = loadedCharacterSets.get(rom.id);
      if (cs && cs.config.width > maxWidth) {
        maxWidth = cs.config.width;
      }
    }
    return maxWidth;
  }, [roms, loadedCharacterSets]);

  // Get initial chip/system info from first ROM
  const firstCharacterSet = roms.length > 0 ? loadedCharacterSets.get(roms[0].id) : null;

  // Type guard - after all hooks
  if (!isSourceCodeFormat(formatOptions)) {
    return null;
  }

  // Handlers
  const handleLanguageChange = (language: SourceCodeLanguage) => {
    updateSourceCodeOptions({ language });
  };

  const handlePaddingChange = (padding: PaddingDirection) => {
    updateSourceCodeOptions({ padding });
  };

  const handleBitDirectionChange = (bitDirection: BitDirection) => {
    updateSourceCodeOptions({ bitDirection });
  };

  const handleByteOrderChange = (byteOrder: ByteOrder) => {
    updateSourceCodeOptions({ byteOrder });
  };

  // The count for the language that is chosen, and the counts offered: the usual four, and the one
  // it has when a link or an agent gave another.
  const bytesPerLine = formatOptions.language === "c-header" ? formatOptions.cHeaderOptions.bytesPerLine : formatOptions.assemblyOptions.bytesPerLine;
  const bytesPerLineOptions = [...new Set([4, 8, 16, 32, bytesPerLine])].sort((a, b) => a - b).map((count) => ({ value: count, label: String(count) }));

  const handleMultiRomOutputChange = (multiRomOutput: MultiRomOutputMode) => {
    updateSourceCodeOptions({ multiRomOutput });
  };

  return (
    <div className="space-y-6">
      {/* Language Selection */}
      <div className="card-retro p-4">
        <h3 id={`${fieldId}-language`} className="text-sm font-medium text-gray-300 mb-4">Output Language</h3>

        <div role="group" aria-labelledby={`${fieldId}-language`} className="flex gap-2">
          <button
            onClick={() => handleLanguageChange("c-header")}
            aria-pressed={formatOptions.language === "c-header"}
            className={`flex-1 px-4 py-3 rounded-lg border-2 transition-colors ${
              formatOptions.language === "c-header"
                ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/50"
            }`}
          >
            <div className="text-sm font-medium">C/C++ Header</div>
            <div className="text-xs mt-1 opacity-70">.h file</div>
          </button>
          <button
            onClick={() => handleLanguageChange("assembly")}
            aria-pressed={formatOptions.language === "assembly"}
            className={`flex-1 px-4 py-3 rounded-lg border-2 transition-colors ${
              formatOptions.language === "assembly"
                ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/50"
            }`}
          >
            <div className="text-sm font-medium">Assembly</div>
            <div className="text-xs mt-1 opacity-70">.asm file</div>
          </button>
        </div>
      </div>

      {/* Byte Layout Section */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Byte Layout</h3>

        <BinaryFormatSection
          padding={formatOptions.padding}
          bitDirection={formatOptions.bitDirection}
          byteOrder={formatOptions.byteOrder}
          onPaddingChange={handlePaddingChange}
          onBitDirectionChange={handleBitDirectionChange}
          onByteOrderChange={handleByteOrderChange}
          characterWidth={maxCharacterWidth}
          initialChipName={firstCharacterSet?.metadata.chip}
          initialSystemName={firstCharacterSet?.metadata.system}
          applyInitialPreset={!wizard.byteLayoutSettled}
        />
        {wizard.byteLayoutMismatch && <p className="mt-3 text-xs text-retro-amber-text">{wizard.byteLayoutMismatch}</p>}
      </div>

      {/* Language-specific options */}
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">
          {formatOptions.language === "c-header" ? "C Header Options" : "Assembly Options"}
        </h3>

        {/* How many bytes a line of the data holds: each language keeps its own. Both writers honoured it; the panel had no way to set it. */}
        <div className="mb-4">
          <span className="block text-xs font-medium text-gray-400 mb-1">Bytes per Line</span>
          <SingleSelectDropdown
            options={bytesPerLineOptions}
            value={bytesPerLine}
            onChange={(count) =>
              updateSourceCodeOptions(
                formatOptions.language === "c-header"
                  ? { cHeaderOptions: { ...formatOptions.cHeaderOptions, bytesPerLine: count } }
                  : { assemblyOptions: { ...formatOptions.assemblyOptions, bytesPerLine: count } },
              )
            }
            ariaLabel="Bytes per line"
            preserveOrder
          />
        </div>

        {formatOptions.language === "c-header" ? (
          <div className="space-y-4">
            <div>
              <label htmlFor={`${fieldId}-array-name`} className="block text-xs font-medium text-gray-400 mb-1">Array Name</label>
              <input
                id={`${fieldId}-array-name`}
                type="text"
                value={formatOptions.cHeaderOptions.arrayName}
                onChange={(e) =>
                  updateSourceCodeOptions({
                    cHeaderOptions: { ...formatOptions.cHeaderOptions, arrayName: e.target.value },
                  })
                }
                className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan font-mono"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                <ToggleSwitch
                  checked={formatOptions.cHeaderOptions.includeGuards}
                  onChange={(checked) =>
                    updateSourceCodeOptions({
                      cHeaderOptions: { ...formatOptions.cHeaderOptions, includeGuards: checked },
                    })
                  }
                />
                Include guards (#ifndef)
              </label>
              <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                <ToggleSwitch
                  checked={formatOptions.cHeaderOptions.includeComments}
                  onChange={(checked) =>
                    updateSourceCodeOptions({
                      cHeaderOptions: { ...formatOptions.cHeaderOptions, includeComments: checked },
                    })
                  }
                />
                Include comments
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label htmlFor={`${fieldId}-label-name`} className="block text-xs font-medium text-gray-400 mb-1">Label Name</label>
              <input
                id={`${fieldId}-label-name`}
                type="text"
                value={formatOptions.assemblyOptions.labelName}
                onChange={(e) =>
                  updateSourceCodeOptions({
                    assemblyOptions: { ...formatOptions.assemblyOptions, labelName: e.target.value },
                  })
                }
                className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white focus:outline-none focus:border-retro-cyan font-mono"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-gray-400 mb-1">Directive Style</span>
              <SingleSelectDropdown
                options={[
                  { value: ".byte", label: ".byte (ca65, DASM)" },
                  { value: "db", label: "db (NASM, z80)" },
                  { value: ".db", label: ".db (ASM6)" },
                  { value: "DC.B", label: "DC.B (68000)" },
                ]}
                value={formatOptions.assemblyOptions.directive}
                onChange={(value) =>
                  updateSourceCodeOptions({
                    assemblyOptions: {
                      ...formatOptions.assemblyOptions,
                      directive: value as ".byte" | "db" | ".db" | "DC.B",
                    },
                  })
                }
                ariaLabel="Directive style"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                <ToggleSwitch
                  checked={formatOptions.assemblyOptions.useHex}
                  onChange={(checked) =>
                    updateSourceCodeOptions({
                      assemblyOptions: { ...formatOptions.assemblyOptions, useHex: checked },
                    })
                  }
                />
                Use hex values ($FF)
              </label>
              <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
                <ToggleSwitch
                  checked={formatOptions.assemblyOptions.includeComments}
                  onChange={(checked) =>
                    updateSourceCodeOptions({
                      assemblyOptions: { ...formatOptions.assemblyOptions, includeComments: checked },
                    })
                  }
                />
                Include comments
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Multi-ROM output options */}
      {isMultiRom && (
        <div className="card-retro p-4">
          <h3 id={`${fieldId}-multi-rom`} className="text-sm font-medium text-gray-300 mb-4">Multi-ROM Output</h3>

          <div role="group" aria-labelledby={`${fieldId}-multi-rom`} className="flex gap-2">
            <button
              onClick={() => handleMultiRomOutputChange("combined")}
              aria-pressed={formatOptions.multiRomOutput === "combined"}
              className={`flex-1 px-4 py-3 rounded-lg border-2 transition-colors ${
                formatOptions.multiRomOutput === "combined"
                  ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                  : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/50"
              }`}
            >
              <div className="text-sm font-medium">Combined File</div>
              <div className="text-xs mt-1 opacity-70">All ROMs in one file</div>
            </button>
            <button
              onClick={() => handleMultiRomOutputChange("separate-zip")}
              aria-pressed={formatOptions.multiRomOutput === "separate-zip"}
              className={`flex-1 px-4 py-3 rounded-lg border-2 transition-colors ${
                formatOptions.multiRomOutput === "separate-zip"
                  ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                  : "border-retro-grid/30 text-gray-400 hover:border-retro-grid/50"
              }`}
            >
              <div className="text-sm font-medium">Separate Files (ZIP)</div>
              <div className="text-xs mt-1 opacity-70">One file per ROM</div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
