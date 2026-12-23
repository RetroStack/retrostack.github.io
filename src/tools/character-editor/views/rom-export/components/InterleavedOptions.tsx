"use client";

import { useState, useCallback, useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { Tooltip } from "@/core/components/Tooltip";
import type { RomEntry } from "@/tools/character-editor/lib/exports/multi";
import type { InterleavedLayoutOptions, InterleaveUnit } from "@/tools/character-editor/lib/exports/multiTypes";
import { FILLER_BYTE_PRESETS } from "@/tools/character-editor/lib/exports/multi";
import { INTERLEAVE_UNIT_PRESETS } from "@/tools/character-editor/lib/exports/multiTypes";
import { validateInterleavedOptions } from "@/tools/character-editor/lib/exports/multiValidation";

interface InterleavedOptionsProps {
  options: InterleavedLayoutOptions;
  onOptionsChange: (options: InterleavedLayoutOptions) => void;
  roms: RomEntry[];
}

/**
 * Options component for Interleaved layout mode
 */
export function InterleavedOptions({ options, onOptionsChange, roms }: InterleavedOptionsProps) {
  // Custom filler byte state
  const [useCustomFiller, setUseCustomFiller] = useState(false);
  const [customFillerInput, setCustomFillerInput] = useState("00");

  // Validation
  const validation = useMemo(() => validateInterleavedOptions(roms, options), [roms, options]);

  // Check if ROMs have different sizes
  const hasDifferentSizes = useMemo(() => {
    if (roms.length < 2) return false;
    const sizes = roms.map((r) => r.size);
    return Math.max(...sizes) !== Math.min(...sizes);
  }, [roms]);

  const handleUnitChange = useCallback(
    (unit: InterleaveUnit) => {
      onOptionsChange({ ...options, unit });
    },
    [options, onOptionsChange],
  );

  const handlePadShorterChange = useCallback(
    (padShorter: boolean) => {
      onOptionsChange({ ...options, padShorter });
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

  const handleSwapByteOrderChange = useCallback(
    (swapByteOrder: boolean) => {
      onOptionsChange({ ...options, swapByteOrder });
    },
    [options, onOptionsChange],
  );

  // Show byte swap option only for word/dword units
  const showByteSwap = options.unit === "word" || options.unit === "dword";

  return (
    <div className="space-y-3">
      {/* Interleave Unit */}
      <div>
        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Interleave Unit
          <Tooltip
            content={
              <div className="space-y-1">
                <div>
                  <strong>Byte:</strong> Alternate single bytes (A0 B0 A1 B1...)
                </div>
                <div>
                  <strong>Word:</strong> Alternate 16-bit words
                </div>
                <div>
                  <strong>DWord:</strong> Alternate 32-bit double words
                </div>
              </div>
            }
            position="top"
          >
            <span className="cursor-help text-gray-400 hover:text-gray-300">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </span>
          </Tooltip>
        </label>
        <SingleSelectDropdown
          options={INTERLEAVE_UNIT_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          value={options.unit}
          onChange={(v) => handleUnitChange(v as InterleaveUnit)}
          ariaLabel="Interleave unit"
        />
        {validation.error && <p className="text-xs text-red-400 mt-1">{validation.error}</p>}
        {validation.warnings.map((warning, i) => (
          <p key={i} className="text-xs text-amber-400 mt-1">
            {warning}
          </p>
        ))}
      </div>

      {/* Interleave Pattern Preview */}
      <div className="bg-retro-navy/50 rounded-lg p-3 border border-retro-grid/30">
        <div className="text-[10px] text-gray-400 mb-1">Pattern</div>
        <div className="font-mono text-xs text-retro-cyan">
          {roms.length > 0 && generatePatternPreview(roms, options.unit)}
        </div>
      </div>

      {/* Swap Byte Order - only show for word/dword */}
      {showByteSwap && (
        <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
          <ToggleSwitch checked={options.swapByteOrder ?? false} onChange={handleSwapByteOrderChange} />
          <span className="flex items-center gap-1">
            Swap byte order
            <Tooltip
              content={
                options.unit === "word"
                  ? "Swap bytes within each 16-bit word (big-endian to little-endian or vice versa)"
                  : "Swap bytes within each 32-bit dword (reverse byte order)"
              }
              position="top"
            >
              <span className="cursor-help text-gray-400 hover:text-gray-300">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </span>
            </Tooltip>
          </span>
        </label>
      )}

      {/* Pad Shorter ROMs - only show if sizes differ */}
      {hasDifferentSizes && (
        <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
          <ToggleSwitch checked={options.padShorter} onChange={handlePadShorterChange} />
          <span className="flex items-center gap-1">
            Pad shorter ROMs
            <Tooltip content="Fill shorter ROMs with filler byte to match the longest ROM" position="top">
              <span className="cursor-help text-gray-400 hover:text-gray-300">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </span>
            </Tooltip>
          </span>
        </label>
      )}

      {/* Filler Byte - only show when padding is enabled and sizes differ */}
      {hasDifferentSizes && options.padShorter && (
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

/**
 * Generate a pattern preview string showing interleaving
 */
function generatePatternPreview(roms: RomEntry[], unit: InterleaveUnit): string {
  const letters = "ABCDEFGHIJ";
  const unitLabel = unit === "byte" ? "" : unit === "word" ? "w" : "d";
  const showUnits = Math.min(3, roms.length > 0 ? 3 : 0);

  let pattern = "";
  for (let u = 0; u < showUnits; u++) {
    for (let r = 0; r < Math.min(roms.length, 4); r++) {
      if (pattern) pattern += " ";
      pattern += `${letters[r]}${unitLabel}${u}`;
    }
  }

  if (roms.length > 4) {
    pattern += " ...";
  }

  return pattern || "No ROMs selected";
}
