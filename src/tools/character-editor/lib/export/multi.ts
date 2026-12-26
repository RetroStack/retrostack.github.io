/**
 * Multi-ROM Export Types and Utilities
 *
 * The entry and option types of a multi-ROM export, and the slot helpers the
 * layout modes share: slot counts and assignments, sizes and their labels.
 * The images themselves are built in `multiModes.ts`.
 *
 * @module lib/character-editor/export/multi
 */

import { Character, CharacterSetConfig, PaddingDirection, BitDirection, ByteOrder } from "@/tools/character-editor/lib/types";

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
  /**
   * A raw binary's bytes, written into the layout as they are. The byte
   * layout options say how a row of pixels becomes bytes, and these are not
   * rows of pixels. Absent for a character set, whose bytes are made from
   * `characters`.
   */
  bytes?: Uint8Array;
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
 * Filler byte presets, one entry for each byte: a dropdown keys its rows by
 * value. Every layout panel offers this list.
 */
export const FILLER_BYTE_PRESETS = [
  { value: 0x00, label: "$00 (Zero / Z80 NOP)" },
  { value: 0xff, label: "$FF (Erased)" },
  { value: 0xea, label: "$EA (6502 NOP)" },
] as const;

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
