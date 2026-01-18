"use client";

import { useCallback, useState } from "react";
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { Tooltip } from "@/components/ui/Tooltip";
import type { AddressDisplayOptions, AddressFormat } from "@/lib/character-editor/exports/multi";

interface AddressDisplayPanelProps {
  options: AddressDisplayOptions;
  onOptionsChange: (options: AddressDisplayOptions) => void;
}

/**
 * Page size presets
 */
const PAGE_SIZE_PRESETS = [
  { value: 256, label: "256 B ($100)" },
  { value: 512, label: "512 B ($200)" },
  { value: 1024, label: "1 KB ($400)" },
  { value: 2048, label: "2 KB ($800)" },
  { value: 4096, label: "4 KB ($1000)" },
  { value: 8192, label: "8 KB ($2000)" },
];

/**
 * Format address presets
 */
const ADDRESS_FORMAT_PRESETS = [
  { value: "hex" as AddressFormat, label: "Hexadecimal ($0000)" },
  { value: "decimal" as AddressFormat, label: "Decimal" },
];

/**
 * Common base address presets
 */
const BASE_ADDRESS_PRESETS = [
  { value: 0x0000, label: "$0000" },
  { value: 0x8000, label: "$8000" },
  { value: 0xc000, label: "$C000" },
  { value: 0xe000, label: "$E000" },
  { value: 0xf000, label: "$F000" },
];

/**
 * Collapsible panel for address display options
 */
export function AddressDisplayPanel({ options, onOptionsChange }: AddressDisplayPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [useCustomAddress, setUseCustomAddress] = useState(false);
  const [customAddressInput, setCustomAddressInput] = useState("0000");

  const handleShowAddressesChange = useCallback(
    (showAddresses: boolean) => {
      onOptionsChange({ ...options, showAddresses });
      if (showAddresses && !isExpanded) {
        setIsExpanded(true);
      }
    },
    [options, onOptionsChange, isExpanded]
  );

  const handleFormatChange = useCallback(
    (format: AddressFormat) => {
      onOptionsChange({ ...options, format });
    },
    [options, onOptionsChange]
  );

  const handleBaseAddressPresetChange = useCallback(
    (value: number) => {
      if (value === -1) {
        setUseCustomAddress(true);
        setCustomAddressInput(options.baseAddress.toString(16).padStart(4, "0").toUpperCase());
      } else {
        setUseCustomAddress(false);
        onOptionsChange({ ...options, baseAddress: value });
      }
    },
    [options, onOptionsChange]
  );

  const handleCustomAddressInput = useCallback(
    (input: string) => {
      const cleaned = input
        .replace(/[^0-9a-fA-F]/g, "")
        .slice(0, 6)
        .toUpperCase();
      setCustomAddressInput(cleaned);
      const parsed = parseInt(cleaned || "0", 16);
      if (!isNaN(parsed) && parsed >= 0) {
        onOptionsChange({ ...options, baseAddress: parsed });
      }
    },
    [options, onOptionsChange]
  );

  const handleShowPageNumbersChange = useCallback(
    (showPageNumbers: boolean) => {
      onOptionsChange({ ...options, showPageNumbers });
    },
    [options, onOptionsChange]
  );

  const handlePageSizeChange = useCallback(
    (pageSize: number) => {
      onOptionsChange({ ...options, pageSize });
    },
    [options, onOptionsChange]
  );

  return (
    <div className="border-t border-retro-grid/30 pt-4">
      {/* Header with toggle */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 text-xs font-medium text-gray-400 hover:text-gray-300 transition-colors"
        >
          <svg
            className={`w-3 h-3 transition-transform ${isExpanded ? "rotate-90" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          Address Display
          <Tooltip
            content="Display memory addresses in the preview (visual only - does not affect binary output)"
            position="top"
          >
            <span className="cursor-help text-gray-500 hover:text-gray-300">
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
        </button>
        <ToggleSwitch
          checked={options.showAddresses}
          onChange={handleShowAddressesChange}
        />
      </div>

      {/* Expanded options */}
      {isExpanded && options.showAddresses && (
        <div className="space-y-3 pl-5 border-l border-retro-grid/20">
          {/* Address Format */}
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Format</label>
            <SingleSelectDropdown
              options={ADDRESS_FORMAT_PRESETS}
              value={options.format}
              onChange={(v) => handleFormatChange(v as AddressFormat)}
              ariaLabel="Address format"
            />
          </div>

          {/* Base Address */}
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Base Address</label>
            <div className="flex gap-2">
              <div className="flex-1">
                <SingleSelectDropdown
                  options={[
                    ...BASE_ADDRESS_PRESETS,
                    { value: -1, label: "Custom..." },
                  ]}
                  value={useCustomAddress ? -1 : options.baseAddress}
                  onChange={handleBaseAddressPresetChange}
                  ariaLabel="Base address"
                />
              </div>
              {useCustomAddress && (
                <div className="w-24">
                  <div className="flex items-center">
                    <span className="text-xs text-gray-500 mr-1">$</span>
                    <input
                      type="text"
                      value={customAddressInput}
                      onChange={(e) => handleCustomAddressInput(e.target.value)}
                      maxLength={6}
                      className="w-full px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white font-mono focus:outline-none focus:border-retro-cyan"
                      placeholder="0000"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Page Numbers */}
          <div>
            <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer mb-1.5">
              <ToggleSwitch
                checked={options.showPageNumbers}
                onChange={handleShowPageNumbersChange}
              />
              Show page numbers
            </label>
            {options.showPageNumbers && (
              <div className="mt-2">
                <label className="block text-xs text-gray-500 mb-1">Page Size</label>
                <SingleSelectDropdown
                  options={PAGE_SIZE_PRESETS}
                  value={options.pageSize}
                  onChange={handlePageSizeChange}
                  ariaLabel="Page size"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
