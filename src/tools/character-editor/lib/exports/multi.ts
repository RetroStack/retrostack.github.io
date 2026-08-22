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

// Re-export new type system
export * from "./multiTypes";
export * from "./multiValidation";
export { calculateBlocksByMode } from "./multiPreview";
export {
  getInterleavedPreviewInfo,
  getMirroredPreviewInfo,
  getSplitPreviewInfo,
  type InterleavedPreviewInfo,
  type MirroredPreviewInfo,
  type SplitPreviewInfo,
} from "./multiPreview";
export { generateBinaryByMode, calculateTotalSizeByMode } from "./multiModes";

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
  /** Invert address bits for negative logic (active-low, e.g., pull-down DIP switches) */
  invertAddressBits: boolean;
}

/**
 * Preview options for address display
 */
export interface MultiPreviewOptions {
  addressFormat: "dec" | "bin";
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
  /** Physical slot index (position in binary file) */
  selectionIndex: number;
  /** Original ROM index in user's list (0 for first ROM, 1 for second, etc.) */
  romIndex: number;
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
    invertAddressBits: false,
  };
}

/**
 * Default preview options
 */
export function getDefaultPreviewOptions(): MultiPreviewOptions {
  return {
    addressFormat: "dec",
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
  if (!arrangementOptions.useFixedSize) {
    // Pack mode: sum of all ROM sizes
    return roms.reduce((sum, rom) => sum + rom.size, 0);
  }
  // Slot mode: uniform slots
  const slotSize = getEffectiveSlotSize(roms, arrangementOptions);
  return slotSize * calculateSlotCount(roms.length, arrangementOptions);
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
 * Number of slots the image needs for `romCount` ROMs.
 *
 * Plain LSB addressing fills slots 0..n-1. Bit reversal or inversion spreads
 * the ROMs over every slot the select lines can address (a power of two), so
 * the image must hold all of them; the slots no ROM selects stay filler.
 */
export function calculateSlotCount(
  romCount: number,
  addressing: Pick<MultiArrangementOptions, "addressingDirection" | "invertAddressBits">
): number {
  if (romCount === 0) return 0;
  if (addressing.addressingDirection === "lsb" && !addressing.invertAddressBits) {
    return romCount;
  }
  return 1 << getRomSelectionBitCount(romCount);
}

/**
 * Labels for the blocks buildSlotBlocks produces
 */
export interface SlotBlockLabels {
  /** Label for a ROM's block (default: the ROM name) */
  rom?: (rom: RomEntry, slotIndex: number) => string;
  /** Label for the unused tail of a slot a ROM does not fill */
  filler: string;
  /** Label for a slot no ROM selects */
  empty: string;
}

/**
 * Lay ROMs out slot by slot, in the order and at the addresses the binary
 * uses, so a preview built from these blocks matches the file byte for byte.
 */
export function buildSlotBlocks(
  roms: RomEntry[],
  slotAssignments: number[],
  slotCount: number,
  slotSize: number,
  baseAddress: number,
  labels: SlotBlockLabels
): RomBlock[] {
  const romIndexBySlot = new Map<number, number>();
  slotAssignments.forEach((slotIndex, romIndex) => romIndexBySlot.set(slotIndex, romIndex));

  const blocks: RomBlock[] = [];
  for (let slotIndex = 0; slotIndex < slotCount; slotIndex++) {
    const startAddress = baseAddress + slotIndex * slotSize;
    const romIndex = romIndexBySlot.get(slotIndex);

    if (romIndex === undefined) {
      blocks.push({
        rom: null,
        isFiller: true,
        startAddress,
        endAddress: startAddress + slotSize,
        color: "#374151", // gray-700
        label: labels.empty,
        size: slotSize,
        selectionIndex: slotIndex,
        romIndex: -1,
      });
      continue;
    }

    const rom = roms[romIndex];
    blocks.push({
      rom,
      isFiller: false,
      startAddress,
      endAddress: startAddress + rom.size,
      color: rom.color,
      label: labels.rom ? labels.rom(rom, slotIndex) : rom.name,
      size: rom.size,
      selectionIndex: slotIndex,
      romIndex,
    });

    if (rom.size < slotSize) {
      blocks.push({
        rom: null,
        isFiller: true,
        startAddress: startAddress + rom.size,
        endAddress: startAddress + slotSize,
        color: "#374151", // gray-700
        label: labels.filler,
        size: slotSize - rom.size,
        selectionIndex: slotIndex,
        romIndex: -1,
      });
    }
  }

  return blocks;
}

/**
 * Calculate the slot assignments for ROMs based on addressing options.
 * Returns an array where result[romIndex] = slotIndex (position in binary file).
 *
 * The slot index determines where in the binary file each ROM is written.
 * The selection index shown in the preview represents the address bits needed
 * to select that ROM.
 */
export function calculateSlotAssignments(
  romCount: number,
  arrangementOptions: MultiArrangementOptions
): number[] {
  if (romCount === 0) return [];

  const bitCount = getRomSelectionBitCount(romCount);
  const slotCount = 1 << bitCount; // 2^bitCount slots needed
  const mask = slotCount - 1;

  const assignments: number[] = [];

  for (let romIndex = 0; romIndex < romCount; romIndex++) {
    let slotIndex = romIndex;

    // Apply MSB bit-reversal if needed
    if (arrangementOptions.addressingDirection === "msb") {
      slotIndex = reverseBits(romIndex, bitCount);
    }

    // Apply inversion for negative logic
    // When inverted, ROM 0 should be at slot (2^k - 1), ROM 1 at slot (2^k - 2), etc.
    if (arrangementOptions.invertAddressBits && bitCount > 0) {
      slotIndex = (~slotIndex) & mask;
    }

    assignments.push(slotIndex);
  }

  return assignments;
}

/**
 * Calculate ROM blocks for visual preview.
 * The blocks are ordered by their position in the binary file (slot index),
 * so the preview accurately shows the sequence ROMs are written.
 */
export function calculateRomBlocks(
  roms: RomEntry[],
  arrangementOptions: MultiArrangementOptions
): RomBlock[] {
  if (roms.length === 0) {
    return [];
  }

  const blocks: RomBlock[] = [];

  // Pack mode: simple sequential concatenation
  if (!arrangementOptions.useFixedSize) {
    let currentAddress = 0;
    for (let i = 0; i < roms.length; i++) {
      const rom = roms[i];
      blocks.push({
        rom,
        isFiller: false,
        startAddress: currentAddress,
        endAddress: currentAddress + rom.size,
        color: rom.color,
        label: rom.name,
        size: rom.size,
        selectionIndex: i,
        romIndex: i,
      });
      currentAddress += rom.size;
    }
    return blocks;
  }

  // Slot mode: uniform slots with addressing
  const slotSize = getEffectiveSlotSize(roms, arrangementOptions);
  const slotAssignments = calculateSlotAssignments(roms.length, arrangementOptions);
  const slotCount = calculateSlotCount(roms.length, arrangementOptions);

  return buildSlotBlocks(roms, slotAssignments, slotCount, slotSize, 0, {
    filler: "Filler",
    empty: "Empty slot",
  });
}

/**
 * Format an address based on the selected format
 */
export function formatAddress(address: number, format: MultiPreviewOptions["addressFormat"]): string {
  switch (format) {
    case "dec":
      return address.toString();
    case "bin":
      return "%" + address.toString(2).padStart(16, "0");
    default:
      return address.toString();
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

  // Pack mode: simple sequential concatenation
  if (!arrangementOptions.useFixedSize) {
    const totalSize = roms.reduce((sum, rom) => sum + rom.size, 0);
    const output = new Uint8Array(totalSize);
    let offset = 0;

    for (const rom of roms) {
      const exportConfig: CharacterSetConfig = {
        ...rom.config,
        padding: binaryOptions.padding,
        bitDirection: binaryOptions.bitDirection,
        byteOrder: binaryOptions.byteOrder,
      };

      const romBytes = serializeCharacterRom(rom.characters, exportConfig);
      output.set(romBytes, offset);
      offset += romBytes.length;
    }

    return output;
  }

  // Slot mode: uniform slots with filler and addressing
  const slotSize = getEffectiveSlotSize(roms, arrangementOptions);
  const totalSize = slotSize * calculateSlotCount(roms.length, arrangementOptions);

  // Create output buffer filled with filler byte
  const output = new Uint8Array(totalSize);
  output.fill(arrangementOptions.fillerByte);

  // Get slot assignments (handles LSB/MSB and inversion)
  const slotAssignments = calculateSlotAssignments(roms.length, arrangementOptions);

  // Write each ROM at its assigned slot position
  for (let romIndex = 0; romIndex < roms.length; romIndex++) {
    const rom = roms[romIndex];
    const slotIndex = slotAssignments[romIndex];

    const exportConfig: CharacterSetConfig = {
      ...rom.config,
      padding: binaryOptions.padding,
      bitDirection: binaryOptions.bitDirection,
      byteOrder: binaryOptions.byteOrder,
    };

    const romBytes = serializeCharacterRom(rom.characters, exportConfig);
    const offset = slotIndex * slotSize;
    output.set(romBytes, offset);
  }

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
  // Copy rather than reaching for .buffer. A Uint8Array can be a *view* over a
  // larger buffer - generateMirroredBinary returns subarray(0, targetSize)
  // when truncation is enabled - and .buffer discards byteOffset and
  // byteLength, so the Blob would contain the whole underlying buffer. The
  // user asked for a truncated ROM, the toast reported the truncated size, and
  // the file on disk was the full untruncated one.
  const copy = new Uint8Array(data);
  return new Blob([copy.buffer], { type: "application/octet-stream" });
}

/**
 * Calculate the smallest power of 2 greater than or equal to n
 */
export function nextPowerOf2(n: number): number {
  if (n <= 0) return 1;
  // Already a power of 2
  if ((n & (n - 1)) === 0) return n;
  return Math.pow(2, Math.ceil(Math.log2(n)));
}

/**
 * Calculate the number of address bits used for ROM selection
 */
export function getRomSelectionBitCount(romCount: number): number {
  if (romCount <= 1) return 0;
  return Math.ceil(Math.log2(romCount));
}

/**
 * Reverse the bits of a number within a given bit width
 * e.g., reverseBits(1, 2) = 2 (01 → 10)
 * e.g., reverseBits(2, 2) = 1 (10 → 01)
 */
export function reverseBits(value: number, bitCount: number): number {
  let result = 0;
  for (let i = 0; i < bitCount; i++) {
    result = (result << 1) | ((value >> i) & 1);
  }
  return result;
}

/**
 * Generate bit-reversal permutation indices for MSB addressing
 * For n ROMs, returns an array where result[i] is the position for ROM i
 */
export function getBitReversalOrder(romCount: number): number[] {
  if (romCount <= 1) return [0];

  const bitCount = getRomSelectionBitCount(romCount);
  const order: number[] = [];

  for (let i = 0; i < romCount; i++) {
    order.push(reverseBits(i, bitCount));
  }

  return order;
}

/**
 * Get the bit position where ROM selection starts (slot size determines this)
 */
export function getRomSelectionBitStart(slotSize: number): number {
  return Math.ceil(Math.log2(slotSize));
}

/**
 * Format the ROM index as selection bits
 * @param romIndex - Index of the ROM (0, 1, 2, ...)
 * @param totalRoms - Total number of ROMs
 * @param format - "dec" or "bin"
 * @param invert - Invert the bits for negative logic (active-low)
 */
export function formatRomSelectionBits(
  romIndex: number,
  totalRoms: number,
  format: "dec" | "bin",
  invert: boolean = false
): string {
  const bitCount = getRomSelectionBitCount(totalRoms);

  // Apply inversion: flip all bits within the bit count
  let value = romIndex;
  if (invert && bitCount > 0) {
    const mask = (1 << bitCount) - 1; // e.g., for 2 bits: 0b11
    value = (~romIndex) & mask; // Invert and mask to bit count
  }

  if (format === "dec") {
    return value.toString();
  }
  return value.toString(2).padStart(bitCount, "0");
}

/**
 * Generate slot size options based on the largest ROM
 * Options start at the minimum size needed to fit the largest ROM
 * and double up to a reasonable maximum (64KB)
 */
export function generateSlotSizeOptions(roms: RomEntry[]): { value: number; label: string }[] {
  if (roms.length === 0) {
    // Return default options when no ROMs
    return FIXED_SIZE_PRESETS.map((p) => ({ value: p.value, label: p.label }));
  }

  const maxRomSize = Math.max(...roms.map((r) => r.size));
  const minSlotSize = nextPowerOf2(maxRomSize);

  const options: { value: number; label: string }[] = [];
  let size = minSlotSize;
  const maxSize = 65536; // 64KB max

  while (size <= maxSize) {
    options.push({
      value: size,
      label: formatByteSize(size),
    });
    size *= 2;
  }

  return options;
}

/**
 * Check if any ROM needs filler bytes (ROM size < slot size)
 */
export function needsFillerBytes(
  roms: RomEntry[],
  arrangementOptions: MultiArrangementOptions
): boolean {
  if (!arrangementOptions.useFixedSize) return false;
  return roms.some((rom) => rom.size < arrangementOptions.fixedSlotSize);
}

/**
 * Format the ROM selection address bits description
 * Returns a string like "A11-A12" for the address bits used for ROM selection
 */
export function formatRomSelectionBitsRange(
  slotSize: number,
  romCount: number
): string {
  if (romCount <= 1) return "";
  const startBit = getRomSelectionBitStart(slotSize);
  const bitCount = getRomSelectionBitCount(romCount);
  if (bitCount === 1) {
    return `A${startBit}`;
  }
  return `A${startBit}-A${startBit + bitCount - 1}`;
}
