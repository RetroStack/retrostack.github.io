"use client";

import { useMemo } from "react";
import { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { BinaryFormatSection } from "@/tools/character-editor/components/selectors/BinaryFormatSection";
import { ModeSelector } from "./ModeSelector";
import { PackOptions } from "./PackOptions";
import { SlotOptions } from "./SlotOptions";
import { PageAlignedOptions } from "./PageAlignedOptions";
import { BankedOptions } from "./BankedOptions";
import { InterleavedOptions } from "./InterleavedOptions";
import { MirroredOptions } from "./MirroredOptions";
import { SplitOptions } from "./SplitOptions";
import { defaultLayoutOptionsFor, toRomEntries } from "@/tools/character-editor/lib/export/buildRomExport";
import { isBinaryFormat } from "@/tools/character-editor/lib/export/wizardTypes";
import { LayoutMode, LayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { PaddingDirection, BitDirection, ByteOrder } from "@/tools/character-editor/lib/types";

interface BinaryOptionsPanelProps {
  wizard: UseExportWizardReturn;
}

/**
 * Binary format options panel
 */
export function BinaryOptionsPanel({ wizard }: BinaryOptionsPanelProps) {
  const { formatOptions, updateBinaryOptions, roms, loadedCharacterSets } = wizard;

  // All hooks must be called before any conditional returns
  const romEntries = useMemo(() => toRomEntries(roms, loadedCharacterSets), [roms, loadedCharacterSets]);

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
    updateBinaryOptions({ layoutOptions: defaultLayoutOptionsFor(mode, romEntries) });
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
          applyInitialPreset={!wizard.byteLayoutSettled}
        />
        {wizard.byteLayoutMismatch && <p className="mt-3 text-xs text-retro-amber-text">{wizard.byteLayoutMismatch}</p>}
      </div>

      {/* ROM Layout Section. One ROM has layouts too: Mirrored and Split take exactly one. The mode list says which each count allows. */}
      {romEntries.length > 0 && (
        <div className="card-retro p-4">
          <h3 className="text-sm font-medium text-gray-300 mb-4">ROM Layout</h3>

          <div className="space-y-4">
            <ModeSelector mode={formatOptions.layoutOptions.mode} onModeChange={handleModeChange} roms={romEntries} />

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
