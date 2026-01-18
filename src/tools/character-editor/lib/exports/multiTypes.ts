/**
 * Multi-ROM Export Type System
 *
 * Discriminated union types for layout modes and their options.
 * Each mode has specific configuration options tailored to its use case.
 *
 * @module lib/character-editor/exports/multiTypes
 */

/**
 * All available layout modes for multi-ROM export
 */
export type LayoutMode =
  | "pack"
  | "slot"
  | "page-aligned"
  | "banked"
  | "interleaved"
  | "mirrored"
  | "split";

/**
 * Layout mode category for grouping in UI
 */
export type LayoutModeCategory = "arrangement" | "transform";

/**
 * Metadata about a layout mode for UI display
 */
export interface LayoutModeInfo {
  mode: LayoutMode;
  name: string;
  description: string;
  category: LayoutModeCategory;
  minRoms: number;
  maxRoms: number | null; // null = unlimited
}

/**
 * Layout mode metadata for all modes
 */
export const LAYOUT_MODE_INFO: Record<LayoutMode, LayoutModeInfo> = {
  pack: {
    mode: "pack",
    name: "Pack",
    description: "Sequential concatenation, no padding",
    category: "arrangement",
    minRoms: 1,
    maxRoms: null,
  },
  slot: {
    mode: "slot",
    name: "Slot",
    description: "Fixed-size slots with address decoding",
    category: "arrangement",
    minRoms: 1,
    maxRoms: null,
  },
  "page-aligned": {
    mode: "page-aligned",
    name: "Page-Aligned",
    description: "Align ROMs to page boundaries",
    category: "arrangement",
    minRoms: 1,
    maxRoms: null,
  },
  banked: {
    mode: "banked",
    name: "Banked",
    description: "Bank-switched with optional header",
    category: "arrangement",
    minRoms: 1,
    maxRoms: null,
  },
  interleaved: {
    mode: "interleaved",
    name: "Interleaved",
    description: "Alternate bytes/words between ROMs",
    category: "transform",
    minRoms: 2,
    maxRoms: null,
  },
  mirrored: {
    mode: "mirrored",
    name: "Mirrored",
    description: "Repeat ROM to fill target size",
    category: "transform",
    minRoms: 1,
    maxRoms: 1,
  },
  split: {
    mode: "split",
    name: "Split",
    description: "Separate high/low bytes",
    category: "transform",
    minRoms: 1,
    maxRoms: 1,
  },
};

/**
 * Base layout options common to modes that need filler
 */
export interface FillerOptions {
  fillerByte: number;
}

/**
 * Pack mode options - simple sequential concatenation
 */
export interface PackLayoutOptions {
  mode: "pack";
  /** Optional: Pad output to specific size in bytes */
  padToSize?: number;
  /** Optional: Pad output to next power of 2 */
  padToPowerOf2?: boolean;
  /** Filler byte when padding (default 0x00) */
  fillerByte?: number;
}

/**
 * Slot mode options - fixed-size slots with addressing
 */
export interface SlotLayoutOptions extends FillerOptions {
  mode: "slot";
  slotSize: number;
  addressingDirection: "lsb" | "msb";
  invertAddressBits: boolean;
  /** Base address for display/filename (visual only) */
  baseAddress?: number;
}

/**
 * Page-aligned mode options
 */
export interface PageAlignedLayoutOptions extends FillerOptions {
  mode: "page-aligned";
  pageSize: number;
  /** Base address for display (visual only) */
  baseAddress?: number;
  /** Minimum total output size (pads at end if needed) */
  minimumTotalSize?: number;
}

/**
 * Bank header format types
 */
export type BankHeaderFormat = "none" | "simple" | "detailed";

/**
 * Banked mode options - bank-switched ROMs
 */
export interface BankedLayoutOptions extends FillerOptions {
  mode: "banked";
  bankSize: number;
  headerFormat: BankHeaderFormat;
  addressingDirection: "lsb" | "msb";
  /** Base address for display (visual only) */
  baseAddress?: number;
}

/**
 * Interleave unit for interleaved mode
 */
export type InterleaveUnit = "byte" | "word" | "dword";

/**
 * Interleaved mode options
 */
export interface InterleavedLayoutOptions extends FillerOptions {
  mode: "interleaved";
  unit: InterleaveUnit;
  padShorter: boolean;
  /** Swap byte order within word/dword units (only applicable for word/dword) */
  swapByteOrder?: boolean;
}

/**
 * Mirrored mode options
 */
export interface MirroredLayoutOptions {
  mode: "mirrored";
  targetSize: number;
  /** Base address for display (visual only) */
  baseAddress?: number;
  /** Filler byte for partial mirrors (default 0x00) */
  fillerByte?: number;
  /** If ROM > target, truncate instead of error */
  truncateToTarget?: boolean;
}

/**
 * Split word size options
 */
export type SplitWordSize = 16 | 32;

/**
 * Split byte order options
 */
export type SplitByteOrder = "high-first" | "low-first";

/**
 * Odd size handling strategy for split mode
 */
export type OddSizeHandling = "pad" | "truncate";

/**
 * Split mode options
 */
export interface SplitLayoutOptions {
  mode: "split";
  wordSize: SplitWordSize;
  byteOrder: SplitByteOrder;
  /** Download as ZIP with separate files for each section */
  outputSeparateFiles?: boolean;
  /** Handle non-aligned ROM sizes: pad or truncate */
  oddSizeHandling?: OddSizeHandling;
  /** Filler byte when padding (default 0x00) */
  fillerByte?: number;
}

/**
 * Discriminated union of all layout options
 */
export type LayoutOptions =
  | PackLayoutOptions
  | SlotLayoutOptions
  | PageAlignedLayoutOptions
  | BankedLayoutOptions
  | InterleavedLayoutOptions
  | MirroredLayoutOptions
  | SplitLayoutOptions;

/**
 * Address format for display
 */
export type AddressFormat = "hex" | "decimal";

/**
 * Address display options (visual only - affects preview, not binary output)
 */
export interface AddressDisplayOptions {
  /** Show addresses in preview */
  showAddresses: boolean;
  /** Address format: hex ($0000) or decimal */
  format: AddressFormat;
  /** Starting address offset */
  baseAddress: number;
  /** Show page numbers in preview */
  showPageNumbers: boolean;
  /** Page size for page number calculations (default 256) */
  pageSize: number;
}

/**
 * Get default address display options
 */
export function getDefaultAddressDisplayOptions(): AddressDisplayOptions {
  return {
    showAddresses: false,
    format: "hex",
    baseAddress: 0,
    showPageNumbers: false,
    pageSize: 256,
  };
}

/**
 * Type guard for Pack mode
 */
export function isPackMode(options: LayoutOptions): options is PackLayoutOptions {
  return options.mode === "pack";
}

/**
 * Type guard for Slot mode
 */
export function isSlotMode(options: LayoutOptions): options is SlotLayoutOptions {
  return options.mode === "slot";
}

/**
 * Type guard for Page-Aligned mode
 */
export function isPageAlignedMode(options: LayoutOptions): options is PageAlignedLayoutOptions {
  return options.mode === "page-aligned";
}

/**
 * Type guard for Banked mode
 */
export function isBankedMode(options: LayoutOptions): options is BankedLayoutOptions {
  return options.mode === "banked";
}

/**
 * Type guard for Interleaved mode
 */
export function isInterleavedMode(options: LayoutOptions): options is InterleavedLayoutOptions {
  return options.mode === "interleaved";
}

/**
 * Type guard for Mirrored mode
 */
export function isMirroredMode(options: LayoutOptions): options is MirroredLayoutOptions {
  return options.mode === "mirrored";
}

/**
 * Type guard for Split mode
 */
export function isSplitMode(options: LayoutOptions): options is SplitLayoutOptions {
  return options.mode === "split";
}

/**
 * Get default options for Pack mode
 */
export function getDefaultPackOptions(): PackLayoutOptions {
  return {
    mode: "pack",
    padToPowerOf2: false,
    fillerByte: 0x00,
  };
}

/**
 * Get default options for Slot mode
 */
export function getDefaultSlotOptions(): SlotLayoutOptions {
  return {
    mode: "slot",
    slotSize: 2048,
    addressingDirection: "lsb",
    invertAddressBits: false,
    fillerByte: 0x00,
  };
}

/**
 * Get default options for Page-Aligned mode
 */
export function getDefaultPageAlignedOptions(): PageAlignedLayoutOptions {
  return {
    mode: "page-aligned",
    pageSize: 256,
    fillerByte: 0x00,
  };
}

/**
 * Get default options for Banked mode
 */
export function getDefaultBankedOptions(): BankedLayoutOptions {
  return {
    mode: "banked",
    bankSize: 16384,
    headerFormat: "none",
    addressingDirection: "lsb",
    fillerByte: 0x00,
  };
}

/**
 * Get default options for Interleaved mode
 */
export function getDefaultInterleavedOptions(): InterleavedLayoutOptions {
  return {
    mode: "interleaved",
    unit: "byte",
    padShorter: true,
    fillerByte: 0x00,
    swapByteOrder: false,
  };
}

/**
 * Get default options for Mirrored mode
 */
export function getDefaultMirroredOptions(romSize: number = 2048): MirroredLayoutOptions {
  // Default to next power of 2 that's at least double the ROM size
  const minTarget = romSize * 2;
  let targetSize = 1;
  while (targetSize < minTarget) {
    targetSize *= 2;
  }
  return {
    mode: "mirrored",
    targetSize,
    fillerByte: 0x00,
    truncateToTarget: false,
  };
}

/**
 * Get default options for Split mode
 */
export function getDefaultSplitOptions(): SplitLayoutOptions {
  return {
    mode: "split",
    wordSize: 16,
    byteOrder: "high-first",
    outputSeparateFiles: false,
    oddSizeHandling: "truncate",
    fillerByte: 0x00,
  };
}

/**
 * Get default layout options by mode
 */
export function getDefaultLayoutOptions(mode: LayoutMode, romSize?: number): LayoutOptions {
  switch (mode) {
    case "pack":
      return getDefaultPackOptions();
    case "slot":
      return getDefaultSlotOptions();
    case "page-aligned":
      return getDefaultPageAlignedOptions();
    case "banked":
      return getDefaultBankedOptions();
    case "interleaved":
      return getDefaultInterleavedOptions();
    case "mirrored":
      return getDefaultMirroredOptions(romSize);
    case "split":
      return getDefaultSplitOptions();
  }
}

/**
 * Common page/slot size presets
 */
export const PAGE_SIZE_PRESETS = [
  { value: 256, label: "256 B" },
  { value: 512, label: "512 B" },
  { value: 1024, label: "1 KB" },
  { value: 2048, label: "2 KB" },
  { value: 4096, label: "4 KB" },
  { value: 8192, label: "8 KB" },
  { value: 16384, label: "16 KB" },
  { value: 32768, label: "32 KB" },
  { value: 65536, label: "64 KB" },
] as const;

/**
 * Bank size presets (typically larger)
 */
export const BANK_SIZE_PRESETS = [
  { value: 8192, label: "8 KB" },
  { value: 16384, label: "16 KB" },
  { value: 32768, label: "32 KB" },
  { value: 65536, label: "64 KB" },
] as const;

/**
 * Interleave unit presets
 */
export const INTERLEAVE_UNIT_PRESETS = [
  { value: "byte" as const, label: "Byte (8-bit)" },
  { value: "word" as const, label: "Word (16-bit)" },
  { value: "dword" as const, label: "DWord (32-bit)" },
];

/**
 * Split word size presets
 */
export const SPLIT_WORD_SIZE_PRESETS = [
  { value: 16 as const, label: "16-bit (2 sections)" },
  { value: 32 as const, label: "32-bit (4 sections)" },
];

/**
 * Split byte order presets
 */
export const SPLIT_BYTE_ORDER_PRESETS = [
  { value: "high-first" as const, label: "High byte first" },
  { value: "low-first" as const, label: "Low byte first" },
];

/**
 * Bank header format presets
 */
export const BANK_HEADER_FORMAT_PRESETS = [
  { value: "none" as const, label: "No header" },
  { value: "simple" as const, label: "Simple (8 bytes)" },
  { value: "detailed" as const, label: "Detailed (with bank table)" },
];
