/**
 * Multi-ROM Export Mode Generators
 *
 * Mode-specific binary generation functions for each layout mode.
 *
 * @module lib/character-editor/export/multiModes
 */

import type { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { serializeCharacterRom } from "@/core/lib/rom/codec";
import type { RomEntry, MultiBinaryOptions } from "./multi";
import { calculateSlotAssignments, calculateSlotCount } from "./multi";
import type {
  LayoutOptions,
  SlotLayoutOptions,
  PageAlignedLayoutOptions,
  BankedLayoutOptions,
  InterleavedLayoutOptions,
  MirroredLayoutOptions,
  SplitLayoutOptions,
} from "./multiTypes";

/**
 * Serialize a ROM entry to bytes using the given binary options
 */
function serializeRom(rom: RomEntry, binaryOptions: MultiBinaryOptions): Uint8Array {
  if (rom.bytes) return rom.bytes;
  const exportConfig: CharacterSetConfig = {
    ...rom.config,
    padding: binaryOptions.padding,
    bitDirection: binaryOptions.bitDirection,
    byteOrder: binaryOptions.byteOrder,
  };
  return serializeCharacterRom(rom.characters, exportConfig);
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
 * Generate binary using Pack mode - simple sequential concatenation with optional padding
 */
export function generatePackBinary(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  options?: { padToSize?: number; padToPowerOf2?: boolean; fillerByte?: number }
): Uint8Array {
  if (roms.length === 0) {
    return new Uint8Array(0);
  }

  const rawSize = roms.reduce((sum, rom) => sum + rom.size, 0);
  const fillerByte = options?.fillerByte ?? 0x00;

  // Determine final size
  let totalSize = rawSize;
  if (options?.padToSize && options.padToSize > rawSize) {
    totalSize = options.padToSize;
  } else if (options?.padToPowerOf2) {
    totalSize = nextPowerOf2(rawSize);
  }

  const output = new Uint8Array(totalSize);

  // Fill with filler byte if padding
  if (totalSize > rawSize) {
    output.fill(fillerByte);
  }

  // Write ROM data
  let offset = 0;
  for (const rom of roms) {
    const romBytes = serializeRom(rom, binaryOptions);
    output.set(romBytes, offset);
    offset += romBytes.length;
  }

  return output;
}

/**
 * Generate binary using Slot mode - fixed-size slots with addressing
 */
export function generateSlotBinary(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  options: SlotLayoutOptions
): Uint8Array {
  if (roms.length === 0) {
    return new Uint8Array(0);
  }

  const slotSize = options.slotSize;
  const totalSize = slotSize * calculateSlotCount(roms.length, options);

  // Create output buffer filled with filler byte
  const output = new Uint8Array(totalSize);
  output.fill(options.fillerByte);

  // Get slot assignments (handles LSB/MSB and inversion)
  // Convert to legacy format for calculateSlotAssignments
  const legacyOptions = {
    useFixedSize: true,
    fixedSlotSize: slotSize,
    fillerByte: options.fillerByte,
    addressingDirection: options.addressingDirection,
    invertAddressBits: options.invertAddressBits,
  };
  const slotAssignments = calculateSlotAssignments(roms.length, legacyOptions);

  // Write each ROM at its assigned slot position
  for (let romIndex = 0; romIndex < roms.length; romIndex++) {
    const rom = roms[romIndex];
    const slotIndex = slotAssignments[romIndex];
    const romBytes = serializeRom(rom, binaryOptions);
    const slotOffset = slotIndex * slotSize;
    output.set(romBytes, slotOffset);
  }

  return output;
}

/** The size of the ROMs laid out each from a page boundary: every ROM rounded up to whole pages. */
export function pageAlignedSize(roms: readonly RomEntry[], pageSize: number): number {
  let total = 0;
  for (const rom of roms) {
    const remainder = rom.size % pageSize;
    total += remainder === 0 ? rom.size : rom.size + (pageSize - remainder);
  }
  return total;
}

/**
 * Generate binary using Page-Aligned mode - align ROMs to page boundaries
 */
export function generatePageAlignedBinary(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  options: PageAlignedLayoutOptions
): Uint8Array {
  if (roms.length === 0) {
    return new Uint8Array(0);
  }

  const pageSize = options.pageSize;

  // Every ROM on its pages, and then the filler up to the smallest size the
  // image may be. The minimum was carried by links and set by agents, and the
  // image came out at the size its pages gave it all the same.
  const output = new Uint8Array(Math.max(pageAlignedSize(roms, pageSize), options.minimumTotalSize ?? 0));
  output.fill(options.fillerByte);

  let offset = 0;
  for (const rom of roms) {
    const romBytes = serializeRom(rom, binaryOptions);
    output.set(romBytes, offset);

    // Move to next page boundary
    const remainder = rom.size % pageSize;
    const alignedSize = remainder === 0 ? rom.size : rom.size + (pageSize - remainder);
    offset += alignedSize;
  }

  return output;
}

/** Size of the simple bank header */
const SIMPLE_BANK_HEADER_SIZE = 8;

/** Version written by generateDetailedBankHeader */
export const DETAILED_BANK_HEADER_VERSION = 0x02;

const DETAILED_BANK_HEADER_BASE_SIZE = 12;
const DETAILED_BANK_TABLE_ENTRY_SIZE = 8;

/**
 * Size of the detailed bank header for `bankCount` banks
 */
export function detailedHeaderSize(bankCount: number): number {
  return DETAILED_BANK_HEADER_BASE_SIZE + bankCount * DETAILED_BANK_TABLE_ENTRY_SIZE;
}

/**
 * Size of the bank header for a format and bank count (0 for "none")
 */
export function bankHeaderSize(headerFormat: BankedLayoutOptions["headerFormat"], bankCount: number): number {
  switch (headerFormat) {
    case "simple":
      return SIMPLE_BANK_HEADER_SIZE;
    case "detailed":
      return detailedHeaderSize(bankCount);
    default:
      return 0;
  }
}

/**
 * Generate a simple bank header (8 bytes)
 * Format: [bank_count (1), bank_size (4, little-endian), reserved (3)]
 *
 * Byte 1-2 carry the low 16 bits of the bank size as they always did; bytes
 * 3-4 were reserved zeros and now hold the high 16 bits, so banks of 64 KB and
 * above no longer wrap to zero.
 */
function generateSimpleBankHeader(bankCount: number, bankSize: number): Uint8Array {
  const header = new Uint8Array(SIMPLE_BANK_HEADER_SIZE);
  header[0] = bankCount & 0xff;
  new DataView(header.buffer).setUint32(1, bankSize, true);
  // Bytes 5-7 are reserved (zeros)
  return header;
}

/**
 * Generate a detailed bank header with bank table
 * Format: [magic "MROM" (4), version (1), bank_count (1), reserved (2), bank_size (4), bank_table (N*8)]
 * Bank table entry i describes bank i of the file: [offset (4), size (4)], both little-endian.
 * A bank no ROM selects has size 0. Version 0x02; version 0x01 used 16-bit
 * fields and listed the ROMs in list order rather than bank order.
 */
function generateDetailedBankHeader(banks: (RomEntry | null)[], bankSize: number): Uint8Array {
  const totalHeaderSize = detailedHeaderSize(banks.length);
  const header = new Uint8Array(totalHeaderSize);
  const view = new DataView(header.buffer);

  // Magic: "MROM"
  header[0] = 0x4d; // M
  header[1] = 0x52; // R
  header[2] = 0x4f; // O
  header[3] = 0x4d; // M

  header[4] = DETAILED_BANK_HEADER_VERSION;
  header[5] = banks.length & 0xff;
  // Bytes 6-7 are reserved (zeros)
  view.setUint32(8, bankSize, true);

  // Bank table, one entry per bank in file order
  banks.forEach((rom, bankIndex) => {
    const entry = DETAILED_BANK_HEADER_BASE_SIZE + bankIndex * DETAILED_BANK_TABLE_ENTRY_SIZE;
    view.setUint32(entry, totalHeaderSize + bankIndex * bankSize, true);
    view.setUint32(entry + 4, rom?.size ?? 0, true);
  });

  return header;
}

/**
 * Generate binary using Banked mode - bank-switched with optional header
 */
export function generateBankedBinary(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  options: BankedLayoutOptions
): Uint8Array {
  if (roms.length === 0) {
    return new Uint8Array(0);
  }

  const bankSize = options.bankSize;

  // Calculate slot assignments if using MSB addressing
  const legacyOptions = {
    useFixedSize: true,
    fixedSlotSize: bankSize,
    fillerByte: options.fillerByte,
    addressingDirection: options.addressingDirection,
    invertAddressBits: false,
  };
  const slotAssignments = calculateSlotAssignments(roms.length, legacyOptions);
  const bankCount = calculateSlotCount(roms.length, legacyOptions);

  // The ROM in each bank of the file, in file order
  const banks: (RomEntry | null)[] = new Array(bankCount).fill(null);
  slotAssignments.forEach((slotIndex, romIndex) => {
    banks[slotIndex] = roms[romIndex];
  });

  // Generate header if needed
  let header: Uint8Array | null = null;
  if (options.headerFormat === "simple") {
    header = generateSimpleBankHeader(bankCount, bankSize);
  } else if (options.headerFormat === "detailed") {
    header = generateDetailedBankHeader(banks, bankSize);
  }

  const headerSize = header?.length ?? 0;
  const output = new Uint8Array(headerSize + bankSize * bankCount);
  output.fill(options.fillerByte);

  if (header) {
    output.set(header, 0);
  }

  // Write each ROM at its bank position
  banks.forEach((rom, bankIndex) => {
    if (rom) {
      output.set(serializeRom(rom, binaryOptions), headerSize + bankIndex * bankSize);
    }
  });

  return output;
}

/**
 * Generate binary using Interleaved mode - alternate bytes/words between ROMs
 */
export function generateInterleavedBinary(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  options: InterleavedLayoutOptions
): Uint8Array {
  if (roms.length === 0) {
    return new Uint8Array(0);
  }

  const unitSize = options.unit === "byte" ? 1 : options.unit === "word" ? 2 : 4;
  const swapByteOrder = options.swapByteOrder ?? false;

  // Serialize all ROMs
  const romData = roms.map((rom) => serializeRom(rom, binaryOptions));

  // Find max length in units
  const maxUnits = Math.max(...romData.map((data) => Math.ceil(data.length / unitSize)));

  // Calculate output size
  const outputSize = maxUnits * unitSize * roms.length;
  const output = new Uint8Array(outputSize);

  // Fill with filler byte if padding shorter ROMs
  if (options.padShorter) {
    output.fill(options.fillerByte);
  }

  // Interleave the data
  let outIdx = 0;
  for (let u = 0; u < maxUnits; u++) {
    for (let romIdx = 0; romIdx < roms.length; romIdx++) {
      const data = romData[romIdx];
      const srcOffset = u * unitSize;

      // Get bytes for this unit
      const unitBytes: number[] = [];
      for (let b = 0; b < unitSize; b++) {
        if (srcOffset + b < data.length) {
          unitBytes.push(data[srcOffset + b]);
        } else if (options.padShorter) {
          unitBytes.push(options.fillerByte);
        } else {
          unitBytes.push(0);
        }
      }

      // Swap byte order if enabled (for word/dword units only)
      if (swapByteOrder && unitSize > 1) {
        unitBytes.reverse();
      }

      // Write unit bytes to output
      for (let b = 0; b < unitSize; b++) {
        output[outIdx++] = unitBytes[b];
      }
    }
  }

  return output;
}

/**
 * Generate binary using Mirrored mode - repeat ROM to fill target size
 */
export function generateMirroredBinary(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  options: MirroredLayoutOptions
): Uint8Array {
  if (roms.length === 0) {
    return new Uint8Array(0);
  }

  // Mirrored mode uses only the first ROM
  const rom = roms[0];
  const romBytes = serializeRom(rom, binaryOptions);
  const targetSize = options.targetSize;
  const fillerByte = options.fillerByte ?? 0x00;

  if (romBytes.length >= targetSize) {
    // ROM is already >= target size
    if (options.truncateToTarget) {
      // Truncate to target size
      return romBytes.subarray(0, targetSize);
    }
    // Return as-is (full ROM size)
    return romBytes;
  }

  const output = new Uint8Array(targetSize);
  // Pre-fill with filler byte (for partial mirrors)
  output.fill(fillerByte);
  // A ROM of no bytes has nothing to repeat, and the loop below would never end.
  if (romBytes.length === 0) return output;

  // Repeat the ROM as many whole times as the target holds. What is left
  // after the last whole mirror keeps the filler, as the Filler Byte control
  // says: it held the start of the ROM again, and the control changed no byte.
  for (let offset = 0; offset + romBytes.length <= targetSize; offset += romBytes.length) {
    output.set(romBytes, offset);
  }

  return output;
}

/**
 * A split ROM's sections, in the order the options put them: the bytes at one
 * place in every word. Two for 16-bit words, four for 32-bit.
 */
export function splitSections(roms: RomEntry[], binaryOptions: MultiBinaryOptions, options: SplitLayoutOptions): Uint8Array[] {
  if (roms.length === 0) {
    return [];
  }

  // Split mode uses only the first ROM
  let romBytes = serializeRom(roms[0], binaryOptions);
  const bytesPerWord = options.wordSize / 8;

  // A ROM that does not end on a word is padded up to one, or loses what is over.
  const remainder = romBytes.length % bytesPerWord;
  if (remainder > 0 && (options.oddSizeHandling ?? "truncate") === "pad") {
    const padded = new Uint8Array(romBytes.length + (bytesPerWord - remainder)).fill(options.fillerByte ?? 0x00);
    padded.set(romBytes, 0);
    romBytes = padded;
  }

  const wordCount = Math.floor(romBytes.length / bytesPerWord);
  if (wordCount === 0) {
    return [];
  }

  // For big-endian data, byte 0 of a word is its high byte and the last its low byte.
  const sections = Array.from({ length: bytesPerWord }, (_, place) => {
    const section = new Uint8Array(wordCount);
    for (let word = 0; word < wordCount; word++) section[word] = romBytes[word * bytesPerWord + place];
    return section;
  });
  return options.byteOrder === "low-first" ? sections.reverse() : sections;
}

/** What each of a split ROM's sections is called in a file name, in the order `splitSections` gives them. */
export function splitSectionNames(options: Pick<SplitLayoutOptions, "wordSize" | "byteOrder">): string[] {
  const names = options.wordSize === 16 ? ["high", "low"] : ["byte3", "byte2", "byte1", "byte0"];
  return options.byteOrder === "low-first" ? names.reverse() : names;
}

/**
 * Generate binary using Split mode - separate high/low bytes, a section after another
 */
export function generateSplitBinary(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  options: SplitLayoutOptions
): Uint8Array {
  const sections = splitSections(roms, binaryOptions, options);
  const output = new Uint8Array(sections.reduce((total, section) => total + section.length, 0));
  let offset = 0;
  for (const section of sections) {
    output.set(section, offset);
    offset += section.length;
  }
  return output;
}

/**
 * Dispatch to the appropriate mode generator based on layout options
 */
export function generateBinaryByMode(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  layoutOptions: LayoutOptions
): Uint8Array {
  switch (layoutOptions.mode) {
    case "pack":
      return generatePackBinary(roms, binaryOptions, {
        padToSize: layoutOptions.padToSize,
        padToPowerOf2: layoutOptions.padToPowerOf2,
        fillerByte: layoutOptions.fillerByte,
      });
    case "slot":
      return generateSlotBinary(roms, binaryOptions, layoutOptions);
    case "page-aligned":
      return generatePageAlignedBinary(roms, binaryOptions, layoutOptions);
    case "banked":
      return generateBankedBinary(roms, binaryOptions, layoutOptions);
    case "interleaved":
      return generateInterleavedBinary(roms, binaryOptions, layoutOptions);
    case "mirrored":
      return generateMirroredBinary(roms, binaryOptions, layoutOptions);
    case "split":
      return generateSplitBinary(roms, binaryOptions, layoutOptions);
  }
}

/**
 * Calculate total output size for a given mode
 */
export function calculateTotalSizeByMode(
  roms: RomEntry[],
  layoutOptions: LayoutOptions
): number {
  if (roms.length === 0) {
    return 0;
  }

  switch (layoutOptions.mode) {
    case "pack": {
      const rawSize = roms.reduce((sum, rom) => sum + rom.size, 0);
      if (layoutOptions.padToSize && layoutOptions.padToSize > rawSize) {
        return layoutOptions.padToSize;
      }
      if (layoutOptions.padToPowerOf2) {
        return nextPowerOf2(rawSize);
      }
      return rawSize;
    }

    case "slot":
      return layoutOptions.slotSize * calculateSlotCount(roms.length, layoutOptions);

    case "page-aligned":
      return Math.max(pageAlignedSize(roms, layoutOptions.pageSize), layoutOptions.minimumTotalSize ?? 0);

    case "banked": {
      const bankCount = calculateSlotCount(roms.length, {
        addressingDirection: layoutOptions.addressingDirection,
        invertAddressBits: false,
      });
      return bankHeaderSize(layoutOptions.headerFormat, bankCount) + layoutOptions.bankSize * bankCount;
    }

    case "interleaved": {
      const unitSize = layoutOptions.unit === "byte" ? 1 : layoutOptions.unit === "word" ? 2 : 4;
      const maxUnits = Math.max(...roms.map((r) => Math.ceil(r.size / unitSize)));
      return maxUnits * unitSize * roms.length;
    }

    case "mirrored": {
      // generateMirroredBinary only produces targetSize when the ROM is smaller
      // than it, or when truncation is switched on. A larger ROM with
      // truncation off is emitted at its own size, so reporting targetSize
      // unconditionally showed a figure the export would never produce.
      const romSize = roms[0].size;
      if (romSize <= layoutOptions.targetSize || layoutOptions.truncateToTarget) {
        return layoutOptions.targetSize;
      }
      return romSize;
    }

    case "split": {
      const bytesPerWord = layoutOptions.wordSize / 8;
      // generateSplitBinary pads the ROM up to a whole number of words BEFORE
      // computing the word count when oddSizeHandling is "pad". Flooring the
      // unpadded size here reported a total short by up to one word.
      const effectiveSize =
        layoutOptions.oddSizeHandling === "pad"
          ? Math.ceil(roms[0].size / bytesPerWord) * bytesPerWord
          : roms[0].size;
      const wordCount = Math.floor(effectiveSize / bytesPerWord);
      return wordCount * bytesPerWord;
    }
  }
}
