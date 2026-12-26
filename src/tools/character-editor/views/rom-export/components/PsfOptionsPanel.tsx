"use client";

import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import type { UseExportWizardReturn } from "@/tools/character-editor/hooks/useExportWizard";

/**
 * PSF font options panel
 */
export function PsfOptionsPanel({ wizard }: { wizard: UseExportWizardReturn }) {
  const { formatOptions, updateFormatOptions, roms } = wizard;
  if (formatOptions.format !== "psf") return null;

  return (
    <div className="space-y-6">
      <div className="card-retro p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-4">Font Options</h3>

        <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
          <ToggleSwitch checked={formatOptions.unicodeTable} onChange={(checked) => updateFormatOptions({ unicodeTable: checked })} />
          Unicode table
        </label>
        <p className="text-xs text-gray-400 mt-2">
          {formatOptions.unicodeTable
            ? "The font says each glyph is the character whose code is its place in the set: glyph 65 is U+0041. Leave it off for a set in an order of its own."
            : "The font has no Unicode table: a glyph is known by its place alone."}
        </p>
      </div>

      <div className="card-retro p-4 text-xs text-gray-400 space-y-1">
        <p>PSF2, one glyph to a character, in the set&apos;s order and at its size.</p>
        {roms.length > 1 && <p>Each ROM is saved as a font of its own, zipped together.</p>}
      </div>
    </div>
  );
}
