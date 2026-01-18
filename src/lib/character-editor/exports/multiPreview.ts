/**
 * Multi-ROM Export Preview Calculations
 *
 * Mode-specific preview block calculation for visual layout preview.
 *
 * @module lib/character-editor/exports/multiPreview
 */

import type { RomEntry, RomBlock } from "./multi";
import { calculateSlotAssignments } from "./multi";
import type {
  LayoutOptions,
  PackLayoutOptions,
  SlotLayoutOptions,
  PageAlignedLayoutOptions,
  BankedLayoutOptions,
  InterleavedLayoutOptions,
  MirroredLayoutOptions,
  SplitLayoutOptions,
} from "./multiTypes";

/**
 * Extended block info for specific preview types
 */
export interface InterleavedPreviewInfo {
  /** Pattern showing interleave sequence (e.g., "A0 B0 A1 B1") */
  pattern: string;
  /** Unit size in bytes */
  unitSize: number;
  /** Number of complete units */
  unitCount: number;
}

/**
 * Extended block info for mirrored preview
 */
export interface MirroredPreviewInfo {
  /** Number of times the ROM is repeated */
  mirrorCount: number;
  /** Whether the final mirror is partial */
  hasPartialMirror: boolean;
  /** Size of the partial mirror (if any) */
  partialMirrorSize: number;
}

/**
 * Extended block info for split preview
 */
export interface SplitPreviewInfo {
  /** Number of sections (2 for 16-bit, 4 for 32-bit) */
  sectionCount: number;
  /** Size of each section in bytes */
  sectionSize: number;
  /** Labels for each section (e.g., ["High", "Low"] or ["Byte 3", "Byte 2", "Byte 1", "Byte 0"]) */
  sectionLabels: string[];
}

/**
 * Calculate the next power of 2 greater than or equal to n
 */
function nextPowerOf2(n: number): number {
  if (n <= 0) return 1;
  n--;
  n |= n >> 1;
  n |= n >> 2;
  n |= n >> 4;
  n |= n >> 8;
  n |= n >> 16;
  return n + 1;
}

/**
 * Calculate ROM blocks for Pack mode
 */
export function calculatePackBlocks(roms: RomEntry[], options?: PackLayoutOptions): RomBlock[] {
  if (roms.length === 0) {
    return [];
  }

  const blocks: RomBlock[] = [];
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

  // Add padding block if needed
  if (options) {
    const rawSize = currentAddress;
    let totalSize = rawSize;

    if (options.padToSize && options.padToSize > rawSize) {
      totalSize = options.padToSize;
    } else if (options.padToPowerOf2) {
      totalSize = nextPowerOf2(rawSize);
    }

    if (totalSize > rawSize) {
      blocks.push({
        rom: null,
        isFiller: true,
        startAddress: currentAddress,
        endAddress: totalSize,
        color: "#374151", // gray-700
        label: "Padding",
        size: totalSize - rawSize,
        selectionIndex: -1,
        romIndex: -1,
      });
    }
  }

  return blocks;
}

/**
 * Calculate ROM blocks for Slot mode
 */
export function calculateSlotBlocks(
  roms: RomEntry[],
  options: SlotLayoutOptions
): RomBlock[] {
  if (roms.length === 0) {
    return [];
  }

  const blocks: RomBlock[] = [];
  const slotSize = options.slotSize;

  // Convert to legacy format for calculateSlotAssignments
  const legacyOptions = {
    useFixedSize: true,
    fixedSlotSize: slotSize,
    fillerByte: options.fillerByte,
    addressingDirection: options.addressingDirection,
    invertAddressBits: options.invertAddressBits,
  };
  const slotAssignments = calculateSlotAssignments(roms.length, legacyOptions);

  // Create array of ROMs with their slot assignments, then sort by slot position
  const romsWithSlots = roms.map((rom, romIndex) => ({
    rom,
    romIndex,
    slotIndex: slotAssignments[romIndex],
  }));

  // Sort by slot index to get the order ROMs appear in the binary file
  romsWithSlots.sort((a, b) => a.slotIndex - b.slotIndex);

  let currentAddress = 0;

  for (const { rom, romIndex, slotIndex } of romsWithSlots) {
    // Add ROM block
    blocks.push({
      rom,
      isFiller: false,
      startAddress: currentAddress,
      endAddress: currentAddress + rom.size,
      color: rom.color,
      label: rom.name,
      size: rom.size,
      selectionIndex: slotIndex,
      romIndex,
    });

    // Add filler block if ROM is smaller than slot
    if (rom.size < slotSize) {
      const fillerSize = slotSize - rom.size;
      blocks.push({
        rom: null,
        isFiller: true,
        startAddress: currentAddress + rom.size,
        endAddress: currentAddress + slotSize,
        color: "#374151", // gray-700
        label: "Filler",
        size: fillerSize,
        selectionIndex: slotIndex,
        romIndex: -1,
      });
    }

    currentAddress += slotSize;
  }

  return blocks;
}

/**
 * Calculate ROM blocks for Page-Aligned mode
 */
export function calculatePageAlignedBlocks(
  roms: RomEntry[],
  options: PageAlignedLayoutOptions
): RomBlock[] {
  if (roms.length === 0) {
    return [];
  }

  const blocks: RomBlock[] = [];
  const pageSize = options.pageSize;
  let currentAddress = 0;

  for (let i = 0; i < roms.length; i++) {
    const rom = roms[i];

    // Add ROM block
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

    // Calculate padding to next page boundary
    const remainder = rom.size % pageSize;
    if (remainder > 0) {
      const paddingSize = pageSize - remainder;
      blocks.push({
        rom: null,
        isFiller: true,
        startAddress: currentAddress + rom.size,
        endAddress: currentAddress + rom.size + paddingSize,
        color: "#374151", // gray-700
        label: "Page Padding",
        size: paddingSize,
        selectionIndex: i,
        romIndex: -1,
      });
      currentAddress += rom.size + paddingSize;
    } else {
      currentAddress += rom.size;
    }
  }

  return blocks;
}

/**
 * Calculate ROM blocks for Banked mode
 */
export function calculateBankedBlocks(
  roms: RomEntry[],
  options: BankedLayoutOptions
): RomBlock[] {
  if (roms.length === 0) {
    return [];
  }

  const blocks: RomBlock[] = [];
  const bankSize = options.bankSize;
  let currentAddress = 0;

  // Add header block if needed
  if (options.headerFormat === "simple") {
    blocks.push({
      rom: null,
      isFiller: false,
      startAddress: 0,
      endAddress: 8,
      color: "#6366f1", // indigo-500
      label: "Header (Simple)",
      size: 8,
      selectionIndex: -1,
      romIndex: -1,
    });
    currentAddress = 8;
  } else if (options.headerFormat === "detailed") {
    const headerSize = 8 + roms.length * 4;
    blocks.push({
      rom: null,
      isFiller: false,
      startAddress: 0,
      endAddress: headerSize,
      color: "#6366f1", // indigo-500
      label: "Header (Detailed)",
      size: headerSize,
      selectionIndex: -1,
      romIndex: -1,
    });
    currentAddress = headerSize;
  }

  // Calculate slot assignments for MSB addressing
  const legacyOptions = {
    useFixedSize: true,
    fixedSlotSize: bankSize,
    fillerByte: options.fillerByte,
    addressingDirection: options.addressingDirection,
    invertAddressBits: false,
  };
  const slotAssignments = calculateSlotAssignments(roms.length, legacyOptions);

  // Create array of ROMs with their slot assignments, then sort by slot position
  const romsWithSlots = roms.map((rom, romIndex) => ({
    rom,
    romIndex,
    slotIndex: slotAssignments[romIndex],
  }));

  romsWithSlots.sort((a, b) => a.slotIndex - b.slotIndex);

  for (const { rom, romIndex, slotIndex } of romsWithSlots) {
    // Add ROM block (bank data)
    blocks.push({
      rom,
      isFiller: false,
      startAddress: currentAddress,
      endAddress: currentAddress + rom.size,
      color: rom.color,
      label: `Bank ${slotIndex}: ${rom.name}`,
      size: rom.size,
      selectionIndex: slotIndex,
      romIndex,
    });

    // Add filler block if ROM is smaller than bank
    if (rom.size < bankSize) {
      const fillerSize = bankSize - rom.size;
      blocks.push({
        rom: null,
        isFiller: true,
        startAddress: currentAddress + rom.size,
        endAddress: currentAddress + bankSize,
        color: "#374151", // gray-700
        label: "Bank Filler",
        size: fillerSize,
        selectionIndex: slotIndex,
        romIndex: -1,
      });
    }

    currentAddress += bankSize;
  }

  return blocks;
}

/**
 * Calculate ROM blocks for Interleaved mode
 * Note: Interleaved mode doesn't produce traditional blocks - it produces an interleaving pattern
 */
export function calculateInterleavedBlocks(
  roms: RomEntry[],
  options: InterleavedLayoutOptions
): RomBlock[] {
  if (roms.length === 0) {
    return [];
  }

  // For interleaved, we show the overall output as a single conceptual block
  // The actual interleaving pattern is shown via InterleavedPreviewInfo
  const unitSize = options.unit === "byte" ? 1 : options.unit === "word" ? 2 : 4;
  const maxUnits = Math.max(...roms.map((r) => Math.ceil(r.size / unitSize)));
  const totalSize = maxUnits * unitSize * roms.length;

  // Create blocks showing the interleaved contributions from each ROM
  const blocks: RomBlock[] = [];

  // Show as a single combined block with color indicating mixed content
  blocks.push({
    rom: null,
    isFiller: false,
    startAddress: 0,
    endAddress: totalSize,
    color: "#8b5cf6", // violet-500 (indicates mixed/interleaved)
    label: `Interleaved (${options.unit})`,
    size: totalSize,
    selectionIndex: -1,
    romIndex: -1,
  });

  return blocks;
}

/**
 * Get detailed interleave preview information
 */
export function getInterleavedPreviewInfo(
  roms: RomEntry[],
  options: InterleavedLayoutOptions
): InterleavedPreviewInfo {
  const unitSize = options.unit === "byte" ? 1 : options.unit === "word" ? 2 : 4;
  const maxUnits = Math.max(...roms.map((r) => Math.ceil(r.size / unitSize)), 0);

  // Generate pattern string showing first few interleaved units
  const letters = "ABCDEFGHIJ";
  let pattern = "";
  const showUnits = Math.min(4, maxUnits);
  for (let u = 0; u < showUnits; u++) {
    for (let r = 0; r < roms.length; r++) {
      if (pattern) pattern += " ";
      pattern += `${letters[r % letters.length]}${u}`;
    }
  }
  if (maxUnits > showUnits) {
    pattern += " ...";
  }

  return {
    pattern,
    unitSize,
    unitCount: maxUnits,
  };
}

/**
 * Calculate ROM blocks for Mirrored mode
 */
export function calculateMirroredBlocks(
  roms: RomEntry[],
  options: MirroredLayoutOptions
): RomBlock[] {
  if (roms.length === 0) {
    return [];
  }

  const rom = roms[0];
  const targetSize = options.targetSize;
  const blocks: RomBlock[] = [];

  if (rom.size >= targetSize) {
    // ROM is already >= target, show as single block
    blocks.push({
      rom,
      isFiller: false,
      startAddress: 0,
      endAddress: rom.size,
      color: rom.color,
      label: rom.name,
      size: rom.size,
      selectionIndex: 0,
      romIndex: 0,
    });
    return blocks;
  }

  // Calculate how many complete mirrors and any partial
  const fullMirrors = Math.floor(targetSize / rom.size);
  const partialSize = targetSize % rom.size;

  let currentAddress = 0;
  for (let i = 0; i < fullMirrors; i++) {
    blocks.push({
      rom,
      isFiller: false,
      startAddress: currentAddress,
      endAddress: currentAddress + rom.size,
      color: rom.color,
      label: i === 0 ? rom.name : `Mirror ${i}`,
      size: rom.size,
      selectionIndex: i,
      romIndex: 0,
    });
    currentAddress += rom.size;
  }

  // Add partial mirror if needed
  if (partialSize > 0) {
    blocks.push({
      rom,
      isFiller: false,
      startAddress: currentAddress,
      endAddress: currentAddress + partialSize,
      color: rom.color,
      label: `Mirror ${fullMirrors} (partial)`,
      size: partialSize,
      selectionIndex: fullMirrors,
      romIndex: 0,
    });
  }

  return blocks;
}

/**
 * Get detailed mirrored preview information
 */
export function getMirroredPreviewInfo(
  roms: RomEntry[],
  options: MirroredLayoutOptions
): MirroredPreviewInfo {
  if (roms.length === 0) {
    return { mirrorCount: 0, hasPartialMirror: false, partialMirrorSize: 0 };
  }

  const rom = roms[0];
  const targetSize = options.targetSize;

  if (rom.size >= targetSize) {
    return { mirrorCount: 1, hasPartialMirror: false, partialMirrorSize: 0 };
  }

  const fullMirrors = Math.floor(targetSize / rom.size);
  const partialSize = targetSize % rom.size;

  return {
    mirrorCount: fullMirrors + (partialSize > 0 ? 1 : 0),
    hasPartialMirror: partialSize > 0,
    partialMirrorSize: partialSize,
  };
}

/**
 * Calculate ROM blocks for Split mode
 */
export function calculateSplitBlocks(
  roms: RomEntry[],
  options: SplitLayoutOptions
): RomBlock[] {
  if (roms.length === 0) {
    return [];
  }

  const rom = roms[0];
  const bytesPerWord = options.wordSize / 8;
  const wordCount = Math.floor(rom.size / bytesPerWord);

  if (wordCount === 0) {
    return [];
  }

  const sectionSize = wordCount;
  const sectionCount = bytesPerWord;
  const blocks: RomBlock[] = [];

  // Generate section labels
  const labels = getSplitSectionLabels(options);

  // Colors for sections
  const sectionColors = ["#f472b6", "#38bdf8", "#4ade80", "#fb923c"]; // pink, sky, green, orange

  let currentAddress = 0;
  for (let i = 0; i < sectionCount; i++) {
    blocks.push({
      rom,
      isFiller: false,
      startAddress: currentAddress,
      endAddress: currentAddress + sectionSize,
      color: sectionColors[i % sectionColors.length],
      label: labels[i],
      size: sectionSize,
      selectionIndex: i,
      romIndex: 0,
    });
    currentAddress += sectionSize;
  }

  return blocks;
}

/**
 * Get section labels for split mode based on options
 */
function getSplitSectionLabels(options: SplitLayoutOptions): string[] {
  if (options.wordSize === 16) {
    return options.byteOrder === "high-first"
      ? ["High Byte", "Low Byte"]
      : ["Low Byte", "High Byte"];
  }

  // 32-bit split
  const labels = ["Byte 3 (MSB)", "Byte 2", "Byte 1", "Byte 0 (LSB)"];
  return options.byteOrder === "high-first" ? labels : [...labels].reverse();
}

/**
 * Get detailed split preview information
 */
export function getSplitPreviewInfo(
  roms: RomEntry[],
  options: SplitLayoutOptions
): SplitPreviewInfo {
  if (roms.length === 0) {
    return { sectionCount: 0, sectionSize: 0, sectionLabels: [] };
  }

  const rom = roms[0];
  const bytesPerWord = options.wordSize / 8;
  const wordCount = Math.floor(rom.size / bytesPerWord);

  return {
    sectionCount: bytesPerWord,
    sectionSize: wordCount,
    sectionLabels: getSplitSectionLabels(options),
  };
}

/**
 * Dispatch to the appropriate block calculator based on layout options
 */
export function calculateBlocksByMode(
  roms: RomEntry[],
  layoutOptions: LayoutOptions
): RomBlock[] {
  switch (layoutOptions.mode) {
    case "pack":
      return calculatePackBlocks(roms, layoutOptions);
    case "slot":
      return calculateSlotBlocks(roms, layoutOptions);
    case "page-aligned":
      return calculatePageAlignedBlocks(roms, layoutOptions);
    case "banked":
      return calculateBankedBlocks(roms, layoutOptions);
    case "interleaved":
      return calculateInterleavedBlocks(roms, layoutOptions);
    case "mirrored":
      return calculateMirroredBlocks(roms, layoutOptions);
    case "split":
      return calculateSplitBlocks(roms, layoutOptions);
  }
}
