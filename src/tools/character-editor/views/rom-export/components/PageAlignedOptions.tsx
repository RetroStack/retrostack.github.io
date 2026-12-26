"use client";

import { useState, useCallback, useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import type { RomEntry } from "@/tools/character-editor/lib/export/multi";
import type { PageAlignedLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { FILLER_BYTE_PRESETS, formatByteSize, nextPowerOf2 } from "@/tools/character-editor/lib/export/multi";
import { pageAlignedSize } from "@/tools/character-editor/lib/export/multiModes";
import { PAGE_SIZE_PRESETS } from "@/tools/character-editor/lib/export/multiTypes";
import { validatePageAlignedOptions } from "@/tools/character-editor/lib/export/multiValidation";
import { BaseAddressField } from "@/tools/character-editor/views/rom-export/components/BaseAddressField";
import { HelpHint } from "@/tools/character-editor/views/rom-export/components/HelpHint";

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

  // The ROMs on their pages, before any minimum: what a minimum is chosen against.
  const alignedSize = useMemo(() => pageAlignedSize(roms, options.pageSize), [roms, options.pageSize]);

  // Whether there is anything to fill: a ROM that does not end on a page, or a minimum past the last page.
  const needsPadding = useMemo(() => {
    return roms.some((rom) => rom.size % options.pageSize !== 0) || (options.minimumTotalSize ?? 0) > alignedSize;
  }, [roms, options.pageSize, options.minimumTotalSize, alignedSize]);

  // The sizes a minimum can be: the powers of two past the image, and the one it has if that is another.
  const minimumSizeOptions = useMemo(() => {
    const sizes: { value: number; label: string }[] = [{ value: 0, label: "No minimum" }];
    for (let size = nextPowerOf2(alignedSize + 1); size <= 1024 * 1024; size *= 2) sizes.push({ value: size, label: formatByteSize(size) });
    const current = options.minimumTotalSize;
    if (current && !sizes.some((size) => size.value === current)) sizes.push({ value: current, label: formatByteSize(current) });
    return sizes.sort((a, b) => a.value - b.value);
  }, [alignedSize, options.minimumTotalSize]);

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

      {/* Minimum Size */}
      <div>
        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Minimum Size
          <HelpHint label="About Minimum Size" content="The smallest the image may be. A smaller one is padded at its end with the filler byte." />
        </label>
        <SingleSelectDropdown
          options={minimumSizeOptions}
          value={options.minimumTotalSize ?? 0}
          onChange={(size) => onOptionsChange({ ...options, minimumTotalSize: size > 0 ? size : undefined })}
          ariaLabel="Minimum size"
          preserveOrder
        />
      </div>

      {/* Base Address: for the last step's address map */}
      <BaseAddressField value={options.baseAddress} onChange={(baseAddress) => onOptionsChange({ ...options, baseAddress })} />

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
