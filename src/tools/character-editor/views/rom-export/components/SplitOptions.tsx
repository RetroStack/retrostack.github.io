"use client";

import { useCallback, useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { Tooltip } from "@/core/components/Tooltip";
import type { RomEntry } from "@/tools/character-editor/lib/exports/multi";
import type { SplitLayoutOptions, SplitWordSize, SplitByteOrder, OddSizeHandling } from "@/tools/character-editor/lib/exports/multiTypes";
import { formatByteSize } from "@/tools/character-editor/lib/exports/multi";
import { SPLIT_WORD_SIZE_PRESETS } from "@/tools/character-editor/lib/exports/multiTypes";
import { validateSplitOptions } from "@/tools/character-editor/lib/exports/multiValidation";

/**
 * Filler byte presets
 */
const FILLER_BYTE_PRESETS = [
  { value: 0x00, label: "$00 (Zero)" },
  { value: 0xff, label: "$FF (All ones)" },
];

interface SplitOptionsProps {
  options: SplitLayoutOptions;
  onOptionsChange: (options: SplitLayoutOptions) => void;
  roms: RomEntry[];
}

/**
 * Options component for Split layout mode
 */
export function SplitOptions({ options, onOptionsChange, roms }: SplitOptionsProps) {
  // Validation
  const validation = useMemo(() => validateSplitOptions(roms, options), [roms, options]);

  // Get ROM size (only valid for single ROM)
  const romSize = useMemo(() => {
    if (roms.length === 1) {
      return roms[0].size;
    }
    return 0;
  }, [roms]);

  // Calculate split info
  const splitInfo = useMemo(() => {
    if (romSize === 0) return null;

    const bytesPerWord = options.wordSize / 8;
    const wordCount = Math.floor(romSize / bytesPerWord);
    const sectionCount = bytesPerWord;
    const sectionSize = wordCount;
    const droppedBytes = romSize % bytesPerWord;

    return {
      wordCount,
      sectionCount,
      sectionSize,
      droppedBytes,
    };
  }, [romSize, options.wordSize]);

  // Generate section labels based on options
  const sectionLabels = useMemo(() => {
    if (options.wordSize === 16) {
      return options.byteOrder === "high-first" ? ["High", "Low"] : ["Low", "High"];
    }
    // 32-bit
    const labels = ["B3", "B2", "B1", "B0"];
    return options.byteOrder === "high-first" ? labels : [...labels].reverse();
  }, [options.wordSize, options.byteOrder]);

  const handleWordSizeChange = useCallback(
    (wordSize: SplitWordSize) => {
      onOptionsChange({ ...options, wordSize });
    },
    [options, onOptionsChange],
  );

  const handleByteOrderChange = useCallback(
    (byteOrder: SplitByteOrder) => {
      onOptionsChange({ ...options, byteOrder });
    },
    [options, onOptionsChange],
  );

  const handleOddSizeHandlingChange = useCallback(
    (oddSizeHandling: OddSizeHandling) => {
      onOptionsChange({ ...options, oddSizeHandling });
    },
    [options, onOptionsChange],
  );

  const handleFillerByteChange = useCallback(
    (fillerByte: number) => {
      onOptionsChange({ ...options, fillerByte });
    },
    [options, onOptionsChange],
  );

  const handleOutputSeparateFilesChange = useCallback(
    (outputSeparateFiles: boolean) => {
      onOptionsChange({ ...options, outputSeparateFiles });
    },
    [options, onOptionsChange],
  );

  // Check if ROM has odd size
  const hasOddSize = splitInfo && splitInfo.droppedBytes > 0;

  return (
    <div className="space-y-3">
      {/* Word Size */}
      <div>
        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Word Size
          <Tooltip
            content={
              <div className="space-y-1">
                <div>
                  <strong>16-bit:</strong> Split into 2 sections (high/low bytes)
                </div>
                <div>
                  <strong>32-bit:</strong> Split into 4 sections (4 bytes)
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
          options={SPLIT_WORD_SIZE_PRESETS.map((p) => ({ value: p.value, label: p.label }))}
          value={options.wordSize}
          onChange={(v) => handleWordSizeChange(v as SplitWordSize)}
          ariaLabel="Word size"
        />
        {validation.error && <p className="text-xs text-red-400 mt-1">{validation.error}</p>}
        {validation.warnings.map((warning, i) => (
          <p key={i} className="text-xs text-amber-400 mt-1">
            {warning}
          </p>
        ))}
      </div>

      {/* Byte Order */}
      <div>
        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Section Order
          <Tooltip
            content={
              <div className="space-y-1">
                <div>
                  <strong>High first:</strong> Most significant bytes in first section
                </div>
                <div>
                  <strong>Low first:</strong> Least significant bytes in first section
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
            onClick={() => handleByteOrderChange("high-first")}
            className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
              options.byteOrder === "high-first"
                ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
            }`}
          >
            High First
          </button>
          <button
            onClick={() => handleByteOrderChange("low-first")}
            className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
              options.byteOrder === "low-first"
                ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
            }`}
          >
            Low First
          </button>
        </div>
      </div>

      {/* Odd Size Handling - show when ROM size doesn't align with word size */}
      {hasOddSize && (
        <div>
          <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
            Odd Size Handling
            <Tooltip content="How to handle ROM sizes that don't divide evenly by word size" position="top">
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
              onClick={() => handleOddSizeHandlingChange("truncate")}
              className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                (options.oddSizeHandling ?? "truncate") === "truncate"
                  ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                  : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
              }`}
            >
              Truncate
            </button>
            <button
              onClick={() => handleOddSizeHandlingChange("pad")}
              className={`flex-1 px-3 py-2 text-xs rounded border transition-colors ${
                options.oddSizeHandling === "pad"
                  ? "border-retro-cyan bg-retro-cyan/10 text-retro-cyan"
                  : "border-retro-grid/50 text-gray-400 hover:border-retro-grid"
              }`}
            >
              Pad
            </button>
          </div>
        </div>
      )}

      {/* Filler Byte - show when padding is enabled */}
      {hasOddSize && options.oddSizeHandling === "pad" && (
        <div>
          <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
            Filler Byte
            <Tooltip content="The byte value used to pad the last word when ROM size is not aligned" position="top">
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
            options={FILLER_BYTE_PRESETS}
            value={options.fillerByte ?? 0x00}
            onChange={handleFillerByteChange}
            ariaLabel="Filler byte"
          />
        </div>
      )}

      {/* Output Separate Files Toggle */}
      <div>
        <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
          <ToggleSwitch checked={options.outputSeparateFiles ?? false} onChange={handleOutputSeparateFilesChange} />
          <span className="flex items-center gap-1">
            Download as separate files (ZIP)
            <Tooltip content="Download each byte section as a separate file in a ZIP archive" position="top">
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

      {/* Split Info */}
      {splitInfo && (
        <div className="bg-retro-navy/50 rounded-lg p-3 border border-retro-grid/30">
          <div className="flex justify-between items-center text-xs">
            <span className="text-gray-400">Input Words</span>
            <span className="font-mono text-retro-cyan">{splitInfo.wordCount}</span>
          </div>
          <div className="flex justify-between items-center text-xs mt-1">
            <span className="text-gray-400">Output Sections</span>
            <span className="font-mono text-retro-cyan">{splitInfo.sectionCount}</span>
          </div>
          <div className="flex justify-between items-center text-xs mt-1">
            <span className="text-gray-400">Section Size</span>
            <span className="font-mono text-retro-cyan">{formatByteSize(splitInfo.sectionSize)}</span>
          </div>
          {splitInfo.droppedBytes > 0 && (
            <div className="flex justify-between items-center text-xs mt-1">
              <span className="text-gray-400">Dropped Bytes</span>
              <span className="font-mono text-amber-400">{splitInfo.droppedBytes}</span>
            </div>
          )}
        </div>
      )}

      {/* Visual Split Preview */}
      {splitInfo && (
        <div className="bg-black/30 rounded-lg p-3">
          <div className="text-[10px] text-gray-400 mb-2">Split Layout</div>

          {/* Input visualization */}
          <div className="mb-2">
            <div className="text-[9px] text-gray-400 mb-1">Input (Words)</div>
            <div className="flex gap-0.5">
              {Array.from({ length: Math.min(4, splitInfo.wordCount) }).map((_, i) => (
                <div
                  key={i}
                  className="flex-1 h-5 bg-gray-700/50 border border-gray-600 rounded flex items-center justify-center"
                >
                  {options.wordSize === 16 ? (
                    <div className="flex gap-px text-[8px]">
                      <span className="text-pink-400">H</span>
                      <span className="text-sky-400">L</span>
                    </div>
                  ) : (
                    <div className="flex gap-px text-[8px]">
                      <span className="text-pink-400">3</span>
                      <span className="text-orange-400">2</span>
                      <span className="text-green-400">1</span>
                      <span className="text-sky-400">0</span>
                    </div>
                  )}
                </div>
              ))}
              {splitInfo.wordCount > 4 && <div className="px-1 text-[9px] text-gray-400">...</div>}
            </div>
          </div>

          {/* Output visualization */}
          <div>
            <div className="text-[9px] text-gray-400 mb-1">Output (Sections)</div>
            <div className="flex gap-1">
              {sectionLabels.map((label, i) => {
                const colors = [
                  "bg-pink-500/30 border-pink-500/50",
                  "bg-orange-500/30 border-orange-500/50",
                  "bg-green-500/30 border-green-500/50",
                  "bg-sky-500/30 border-sky-500/50",
                ];
                return (
                  <div
                    key={i}
                    className={`flex-1 h-6 rounded text-[9px] flex items-center justify-center border ${colors[i]}`}
                  >
                    {label}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
