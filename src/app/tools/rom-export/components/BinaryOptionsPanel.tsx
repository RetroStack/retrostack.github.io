"use client";

import { useMemo } from "react";
import { UseExportWizardReturn } from "@/hooks/character-editor/useExportWizard";
import { BinaryFormatSection } from "@/components/character-editor/selectors/BinaryFormatSection";
import { ModeSelector } from "@/app/tools/character-rom-editor/export-multi/components/ModeSelector";
import { PackOptions } from "@/app/tools/character-rom-editor/export-multi/components/PackOptions";
import { SlotOptions } from "@/app/tools/character-rom-editor/export-multi/components/SlotOptions";
import { PageAlignedOptions } from "@/app/tools/character-rom-editor/export-multi/components/PageAlignedOptions";
import { BankedOptions } from "@/app/tools/character-rom-editor/export-multi/components/BankedOptions";
import { InterleavedOptions } from "@/app/tools/character-rom-editor/export-multi/components/InterleavedOptions";
import { MirroredOptions } from "@/app/tools/character-rom-editor/export-multi/components/MirroredOptions";
import { SplitOptions } from "@/app/tools/character-rom-editor/export-multi/components/SplitOptions";
import { isBinaryFormat } from "@/lib/character-editor/exports/wizardTypes";
import {
  LayoutMode,
  LayoutOptions,
  getDefaultLayoutOptions,
} from "@/lib/character-editor/exports/multiTypes";
import { PaddingDirection, BitDirection, ByteOrder } from "@/lib/character-editor/types";

interface BinaryOptionsPanelProps {
  wizard: UseExportWizardReturn;
}

/**
 * Convert WizardRomEntry to RomEntry for the layout option components
 */
function toRomEntries(wizard: UseExportWizardReturn) {
  return wizard.roms.map((rom, index) => {
    const characterSet = wizard.loadedCharacterSets.get(rom.id);
    return {
      id: rom.id,
      characterSetId: rom.id,
      name: rom.name,
      characters: characterSet?.characters ?? [],
      config: characterSet?.config ?? { width: 8, height: 8, padding: "right" as const, bitDirection: "msb" as const },
      size: rom.size,
      color: `hsl(${(index * 137.5) % 360}, 70%, 60%)`,
    };
  });
}

/**
 * Binary format options panel
 */
export function BinaryOptionsPanel({ wizard }: BinaryOptionsPanelProps) {
  const { formatOptions, updateBinaryOptions, isMultiRom, roms, loadedCharacterSets } = wizard;

  // All hooks must be called before any conditional returns
  const romEntries = useMemo(() => toRomEntries(wizard), [wizard]);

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
  if (!isBinaryFormat(formatOptions)) {
    return null;
  }

  // Handlers
  const handlePaddingChange = (padding: PaddingDirection) => {
    updateBinaryOptions({ padding });
  };

  const handleBitDirectionChange = (bitDirection: BitDirection) => {
    updateBinaryOptions({ bitDirection });
  };

  const handleByteOrderChange = (byteOrder: ByteOrder) => {
    updateBinaryOptions({ byteOrder });
  };

  const handleModeChange = (mode: LayoutMode) => {
    const romSize = roms.length > 0 ? roms[0].size : 2048;
    updateBinaryOptions({ layoutOptions: getDefaultLayoutOptions(mode, romSize) });
  };

  const handleLayoutOptionsChange = (layoutOptions: LayoutOptions) => {
    updateBinaryOptions({ layoutOptions });
  };

  return (
    <div className="space-y-6">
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
        />
      </div>

      {/* ROM Layout Section - only for multi-ROM exports */}
      {isMultiRom && (
        <div className="card-retro p-4">
          <h3 className="text-sm font-medium text-gray-300 mb-4">ROM Layout</h3>

          <div className="space-y-4">
            <ModeSelector
              mode={formatOptions.layoutOptions.mode}
              onModeChange={handleModeChange}
              roms={romEntries}
            />

            {/* Mode-specific options */}
            {formatOptions.layoutOptions.mode === "pack" && (
              <PackOptions
                options={formatOptions.layoutOptions}
                onOptionsChange={handleLayoutOptionsChange}
                roms={romEntries}
              />
            )}

            {formatOptions.layoutOptions.mode === "slot" && (
              <SlotOptions
                options={formatOptions.layoutOptions}
                onOptionsChange={handleLayoutOptionsChange}
                roms={romEntries}
              />
            )}

            {formatOptions.layoutOptions.mode === "page-aligned" && (
              <PageAlignedOptions
                options={formatOptions.layoutOptions}
                onOptionsChange={handleLayoutOptionsChange}
                roms={romEntries}
              />
            )}

            {formatOptions.layoutOptions.mode === "banked" && (
              <BankedOptions
                options={formatOptions.layoutOptions}
                onOptionsChange={handleLayoutOptionsChange}
                roms={romEntries}
              />
            )}

            {formatOptions.layoutOptions.mode === "interleaved" && (
              <InterleavedOptions
                options={formatOptions.layoutOptions}
                onOptionsChange={handleLayoutOptionsChange}
                roms={romEntries}
              />
            )}

            {formatOptions.layoutOptions.mode === "mirrored" && (
              <MirroredOptions
                options={formatOptions.layoutOptions}
                onOptionsChange={handleLayoutOptionsChange}
                roms={romEntries}
              />
            )}

            {formatOptions.layoutOptions.mode === "split" && (
              <SplitOptions
                options={formatOptions.layoutOptions}
                onOptionsChange={handleLayoutOptionsChange}
                roms={romEntries}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
