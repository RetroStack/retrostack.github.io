"use client";

import { useState, useCallback, useMemo, useId } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import type { RomEntry } from "@/tools/character-editor/lib/export/multi";
import type { BankedLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { FILLER_BYTE_PRESETS } from "@/tools/character-editor/lib/export/multi";
import { BANK_SIZE_PRESETS, BANK_HEADER_FORMAT_PRESETS } from "@/tools/character-editor/lib/export/multiTypes";
import { validateBankedOptions } from "@/tools/character-editor/lib/export/multiValidation";
import { HelpHint } from "@/tools/character-editor/views/rom-export/components/HelpHint";
import { BaseAddressField } from "@/tools/character-editor/views/rom-export/components/BaseAddressField";

interface BankedOptionsProps {
  options: BankedLayoutOptions;
  onOptionsChange: (options: BankedLayoutOptions) => void;
  roms: RomEntry[];
}

/**
 * Options component for Banked layout mode
 */
export function BankedOptions({ options, onOptionsChange, roms }: BankedOptionsProps) {
  // Each label is tied to its field by an id of this component's own.
  const fieldId = useId();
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
        <span className="block text-xs text-gray-400 mb-1.5">Bank Size</span>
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
        <div className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Header Format
          <HelpHint
            label="About Header Format"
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
          />
        </div>
        <SingleSelectDropdown
          options={BANK_HEADER_FORMAT_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          value={options.headerFormat}
          onChange={(v) => handleHeaderFormatChange(v as "none" | "simple" | "detailed")}
          ariaLabel="Header format"
        />
      </div>

      {/* Base Address: for the last step's address map */}
      <BaseAddressField value={options.baseAddress} onChange={(baseAddress) => onOptionsChange({ ...options, baseAddress })} />

      {/* Addressing Direction */}
      <div role="group" aria-labelledby={`${fieldId}-bank-ordering`}>
        <div className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          <span id={`${fieldId}-bank-ordering`}>Bank Ordering</span>
          <HelpHint
            label="About Bank Ordering"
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
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => handleAddressingChange("lsb")}
            aria-pressed={options.addressingDirection === "lsb"}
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
            aria-pressed={options.addressingDirection === "msb"}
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
          <span className="block text-xs text-gray-400 mb-1.5">Filler Byte</span>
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
