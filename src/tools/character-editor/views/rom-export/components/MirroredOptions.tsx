"use client";

import { useCallback, useMemo } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { Tooltip } from "@/core/components/Tooltip";
import type { RomEntry } from "@/tools/character-editor/lib/exports/multi";
import type { MirroredLayoutOptions } from "@/tools/character-editor/lib/exports/multiTypes";
import { formatByteSize, nextPowerOf2 } from "@/tools/character-editor/lib/exports/multi";
import { validateMirroredOptions } from "@/tools/character-editor/lib/exports/multiValidation";

/**
 * Filler byte presets
 */
const FILLER_BYTE_PRESETS = [
  { value: 0x00, label: "$00 (Zero)" },
  { value: 0xff, label: "$FF (All ones)" },
  { value: 0xea, label: "$EA (6502 NOP)" },
];

interface MirroredOptionsProps {
  options: MirroredLayoutOptions;
  onOptionsChange: (options: MirroredLayoutOptions) => void;
  roms: RomEntry[];
}

/**
 * Options component for Mirrored layout mode
 */
export function MirroredOptions({ options, onOptionsChange, roms }: MirroredOptionsProps) {
  // Validation
  const validation = useMemo(() => validateMirroredOptions(roms, options), [roms, options]);

  // Get ROM size (only valid for single ROM)
  const romSize = useMemo(() => {
    if (roms.length === 1) {
      return roms[0].size;
    }
    return 0;
  }, [roms]);

  // Generate target size options (powers of 2 starting from ROM size)
  const targetSizeOptions = useMemo(() => {
    if (romSize === 0) {
      return [{ value: 2048, label: "2 KB" }];
    }

    const options: { value: number; label: string }[] = [];
    let size = nextPowerOf2(romSize);
    const maxSize = 1024 * 1024; // 1 MB max

    while (size <= maxSize) {
      const mirrorCount = Math.floor(size / romSize);
      const label = `${formatByteSize(size)} (×${mirrorCount} mirrors)`;
      options.push({ value: size, label });
      size *= 2;
    }

    return options;
  }, [romSize]);

  // Calculate mirror info
  const mirrorInfo = useMemo(() => {
    if (romSize === 0) return null;

    const fullMirrors = Math.floor(options.targetSize / romSize);
    const partialSize = options.targetSize % romSize;
    const hasPartial = partialSize > 0;

    return {
      fullMirrors,
      partialSize,
      hasPartial,
      totalMirrors: fullMirrors + (hasPartial ? 1 : 0),
    };
  }, [romSize, options.targetSize]);

  const handleTargetSizeChange = useCallback(
    (targetSize: number) => {
      onOptionsChange({ ...options, targetSize });
    },
    [options, onOptionsChange],
  );

  const handleFillerByteChange = useCallback(
    (fillerByte: number) => {
      onOptionsChange({ ...options, fillerByte });
    },
    [options, onOptionsChange],
  );

  const handleTruncateChange = useCallback(
    (truncateToTarget: boolean) => {
      onOptionsChange({ ...options, truncateToTarget });
    },
    [options, onOptionsChange],
  );

  return (
    <div className="space-y-3">
      {/* Target Size */}
      <div>
        <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
          Target Size
          <Tooltip
            content="The final size of the mirrored output. The ROM will be repeated to fill this size."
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
          options={targetSizeOptions}
          value={options.targetSize}
          onChange={handleTargetSizeChange}
          ariaLabel="Target size"
        />
        {validation.error && <p className="text-xs text-red-400 mt-1">{validation.error}</p>}
        {validation.warnings.map((warning, i) => (
          <p key={i} className="text-xs text-amber-400 mt-1">
            {warning}
          </p>
        ))}
      </div>

      {/* Filler Byte - show when there might be partial mirrors */}
      {mirrorInfo?.hasPartial && (
        <div>
          <label className="flex items-center gap-1 text-xs text-gray-400 mb-1.5">
            Filler Byte
            <Tooltip
              content="The byte value used to fill partial mirror regions when the target size is not an exact multiple of ROM size"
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
            options={FILLER_BYTE_PRESETS}
            value={options.fillerByte ?? 0x00}
            onChange={handleFillerByteChange}
            ariaLabel="Filler byte"
          />
        </div>
      )}

      {/* Truncate Option */}
      <div>
        <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
          <ToggleSwitch checked={options.truncateToTarget ?? false} onChange={handleTruncateChange} />
          <span className="flex items-center gap-1">
            Truncate if larger
            <Tooltip
              content="If the ROM is larger than target size, truncate it instead of showing an error"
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
      </div>

      {/* Mirror Info */}
      {mirrorInfo && (
        <div className="bg-retro-navy/50 rounded-lg p-3 border border-retro-grid/30">
          <div className="flex justify-between items-center text-xs">
            <span className="text-gray-400">ROM Size</span>
            <span className="font-mono text-retro-cyan">{formatByteSize(romSize)}</span>
          </div>
          <div className="flex justify-between items-center text-xs mt-1">
            <span className="text-gray-400">Mirrors</span>
            <span className="font-mono text-retro-cyan">
              {mirrorInfo.fullMirrors}
              {mirrorInfo.hasPartial && " + partial"}
            </span>
          </div>
          {mirrorInfo.hasPartial && (
            <div className="flex justify-between items-center text-xs mt-1">
              <span className="text-gray-400">Partial Mirror</span>
              <span className="font-mono text-amber-400">{formatByteSize(mirrorInfo.partialSize)}</span>
            </div>
          )}
        </div>
      )}

      {/* Visual Mirror Preview */}
      {mirrorInfo && mirrorInfo.totalMirrors <= 8 && (
        <div className="bg-black/30 rounded-lg p-3">
          <div className="text-[10px] text-gray-400 mb-2">Mirror Layout</div>
          <div className="flex gap-1">
            {Array.from({ length: mirrorInfo.totalMirrors }).map((_, i) => {
              const isPartial = i === mirrorInfo.totalMirrors - 1 && mirrorInfo.hasPartial;
              const width = isPartial ? `${(mirrorInfo.partialSize / romSize) * 100}%` : "100%";

              return (
                <div
                  key={i}
                  className={`
                    h-6 rounded text-[9px] flex items-center justify-center
                    ${isPartial ? "bg-amber-500/30 border border-amber-500/50" : "bg-retro-cyan/30 border border-retro-cyan/50"}
                  `}
                  style={{
                    width: isPartial ? width : undefined,
                    flexGrow: isPartial ? 0 : 1,
                    flexShrink: 0,
                  }}
                >
                  {i === 0 ? "ROM" : `M${i}`}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
