"use client";

import { useState, useCallback, useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import type { RomEntry } from "@/tools/character-editor/lib/exports/multi";
import type { PageAlignedLayoutOptions } from "@/tools/character-editor/lib/exports/multiTypes";
import { FILLER_BYTE_PRESETS } from "@/tools/character-editor/lib/exports/multi";
import { PAGE_SIZE_PRESETS } from "@/tools/character-editor/lib/exports/multiTypes";
import { validatePageAlignedOptions } from "@/tools/character-editor/lib/exports/multiValidation";

interface PageAlignedOptionsProps {
  options: PageAlignedLayoutOptions;
  onOptionsChange: (options: PageAlignedLayoutOptions) => void;
  roms: RomEntry[];
}

/**
 * Options component for Page-Aligned layout mode
 */
export function PageAlignedOptions({ options, onOptionsChange, roms }: PageAlignedOptionsProps) {
  // Custom filler byte state
  const [useCustomFiller, setUseCustomFiller] = useState(false);
  const [customFillerInput, setCustomFillerInput] = useState("00");

  // Validation
  const validation = useMemo(() => validatePageAlignedOptions(roms, options), [roms, options]);

  // Check if any ROM needs padding
  const needsPadding = useMemo(() => {
    return roms.some((rom) => rom.size % options.pageSize !== 0);
  }, [roms, options.pageSize]);

  const handlePageSizeChange = useCallback(
    (pageSize: number) => {
      onOptionsChange({ ...options, pageSize });
    },
    [options, onOptionsChange],
  );

  const handleFillerPresetChange = useCallback(
    (value: number) => {
      if (value === -1) {
        setUseCustomFiller(true);
        setCustomFillerInput(options.fillerByte.toString(16).padStart(2, "0").toUpperCase());
      } else {
        setUseCustomFiller(false);
        onOptionsChange({ ...options, fillerByte: value });
      }
    },
    [options, onOptionsChange],
  );

  const handleCustomFillerInput = useCallback(
    (input: string) => {
      const cleaned = input
        .replace(/[^0-9a-fA-F]/g, "")
        .slice(0, 2)
        .toUpperCase();
      setCustomFillerInput(cleaned);
      const parsed = parseInt(cleaned || "0", 16);
      if (!isNaN(parsed) && parsed >= 0 && parsed <= 255) {
        onOptionsChange({ ...options, fillerByte: parsed });
      }
    },
    [options, onOptionsChange],
  );

  return (
    <div className="space-y-3">
      {/* Page Size */}
      <div>
        <label className="block text-xs text-gray-400 mb-1.5">Page Size</label>
        <SingleSelectDropdown
          options={PAGE_SIZE_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          value={options.pageSize}
          onChange={handlePageSizeChange}
          ariaLabel="Page size"
        />
        {validation.warnings.map((warning, i) => (
          <p key={i} className="text-xs text-amber-400 mt-1">
            {warning}
          </p>
        ))}
      </div>

      {/* Filler Byte - only show when needed */}
      {needsPadding && (
        <div>
          <label className="block text-xs text-gray-400 mb-1.5">Filler Byte</label>
          <div className="flex gap-2">
            <div className="flex-1">
              <SingleSelectDropdown
                options={[
                  ...FILLER_BYTE_PRESETS.map((p) => ({ value: p.value, label: p.label })),
                  { value: -1, label: "Custom..." },
                ]}
                value={useCustomFiller ? -1 : options.fillerByte}
                onChange={handleFillerPresetChange}
                ariaLabel="Filler byte"
              />
            </div>
            {useCustomFiller && (
              <div className="w-20">
                <div className="flex items-center">
                  <span className="text-xs text-gray-400 mr-1">$</span>
                  <input
                    type="text"
                    value={customFillerInput}
                    onChange={(e) => handleCustomFillerInput(e.target.value)}
                    maxLength={2}
                    className="w-full px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white font-mono focus:outline-none focus:border-retro-cyan"
                    placeholder="00"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
