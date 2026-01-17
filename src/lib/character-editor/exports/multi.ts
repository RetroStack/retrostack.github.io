/**
 * Multi-ROM Export Types and Utilities
 *
 * Types, color palette, and export utilities for exporting multiple ROMs
 * as a single combined binary file.
 *
 * @module lib/character-editor/exports/multi
 */

import { Character, CharacterSetConfig, PaddingDirection, BitDirection, ByteOrder } from "../types";
import { serializeCharacterRom } from "../import/binary";

/**
 * Color palette for ROM identification in the visual preview.
 * 10 distinct colors that work well on dark backgrounds.
 */
export const ROM_COLORS = [
  "#ff2a6d", // retro-pink
  "#00f5ff", // retro-cyan
  "#9d4edd", // retro-violet
  "#ffb800", // retro-amber
  "#4ade80", // green-400
  "#f472b6", // pink-400
  "#38bdf8", // sky-400
  "#fb923c", // orange-400
  "#a78bfa", // violet-400
  "#34d399", // emerald-400
] as const;

/**
 * Get a color for a ROM at a specific index.
 * Cycles through the palette for indices beyond 10.
 */
export function getRomColor(index: number): string {
  return ROM_COLORS[index % ROM_COLORS.length];
}

/**
 * Represents a single ROM entry in the multi-ROM export list
 */
export interface RomEntry {
  /** Unique entry ID (for drag-and-drop) */
  id: string;
  /** Character set ID from the library */
  characterSetId: string;
  /** Character set name */
  name: string;
  /** Character data */
  characters: Character[];
  /** Character set config */
  config: CharacterSetConfig;
  /** Size of the ROM in bytes */
  size: number;
  /** Auto-assigned color from palette */
  color: string;
}

/**
 * Binary format options for multi-ROM export
 */
export interface MultiBinaryOptions {
  padding: PaddingDirection;
  bitDirection: BitDirection;
  byteOrder: ByteOrder;
}

/**
 * Arrangement options for multi-ROM export
 */
export interface MultiArrangementOptions {
  /** Whether to use fixed slot sizes (adds padding/filler) */
  useFixedSize: boolean;
  /** Fixed slot size in bytes (only used when useFixedSize is true) */
  fixedSlotSize: number;
  /** Filler byte value for padding (0x00, 0xFF, or custom) */
  fillerByte: number;
  /** Addressing direction: 'lsb' = ROM0 at low address, 'msb' = ROM0 at high address */
  addressingDirection: "lsb" | "msb";
}

/**
 * Preview options for address display
 */
export interface MultiPreviewOptions {
  addressFormat: "dec" | "hex" | "bin" | "oct";
}

/**
 * Complete multi-ROM export state
 */
export interface MultiRomExportState {
  roms: RomEntry[];
  binaryOptions: MultiBinaryOptions;
  arrangementOptions: MultiArrangementOptions;
  previewOptions: MultiPreviewOptions;
  filename: string;
}

/**
 * Block info for visual preview
 */
export interface RomBlock {
  /** ROM entry (null for filler regions) */
  rom: RomEntry | null;
  /** Whether this is a filler block */
  isFiller: boolean;
  /** Start address in the combined binary */
  startAddress: number;
  /** End address in the combined binary (exclusive) */
  endAddress: number;
  /** Color for display */
  color: string;
  /** Label for the block */
  label: string;
  /** Size in bytes */
  size: number;
}

/**
 * Default binary options
 */
export function getDefaultBinaryOptions(): MultiBinaryOptions {
  return {
    padding: "right",
    bitDirection: "msb",
    byteOrder: "big",
  };
}

/**
 * Default arrangement options
 */
export function getDefaultArrangementOptions(): MultiArrangementOptions {
  return {
    useFixedSize: false,
    fixedSlotSize: 2048, // 2K default
    fillerByte: 0x00,
    addressingDirection: "lsb",
  };
}

/**
 * Default preview options
 */
export function getDefaultPreviewOptions(): MultiPreviewOptions {
  return {
    addressFormat: "hex",
  };
}

/**
 * Common fixed slot size presets in bytes
 */
export const FIXED_SIZE_PRESETS = [
  { value: 256, label: "256 B" },
  { value: 512, label: "512 B" },
  { value: 1024, label: "1 KB" },
  { value: 2048, label: "2 KB" },
  { value: 4096, label: "4 KB" },
  { value: 8192, label: "8 KB" },
  { value: 16384, label: "16 KB" },
  { value: 32768, label: "32 KB" },
] as const;

/**
 * Filler byte presets
 */
export const FILLER_BYTE_PRESETS = [
  { value: 0x00, label: "$00 (Zero)" },
  { value: 0xff, label: "$FF (Erased)" },
] as const;

/**
 * Calculate the size of a ROM in bytes based on its characters and config
 */
export function calculateRomSize(characters: Character[], config: CharacterSetConfig): number {
  const bytesPerLine = Math.ceil(config.width / 8);
  const bytesPerChar = bytesPerLine * config.height;
  return characters.length * bytesPerChar;
}

/**
 * Calculate the effective slot size for each ROM
 */
export function getEffectiveSlotSize(
  roms: RomEntry[],
  arrangementOptions: MultiArrangementOptions
): number {
  if (arrangementOptions.useFixedSize) {
    return arrangementOptions.fixedSlotSize;
  }
  // Use the size of the largest ROM
  return Math.max(...roms.map((r) => r.size), 0);
}

/**
 * Calculate the total export size
 */
export function calculateTotalSize(
  roms: RomEntry[],
  arrangementOptions: MultiArrangementOptions
): number {
  const slotSize = getEffectiveSlotSize(roms, arrangementOptions);
  return slotSize * roms.length;
}

/**
 * Validate arrangement options
 * Returns an error message if invalid, or null if valid
 */
export function validateArrangementOptions(
  roms: RomEntry[],
  arrangementOptions: MultiArrangementOptions
): string | null {
  if (!arrangementOptions.useFixedSize) {
    return null;
  }

  const fixedSize = arrangementOptions.fixedSlotSize;
  for (const rom of roms) {
    if (rom.size > fixedSize) {
      return `ROM "${rom.name}" (${formatByteSize(rom.size)}) exceeds fixed slot size (${formatByteSize(fixedSize)})`;
    }
  }

  return null;
}

/**
 * Calculate ROM blocks for visual preview
 */
export function calculateRomBlocks(
  roms: RomEntry[],
  arrangementOptions: MultiArrangementOptions
): RomBlock[] {
  if (roms.length === 0) {
    return [];
  }

  const slotSize = getEffectiveSlotSize(roms, arrangementOptions);
  const blocks: RomBlock[] = [];

  // Order ROMs based on addressing direction
  const orderedRoms =
    arrangementOptions.addressingDirection === "lsb" ? roms : [...roms].reverse();

  let currentAddress = 0;

  for (const rom of orderedRoms) {
    // Add ROM block
    blocks.push({
      rom,
      isFiller: false,
      startAddress: currentAddress,
      endAddress: currentAddress + rom.size,
      color: rom.color,
      label: rom.name,
      size: rom.size,
    });

    // Add filler block if needed (when using fixed size and ROM is smaller)
    if (arrangementOptions.useFixedSize && rom.size < slotSize) {
      const fillerSize = slotSize - rom.size;
      blocks.push({
        rom: null,
        isFiller: true,
        startAddress: currentAddress + rom.size,
        endAddress: currentAddress + slotSize,
        color: "#374151", // gray-700
        label: "Filler",
        size: fillerSize,
      });
    }

    currentAddress += slotSize;
  }

  return blocks;
}

/**
 * Format an address based on the selected format
 */
export function formatAddress(address: number, format: MultiPreviewOptions["addressFormat"]): string {
  switch (format) {
    case "dec":
      return address.toString();
    case "hex":
      return "$" + address.toString(16).toUpperCase().padStart(4, "0");
    case "bin":
      return "%" + address.toString(2).padStart(16, "0");
    case "oct":
      return "o" + address.toString(8).padStart(6, "0");
    default:
      return "$" + address.toString(16).toUpperCase().padStart(4, "0");
  }
}

/**
 * Format byte size for display
 */
export function formatByteSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  } else if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return kb % 1 === 0 ? `${kb} KB` : `${kb.toFixed(1)} KB`;
  } else {
    const mb = bytes / (1024 * 1024);
    return mb % 1 === 0 ? `${mb} MB` : `${mb.toFixed(1)} MB`;
  }
}

/**
 * Generate the combined multi-ROM binary
 */
export function generateMultiRomBinary(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  arrangementOptions: MultiArrangementOptions
): Uint8Array {
  if (roms.length === 0) {
    return new Uint8Array(0);
  }

  const slotSize = getEffectiveSlotSize(roms, arrangementOptions);
  const totalSize = slotSize * roms.length;

  // Create output buffer filled with filler byte
  const output = new Uint8Array(totalSize);
  output.fill(arrangementOptions.fillerByte);

  // Order ROMs based on addressing direction
  const orderedRoms =
    arrangementOptions.addressingDirection === "lsb" ? roms : [...roms].reverse();

  // Write each ROM at its slot position
  orderedRoms.forEach((rom, index) => {
    const exportConfig: CharacterSetConfig = {
      ...rom.config,
      padding: binaryOptions.padding,
      bitDirection: binaryOptions.bitDirection,
      byteOrder: binaryOptions.byteOrder,
    };

    const romBytes = serializeCharacterRom(rom.characters, exportConfig);
    const offset = index * slotSize;
    output.set(romBytes, offset);
  });

  return output;
}

/**
 * Generate a suggested filename for multi-ROM export
 */
export function generateMultiRomFilename(roms: RomEntry[]): string {
  if (roms.length === 0) {
    return "multi-rom.bin";
  }

  if (roms.length === 1) {
    const name = roms[0].name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return `${name || "rom"}.bin`;
  }

  // Use first ROM name + count
  const firstName = roms[0].name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${firstName || "rom"}-multi-${roms.length}.bin`;
}

/**
 * Create a download blob from binary data
 */
export function createMultiRomBlob(data: Uint8Array): Blob {
  return new Blob([data.buffer as ArrayBuffer], { type: "application/octet-stream" });
}
