"use client";

import { useState, useCallback, useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { Tooltip } from "@/core/components/Tooltip";
import type { RomEntry } from "@/tools/character-editor/lib/exports/multi";
import type { SlotLayoutOptions } from "@/tools/character-editor/lib/exports/multiTypes";
import { FILLER_BYTE_PRESETS, generateSlotSizeOptions } from "@/tools/character-editor/lib/exports/multi";
import { validateSlotOptions } from "@/tools/character-editor/lib/exports/multiValidation";

interface SlotOptionsProps {
  options: SlotLayoutOptions;
  onOptionsChange: (options: SlotLayoutOptions) => void;
  roms: RomEntry[];
}

/**
 * Options component for Slot layout mode
 */
export function SlotOptions({ options, onOptionsChange, roms }: SlotOptionsProps) {
  // Custom filler byte state
  const [useCustomFiller, setUseCustomFiller] = useState(false);
  const [customFillerInput, setCustomFillerInput] = useState("00");

  // Dynamic slot size options
  const slotSizeOptions = useMemo(() => generateSlotSizeOptions(roms), [roms]);

  // Validation
  const validation = useMemo(() => validateSlotOptions(roms, options), [roms, options]);

  // Check if any ROM needs filler
  const needsFiller = useMemo(() => {
    return roms.some((rom) => rom.size < options.slotSize);
  }, [roms, options.slotSize]);

  const handleSlotSizeChange = useCallback(
    (slotSize: number) => {
      onOptionsChange({ ...options, slotSize });
    },
    [options, onOptionsChange],
  );

  const handleAddressingChange = useCallback(
    (addressingDirection: "lsb" | "msb") => {
      onOptionsChange({ ...options, addressingDirection });
    },
    [options, onOptionsChange],
  );

  const handleInvertChange = useCallback(
    (invertAddressBits: boolean) => {
      onOptionsChange({ ...options, invertAddressBits });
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
      {/* Slot Size */}
      <div>
        <label className="block text-xs text-gray-400 mb-1.5">Slot Size</label>
        <SingleSelectDropdown
          options={slotSizeOptions}
          value={options.slotSize}
          onChange={handleSlotSizeChange}
          ariaLabel="Slot size"
        />
        {validation.error && <p className="text-xs text-red-400 mt-1">{validation.error}</p>}
        {validation.warnings.map((warning, i) => (
          <p key={i} className="text-xs text-amber-400 mt-1">
            {warning}
          </p>
        ))}
      </div>

      {/* Filler Byte - only show when needed */}
      {needsFiller && (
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

      {/* Addressing Direction */}
      <div>
        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Addressing Direction
          <Tooltip
            content={
              <div className="space-y-1">
                <div>
                  <strong>LSB:</strong> ROM 1 at lowest address, ROM N at highest
                </div>
                <div>
                  <strong>MSB:</strong> ROM 1 at highest address, ROM N at lowest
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
        <div className="flex gap-2">
          <button
            onClick={() => handleAddressingChange("lsb")}
            className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
              options.addressingDirection === "lsb"
                ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
            }`}
          >
            LSB
          </button>
          <button
            onClick={() => handleAddressingChange("msb")}
            className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
              options.addressingDirection === "msb"
                ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
            }`}
          >
            MSB
          </button>
        </div>
      </div>

      {/* Invert Address Bits */}
      <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
        <ToggleSwitch checked={options.invertAddressBits} onChange={handleInvertChange} />
        <span className="flex items-center gap-1">
          Invert address bits
          <Tooltip content="For negative logic (active-low, pull-down addressing)" position="top">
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
    </div>
  );
}
