"use client";

import { TextInput } from "@/core/components/TextInput";
import type { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";
import { BDF_FONT_NAME_MAX } from "@/tools/character-editor/lib/export/wizardTypes";

/**
 * BDF font options panel
 */
export function BdfOptionsPanel({ wizard }: { wizard: UseExportWizardReturn }) {
  const { formatOptions, updateFormatOptions, roms } = wizard;
  if (formatOptions.format !== "bdf") return null;
  const several = roms.length > 1;

  return (
    <div className="space-y-6">
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Font Options</h3>

        <label htmlFor="bdf-font-name" className="block text-xs font-medium text-gray-400 mb-1">
          Font Name
        </label>
        <TextInput
          type="text"
          id="bdf-font-name"
          value={several ? "" : formatOptions.fontName}
          maxLength={BDF_FONT_NAME_MAX}
          disabled={several}
          placeholder={several ? "Each font is named after its ROM" : (roms[0]?.name ?? "")}
          onChange={(event) => updateFormatOptions({ fontName: event.target.value })}
        />
        <p className="text-xs text-gray-400 mt-2">
          {several ? "A name is one font's. Each ROM is saved as a font of its own, named after it, zipped together." : "Left empty, the font is named after its character set."}
        </p>
      </div>

      <div className="card-retro p-4 text-xs text-gray-400">
        <p>BDF 2.1, one glyph to a character, encoded by its place in the set. Every glyph fills the whole cell.</p>
      </div>
    </div>
  );
}
