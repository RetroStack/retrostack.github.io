"use client";

import { useCallback, useMemo } from "react";
import { SingleSelectDropdown } from "@/components/ui/SingleSelectDropdown";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { Tooltip } from "@/components/ui/Tooltip";
import type { PackLayoutOptions, RomEntry } from "@/lib/character-editor/exports/multi";
import { formatByteSize, nextPowerOf2 } from "@/lib/character-editor/exports/multi";

interface PackOptionsProps {
  options: PackLayoutOptions;
  onOptionsChange: (options: PackLayoutOptions) => void;
  roms: RomEntry[];
}

/**
 * Filler byte presets
 */
const FILLER_BYTE_PRESETS = [
  { value: 0x00, label: "$00 (Zero)" },
  { value: 0xff, label: "$FF (All ones)" },
  { value: 0xea, label: "$EA (6502 NOP)" },
  { value: 0x00, label: "$00 (Z80 NOP)" },
];

/**
 * Options component for Pack layout mode
 */
export function PackOptions({ options, onOptionsChange, roms }: PackOptionsProps) {
  // Calculate raw total size
  const rawTotalSize = useMemo(() => {
    return roms.reduce((sum, rom) => sum + rom.size, 0);
  }, [roms]);

  // Calculate padded size based on options
  const paddedSize = useMemo(() => {
    if (options.padToSize && options.padToSize > rawTotalSize) {
      return options.padToSize;
    }
    if (options.padToPowerOf2) {
      return nextPowerOf2(rawTotalSize);
    }
    return rawTotalSize;
  }, [rawTotalSize, options.padToSize, options.padToPowerOf2]);

  // Generate pad-to-size options (powers of 2 that make sense)
  const padToSizeOptions = useMemo(() => {
    const result: { value: number; label: string }[] = [
      { value: 0, label: "No padding" },
    ];

    let size = nextPowerOf2(rawTotalSize);
    const maxSize = 1024 * 1024; // 1 MB max

    while (size <= maxSize) {
      result.push({ value: size, label: formatByteSize(size) });
      size *= 2;
    }

    return result;
  }, [rawTotalSize]);

  const handlePadToPowerOf2Change = useCallback(
    (enabled: boolean) => {
      onOptionsChange({
        ...options,
        padToPowerOf2: enabled,
        // Clear padToSize when enabling power of 2
        padToSize: enabled ? undefined : options.padToSize,
      });
    },
    [options, onOptionsChange]
  );

  const handlePadToSizeChange = useCallback(
    (size: number) => {
      onOptionsChange({
        ...options,
        padToSize: size > 0 ? size : undefined,
        // Disable power of 2 when setting specific size
        padToPowerOf2: size > 0 ? false : options.padToPowerOf2,
      });
    },
    [options, onOptionsChange]
  );

  const handleFillerByteChange = useCallback(
    (fillerByte: number) => {
      onOptionsChange({ ...options, fillerByte });
    },
    [options, onOptionsChange]
  );

  const showFillerOptions = options.padToPowerOf2 || (options.padToSize && options.padToSize > rawTotalSize);

  return (
    <div className="space-y-3">
      {/* Pack Info */}
      <div className="bg-retro-navy/50 rounded-lg p-3 border border-retro-grid/30">
        <div className="flex justify-between items-center text-xs">
          <span className="text-gray-400">Raw Size</span>
          <span className="font-mono text-retro-cyan">{formatByteSize(rawTotalSize)}</span>
        </div>
        {paddedSize !== rawTotalSize && (
          <div className="flex justify-between items-center text-xs mt-1">
            <span className="text-gray-400">Padded Size</span>
            <span className="font-mono text-retro-amber">{formatByteSize(paddedSize)}</span>
          </div>
        )}
      </div>

      {/* Pad to Power of 2 */}
      <div>
        <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
          <ToggleSwitch
            checked={options.padToPowerOf2 ?? false}
            onChange={handlePadToPowerOf2Change}
          />
          <span className="flex items-center gap-1">
            Pad to power of 2
            <Tooltip
              content="Pad the output to the next power of 2 size (2KB, 4KB, 8KB, etc.)"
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
          </span>
        </label>
      </div>

      {/* Pad to Specific Size */}
      <div>
        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Pad to Size
          <Tooltip
            content="Pad the output to a specific size (must be larger than raw size)"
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
        </label>
        {!options.padToPowerOf2 ? (
          <SingleSelectDropdown
            options={padToSizeOptions}
            value={options.padToSize ?? 0}
            onChange={handlePadToSizeChange}
            ariaLabel="Pad to size"
          />
        ) : (
          <div className="px-3 py-2 bg-retro-dark/50 border border-retro-grid/30 rounded text-sm text-gray-500">
            Using power of 2 padding
          </div>
        )}
      </div>

      {/* Filler Byte */}
      {showFillerOptions && (
        <div>
          <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
            Filler Byte
            <Tooltip
              content="The byte value used to fill padding regions"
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
          </label>
          <SingleSelectDropdown
            options={FILLER_BYTE_PRESETS}
            value={options.fillerByte ?? 0x00}
            onChange={handleFillerByteChange}
            ariaLabel="Filler byte"
          />
        </div>
      )}

      {/* Visual Pack Preview */}
      {roms.length > 0 && (
        <div className="bg-black/30 rounded-lg p-3">
          <div className="text-[10px] text-gray-500 mb-2">Pack Layout</div>
          <div className="flex gap-0.5">
            {roms.slice(0, 6).map((rom, i) => (
              <div
                key={rom.id}
                className="h-6 rounded text-[9px] flex items-center justify-center border border-retro-cyan/50 bg-retro-cyan/30"
                style={{
                  flexGrow: rom.size,
                  minWidth: "20px",
                }}
                title={`${rom.name}: ${formatByteSize(rom.size)}`}
              >
                {i + 1}
              </div>
            ))}
            {roms.length > 6 && (
              <div className="px-1 text-[9px] text-gray-500">+{roms.length - 6}</div>
            )}
            {paddedSize > rawTotalSize && (
              <div
                className="h-6 rounded text-[9px] flex items-center justify-center border border-amber-500/50 bg-amber-500/30"
                style={{
                  flexGrow: paddedSize - rawTotalSize,
                  minWidth: "20px",
                }}
                title={`Padding: ${formatByteSize(paddedSize - rawTotalSize)}`}
              >
                Pad
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
