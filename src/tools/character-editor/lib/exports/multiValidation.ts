/**
 * Multi-ROM Export Validation
 *
 * Mode-specific validation functions for layout options.
 *
 * @module lib/character-editor/exports/multiValidation
 */

import type { RomEntry } from "./multi";
import { formatByteSize, calculateSlotCount } from "./multi";
import type {
  LayoutOptions,
  LayoutMode,
  SlotLayoutOptions,
  PageAlignedLayoutOptions,
  BankedLayoutOptions,
  InterleavedLayoutOptions,
  MirroredLayoutOptions,
  SplitLayoutOptions,
} from "./multiTypes";

/**
 * Validation result with error and warning messages
 */
export interface ValidationResult {
  /** Whether the configuration is valid (can proceed with export) */
  valid: boolean;
  /** Error message if invalid (blocks export) */
  error: string | null;
  /** Warning messages (doesn't block export but user should be aware) */
  warnings: string[];
}

/**
 * Create a successful validation result
 */
function success(warnings: string[] = []): ValidationResult {
  return { valid: true, error: null, warnings };
}

/**
 * Create a failed validation result
 */
function failure(error: string, warnings: string[] = []): ValidationResult {
  return { valid: false, error, warnings };
}

/**
 * Check if a number is a power of 2
 */
function isPowerOf2(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}

/**
 * Validate ROM count for a mode
 */
export function validateRomCount(
  roms: RomEntry[],
  mode: LayoutMode
): ValidationResult {
  const modeInfo = {
    pack: { minRoms: 1, maxRoms: null, name: "Pack" },
    slot: { minRoms: 1, maxRoms: null, name: "Slot" },
    "page-aligned": { minRoms: 1, maxRoms: null, name: "Page-Aligned" },
    banked: { minRoms: 1, maxRoms: null, name: "Banked" },
    interleaved: { minRoms: 2, maxRoms: null, name: "Interleaved" },
    mirrored: { minRoms: 1, maxRoms: 1, name: "Mirrored" },
    split: { minRoms: 1, maxRoms: 1, name: "Split" },
  } as const;

  const info = modeInfo[mode];

  if (roms.length < info.minRoms) {
    return failure(
      `${info.name} mode requires at least ${info.minRoms} ROM${info.minRoms > 1 ? "s" : ""}`
    );
  }

  if (info.maxRoms !== null && roms.length > info.maxRoms) {
    return failure(
      `${info.name} mode supports at most ${info.maxRoms} ROM${info.maxRoms > 1 ? "s" : ""}`
    );
  }

  return success();
}

/**
 * Validate Pack mode options
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function validatePackOptions(roms: RomEntry[]): ValidationResult {
  // Pack mode has no constraints - roms param kept for consistent signature
  return success();
}

/**
 * Validate Slot mode options
 */
export function validateSlotOptions(
  roms: RomEntry[],
  options: SlotLayoutOptions
): ValidationResult {
  const warnings: string[] = [];

  // Check that all ROMs fit in the slot size
  for (const rom of roms) {
    if (rom.size > options.slotSize) {
      return failure(
        `ROM "${rom.name}" (${formatByteSize(rom.size)}) exceeds slot size (${formatByteSize(options.slotSize)})`
      );
    }
  }

  // Warn if slot size is not a power of 2
  if (!isPowerOf2(options.slotSize)) {
    warnings.push("Slot size is not a power of 2, which may cause addressing issues");
  }

  const slotCount = calculateSlotCount(roms.length, options);
  if (slotCount > roms.length) {
    warnings.push(
      `${options.invertAddressBits ? "Inverted" : "MSB"} addressing spreads ${roms.length} ROMs over ${slotCount} slots; ${slotCount - roms.length} will be filler`
    );
  }

  return success(warnings);
}

/**
 * Validate Page-Aligned mode options
 */
export function validatePageAlignedOptions(
  roms: RomEntry[],
  options: PageAlignedLayoutOptions
): ValidationResult {
  const warnings: string[] = [];

  // Page size must be at least 1
  if (options.pageSize < 1) {
    return failure("Page size must be at least 1 byte");
  }

  // Warn if page size is not a power of 2
  if (!isPowerOf2(options.pageSize)) {
    warnings.push("Page size is not a power of 2, which may cause addressing issues");
  }

  return success(warnings);
}

/**
 * Validate Banked mode options
 */
export function validateBankedOptions(
  roms: RomEntry[],
  options: BankedLayoutOptions
): ValidationResult {
  const warnings: string[] = [];

  // Check that all ROMs fit in the bank size
  for (const rom of roms) {
    if (rom.size > options.bankSize) {
      return failure(
        `ROM "${rom.name}" (${formatByteSize(rom.size)}) exceeds bank size (${formatByteSize(options.bankSize)})`
      );
    }
  }

  // Warn if bank size is not a power of 2
  if (!isPowerOf2(options.bankSize)) {
    warnings.push("Bank size is not a power of 2, which may cause addressing issues");
  }

  const bankCount = calculateSlotCount(roms.length, {
    addressingDirection: options.addressingDirection,
    invertAddressBits: false,
  });
  if (bankCount > roms.length) {
    warnings.push(
      `MSB addressing spreads ${roms.length} ROMs over ${bankCount} banks; ${bankCount - roms.length} will be filler`
    );
  }

  return success(warnings);
}

/**
 * Validate Interleaved mode options
 */
export function validateInterleavedOptions(
  roms: RomEntry[],
  options: InterleavedLayoutOptions
): ValidationResult {
  const warnings: string[] = [];

  // Need at least 2 ROMs for interleaving
  if (roms.length < 2) {
    return failure("Interleaved mode requires at least 2 ROMs");
  }

  // Check for size differences
  const sizes = roms.map((r) => r.size);
  const maxSize = Math.max(...sizes);
  const minSize = Math.min(...sizes);

  if (maxSize !== minSize) {
    const diff = maxSize - minSize;
    const diffPercent = ((diff / maxSize) * 100).toFixed(0);
    if (options.padShorter) {
      warnings.push(
        `ROM sizes differ by ${formatByteSize(diff)} (${diffPercent}%). Shorter ROMs will be padded.`
      );
    } else {
      warnings.push(
        `ROM sizes differ by ${formatByteSize(diff)} (${diffPercent}%). Output may have gaps.`
      );
    }
  }

  // Check for minimum unit alignment
  const unitSize = options.unit === "byte" ? 1 : options.unit === "word" ? 2 : 4;
  for (const rom of roms) {
    if (rom.size % unitSize !== 0) {
      warnings.push(
        `ROM "${rom.name}" size is not aligned to ${options.unit} boundary`
      );
    }
  }

  return success(warnings);
}

/**
 * Validate Mirrored mode options
 */
export function validateMirroredOptions(
  roms: RomEntry[],
  options: MirroredLayoutOptions
): ValidationResult {
  const warnings: string[] = [];

  // Need exactly 1 ROM for mirroring
  if (roms.length !== 1) {
    return failure("Mirrored mode requires exactly 1 ROM");
  }

  const rom = roms[0];

  // Target size must be >= ROM size (unless truncate is enabled)
  if (options.targetSize < rom.size && !options.truncateToTarget) {
    return failure(
      `Target size (${formatByteSize(options.targetSize)}) must be at least ROM size (${formatByteSize(rom.size)}). Enable "Truncate if larger" to allow.`
    );
  }

  // Warn if truncating
  if (options.targetSize < rom.size && options.truncateToTarget) {
    warnings.push(
      `ROM will be truncated from ${formatByteSize(rom.size)} to ${formatByteSize(options.targetSize)}`
    );
  }

  // Warn if target size is not a power of 2
  if (!isPowerOf2(options.targetSize)) {
    warnings.push("Target size is not a power of 2, which may cause addressing issues");
  }

  // Warn if target size is not a multiple of ROM size (only when mirroring, not truncating)
  if (options.targetSize > rom.size && options.targetSize % rom.size !== 0) {
    warnings.push(
      `Target size is not a multiple of ROM size. Final mirror will be partial.`
    );
  }

  return success(warnings);
}

/**
 * Validate Split mode options
 */
export function validateSplitOptions(
  roms: RomEntry[],
  options: SplitLayoutOptions
): ValidationResult {
  const warnings: string[] = [];

  // Need exactly 1 ROM for splitting
  if (roms.length !== 1) {
    return failure("Split mode requires exactly 1 ROM");
  }

  const rom = roms[0];
  const bytesPerWord = options.wordSize / 8;

  // ROM size must be at least one word
  if (rom.size < bytesPerWord) {
    return failure(
      `ROM size (${formatByteSize(rom.size)}) is smaller than word size (${bytesPerWord} bytes)`
    );
  }

  // Warn if ROM size is not a multiple of word size
  if (rom.size % bytesPerWord !== 0) {
    const lostBytes = rom.size % bytesPerWord;
    warnings.push(
      `ROM size is not a multiple of word size. Last ${lostBytes} byte(s) will be dropped.`
    );
  }

  return success(warnings);
}

/**
 * Dispatch to the appropriate validator based on layout options
 */
export function validateLayoutOptions(
  roms: RomEntry[],
  layoutOptions: LayoutOptions
): ValidationResult {
  switch (layoutOptions.mode) {
    case "pack":
      return validatePackOptions(roms);
    case "slot":
      return validateSlotOptions(roms, layoutOptions);
    case "page-aligned":
      return validatePageAlignedOptions(roms, layoutOptions);
    case "banked":
      return validateBankedOptions(roms, layoutOptions);
    case "interleaved":
      return validateInterleavedOptions(roms, layoutOptions);
    case "mirrored":
      return validateMirroredOptions(roms, layoutOptions);
    case "split":
      return validateSplitOptions(roms, layoutOptions);
  }
}

/**
 * Check if a mode is available for the current ROM selection
 */
export function isModeAvailable(
  roms: RomEntry[],
  mode: LayoutMode
): { available: boolean; reason?: string } {
  // Import dynamically to avoid circular dependency
  const info = {
    pack: { minRoms: 1, maxRoms: null, name: "Pack" },
    slot: { minRoms: 1, maxRoms: null, name: "Slot" },
    "page-aligned": { minRoms: 1, maxRoms: null, name: "Page-Aligned" },
    banked: { minRoms: 1, maxRoms: null, name: "Banked" },
    interleaved: { minRoms: 2, maxRoms: null, name: "Interleaved" },
    mirrored: { minRoms: 1, maxRoms: 1, name: "Mirrored" },
    split: { minRoms: 1, maxRoms: 1, name: "Split" },
  }[mode];

  if (roms.length < info.minRoms) {
    return {
      available: false,
      reason: `Requires ${info.minRoms}+ ROM${info.minRoms > 1 ? "s" : ""}`,
    };
  }

  if (info.maxRoms !== null && roms.length > info.maxRoms) {
    return {
      available: false,
      reason: `Requires exactly ${info.maxRoms} ROM`,
    };
  }

  return { available: true };
}

/**
 * Get all available modes for the current ROM selection
 */
export function getAvailableModes(roms: RomEntry[]): LayoutMode[] {
  const allModes: LayoutMode[] = [
    "pack",
    "slot",
    "page-aligned",
    "banked",
    "interleaved",
    "mirrored",
    "split",
  ];

  return allModes.filter((mode) => isModeAvailable(roms, mode).available);
}
