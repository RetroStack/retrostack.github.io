"use client";

import { useState, useCallback, useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { Tooltip } from "@/core/components/Tooltip";
import type { RomEntry } from "@/tools/character-editor/lib/exports/multi";
import type { BankedLayoutOptions } from "@/tools/character-editor/lib/exports/multiTypes";
import { FILLER_BYTE_PRESETS } from "@/tools/character-editor/lib/exports/multi";
import { BANK_SIZE_PRESETS, BANK_HEADER_FORMAT_PRESETS } from "@/tools/character-editor/lib/exports/multiTypes";
import { validateBankedOptions } from "@/tools/character-editor/lib/exports/multiValidation";

interface BankedOptionsProps {
  options: BankedLayoutOptions;
  onOptionsChange: (options: BankedLayoutOptions) => void;
  roms: RomEntry[];
}

/**
 * Options component for Banked layout mode
 */
export function BankedOptions({ options, onOptionsChange, roms }: BankedOptionsProps) {
  // Custom filler byte state
  const [useCustomFiller, setUseCustomFiller] = useState(false);
  const [customFillerInput, setCustomFillerInput] = useState("00");

  // Validation
  const validation = useMemo(() => validateBankedOptions(roms, options), [roms, options]);

  // Check if any ROM needs filler
  const needsFiller = useMemo(() => {
    return roms.some((rom) => rom.size < options.bankSize);
  }, [roms, options.bankSize]);

  const handleBankSizeChange = useCallback(
    (bankSize: number) => {
      onOptionsChange({ ...options, bankSize });
    },
    [options, onOptionsChange],
  );

  const handleHeaderFormatChange = useCallback(
    (headerFormat: "none" | "simple" | "detailed") => {
      onOptionsChange({ ...options, headerFormat });
    },
    [options, onOptionsChange],
  );

  const handleAddressingChange = useCallback(
    (addressingDirection: "lsb" | "msb") => {
      onOptionsChange({ ...options, addressingDirection });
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
      {/* Bank Size */}
      <div>
        <label className="block text-xs text-gray-400 mb-1.5">Bank Size</label>
        <SingleSelectDropdown
          options={BANK_SIZE_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          value={options.bankSize}
          onChange={handleBankSizeChange}
          ariaLabel="Bank size"
        />
        {validation.error && <p className="text-xs text-red-400 mt-1">{validation.error}</p>}
        {validation.warnings.map((warning, i) => (
          <p key={i} className="text-xs text-amber-400 mt-1">
            {warning}
          </p>
        ))}
      </div>

      {/* Header Format */}
      <div>
        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Header Format
          <Tooltip
            content={
              <div className="space-y-1">
                <div>
                  <strong>None:</strong> No header, just bank data
                </div>
                <div>
                  <strong>Simple:</strong> 8-byte header with bank count and size
                </div>
                <div>
                  <strong>Detailed:</strong> Header with bank table for each ROM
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
          options={BANK_HEADER_FORMAT_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          value={options.headerFormat}
          onChange={(v) => handleHeaderFormatChange(v as "none" | "simple" | "detailed")}
          ariaLabel="Header format"
        />
      </div>

      {/* Addressing Direction */}
      <div>
        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Bank Ordering
          <Tooltip
            content={
              <div className="space-y-1">
                <div>
                  <strong>LSB:</strong> Bank 0 first, Bank N last
                </div>
                <div>
                  <strong>MSB:</strong> Bit-reversed bank ordering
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
    </div>
  );
}
