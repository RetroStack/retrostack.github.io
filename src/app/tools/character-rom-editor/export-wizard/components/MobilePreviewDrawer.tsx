"use client";

import { useMemo } from "react";
import { UseExportWizardReturn } from "@/hooks/character-editor/useExportWizard";
import { CharacterPreview } from "@/components/character-editor/character/CharacterPreview";
import { isPngFormat } from "@/lib/character-editor/exports/wizardTypes";

interface MobilePreviewDrawerProps {
  wizard: UseExportWizardReturn;
}

/**
 * Simplified preview component for mobile pull-up drawer.
 * Shows only the character preview, no additional info.
 */
export function MobilePreviewDrawer({ wizard }: MobilePreviewDrawerProps) {
  const { roms, loadedCharacterSets, exportFormat, formatOptions } = wizard;

  // Get preview data for first ROM
  const firstRomData = useMemo(() => {
    if (roms.length === 0) return null;
    const firstRom = roms[0];
    const characterSet = loadedCharacterSets.get(firstRom.id);
    if (!characterSet) return null;
    return characterSet;
  }, [roms, loadedCharacterSets]);

  // Calculate PNG preview parameters
  const pngPreview = useMemo(() => {
    if (!firstRomData || !isPngFormat(formatOptions)) return null;

    const pngOptions = formatOptions.pngOptions;
    const config = firstRomData.config;
    const characters = firstRomData.characters;

    // Calculate how many characters fit in preview (mobile-sized)
    const previewMaxWidth = 280;
    const previewMaxHeight = 200;
    const charWidth = config.width * pngOptions.scale;
    const charHeight = config.height * pngOptions.scale;
    const fittingColumns = Math.floor(previewMaxWidth / charWidth);
    const fittingRows = Math.floor(previewMaxHeight / charHeight);
    const previewColumns = Math.min(pngOptions.columns, fittingColumns);
    const previewRows = Math.min(
      Math.ceil(characters.length / pngOptions.columns),
      fittingRows
    );
    const previewCharCount = Math.min(previewColumns * previewRows, characters.length);

    return {
      characters: characters.slice(0, previewCharCount),
      config,
      pngOptions,
      previewColumns,
      previewMaxWidth,
      previewMaxHeight,
    };
  }, [firstRomData, formatOptions]);

  if (!firstRomData) return null;

  // PNG format preview
  if (pngPreview && exportFormat === "png") {
    return (
      <div
        className="rounded-lg p-3 flex items-center justify-center"
        style={{
          backgroundColor: pngPreview.pngOptions.transparent
            ? "#1a1a2e"
            : pngPreview.pngOptions.backgroundColor,
        }}
      >
        <CharacterPreview
          characters={pngPreview.characters}
          config={pngPreview.config}
          maxCharacters={pngPreview.characters.length}
          maxWidth={pngPreview.previewMaxWidth}
          maxHeight={pngPreview.previewMaxHeight}
          scale={pngPreview.pngOptions.scale}
          forceColumns={pngPreview.previewColumns}
          foregroundColor={pngPreview.pngOptions.foregroundColor}
          backgroundColor={
            pngPreview.pngOptions.transparent
              ? "transparent"
              : pngPreview.pngOptions.backgroundColor
          }
          showCharacterBorders={pngPreview.pngOptions.showGrid}
          characterBorderColor={pngPreview.pngOptions.gridColor}
          scanlinesIntensity={
            pngPreview.pngOptions.scanlines
              ? pngPreview.pngOptions.scanlinesIntensity
              : 0
          }
          bloomIntensity={
            pngPreview.pngOptions.bloom
              ? pngPreview.pngOptions.bloomIntensity
              : 0
          }
        />
      </div>
    );
  }

  // Default preview for other formats
  return (
    <div className="bg-black/50 rounded-lg p-3 flex items-center justify-center">
      <CharacterPreview
        characters={firstRomData.characters.slice(0, 64)}
        config={firstRomData.config}
        maxWidth={280}
        maxHeight={200}
      />
    </div>
  );
}
