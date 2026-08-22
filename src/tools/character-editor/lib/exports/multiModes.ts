/**
 * Multi-ROM Export Mode Generators
 *
 * Mode-specific binary generation functions for each layout mode.
 *
 * @module lib/character-editor/exports/multiModes
 */

import type { CharacterSetConfig } from "../types";
import { serializeCharacterRom } from "../import/binary";
import type { RomEntry, MultiBinaryOptions } from "./multi";
import { calculateSlotAssignments } from "./multi";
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
  const totalSize = slotSize * roms.length;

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

  // Calculate total size with page alignment
  let totalSize = 0;
  for (const rom of roms) {
    const remainder = rom.size % pageSize;
    const alignedSize = remainder === 0 ? rom.size : rom.size + (pageSize - remainder);
    totalSize += alignedSize;
  }

  const output = new Uint8Array(totalSize);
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

/**
 * Generate a simple bank header (8 bytes)
 * Format: [bank_count (1), bank_size_lo (1), bank_size_hi (1), reserved (5)]
 */
function generateSimpleBankHeader(bankCount: number, bankSize: number): Uint8Array {
  const header = new Uint8Array(8);
  header[0] = bankCount & 0xff;
  header[1] = bankSize & 0xff;
  header[2] = (bankSize >> 8) & 0xff;
  // Bytes 3-7 are reserved (zeros)
  return header;
}

/**
 * Generate a detailed bank header with bank table
 * Format: [magic (4), version (1), bank_count (1), bank_size (2), bank_table (N*4)]
 * Bank table entry: [offset_lo (1), offset_hi (1), size_lo (1), size_hi (1)]
 */
function generateDetailedBankHeader(
  roms: RomEntry[],
  bankSize: number
): Uint8Array {
  const bankCount = roms.length;
  const headerBaseSize = 8; // magic + version + count + size
  const bankTableSize = bankCount * 4;
  const totalHeaderSize = headerBaseSize + bankTableSize;

  const header = new Uint8Array(totalHeaderSize);

  // Magic: "MROM"
  header[0] = 0x4d; // M
  header[1] = 0x52; // R
  header[2] = 0x4f; // O
  header[3] = 0x4d; // M

  // Version
  header[4] = 0x01;

  // Bank count
  header[5] = bankCount & 0xff;

  // Bank size (little-endian)
  header[6] = bankSize & 0xff;
  header[7] = (bankSize >> 8) & 0xff;

  // Bank table
  let tableOffset = 8;
  let dataOffset = totalHeaderSize;
  for (const rom of roms) {
    // Offset (little-endian, 16-bit)
    header[tableOffset] = dataOffset & 0xff;
    header[tableOffset + 1] = (dataOffset >> 8) & 0xff;
    // Size (little-endian, 16-bit)
    header[tableOffset + 2] = rom.size & 0xff;
    header[tableOffset + 3] = (rom.size >> 8) & 0xff;
    tableOffset += 4;
    dataOffset += bankSize;
  }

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
  const headerFormat = options.headerFormat;

  // Generate header if needed
  let header: Uint8Array | null = null;
  if (headerFormat === "simple") {
    header = generateSimpleBankHeader(roms.length, bankSize);
  } else if (headerFormat === "detailed") {
    header = generateDetailedBankHeader(roms, bankSize);
  }

  // Calculate total size
  const dataSize = bankSize * roms.length;
  const headerSize = header?.length ?? 0;
  const totalSize = headerSize + dataSize;

  const output = new Uint8Array(totalSize);
  output.fill(options.fillerByte);

  // Write header
  if (header) {
    output.set(header, 0);
  }

  // Calculate slot assignments if using MSB addressing
  const legacyOptions = {
    useFixedSize: true,
    fixedSlotSize: bankSize,
    fillerByte: options.fillerByte,
    addressingDirection: options.addressingDirection,
    invertAddressBits: false,
  };
  const slotAssignments = calculateSlotAssignments(roms.length, legacyOptions);

  // Write each ROM at its bank position
  for (let romIndex = 0; romIndex < roms.length; romIndex++) {
    const rom = roms[romIndex];
    const slotIndex = slotAssignments[romIndex];
    const romBytes = serializeRom(rom, binaryOptions);
    const bankOffset = headerSize + slotIndex * bankSize;
    output.set(romBytes, bankOffset);
  }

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

  // Repeat the ROM data to fill the target size
  let offset = 0;
  while (offset < targetSize) {
    const remaining = targetSize - offset;
    const copyLength = Math.min(romBytes.length, remaining);
    output.set(romBytes.subarray(0, copyLength), offset);
    offset += copyLength;
  }

  return output;
}

/**
 * Generate binary using Split mode - separate high/low bytes
 */
export function generateSplitBinary(
  roms: RomEntry[],
  binaryOptions: MultiBinaryOptions,
  options: SplitLayoutOptions
): Uint8Array {
  if (roms.length === 0) {
    return new Uint8Array(0);
  }

  // Split mode uses only the first ROM
  const rom = roms[0];
  let romBytes = serializeRom(rom, binaryOptions);
  const bytesPerWord = options.wordSize / 8;
  const oddSizeHandling = options.oddSizeHandling ?? "truncate";
  const fillerByte = options.fillerByte ?? 0x00;

  // Handle non-aligned ROM sizes
  const remainder = romBytes.length % bytesPerWord;
  if (remainder > 0) {
    if (oddSizeHandling === "pad") {
      // Pad to next word boundary
      const paddedLength = romBytes.length + (bytesPerWord - remainder);
      const paddedBytes = new Uint8Array(paddedLength);
      paddedBytes.fill(fillerByte);
      paddedBytes.set(romBytes, 0);
      romBytes = paddedBytes;
    }
    // For "truncate", we just calculate wordCount below which already handles it
  }

  // Calculate word count
  const wordCount = Math.floor(romBytes.length / bytesPerWord);
  const outputSize = wordCount * bytesPerWord;

  if (wordCount === 0) {
    return new Uint8Array(0);
  }

  // Create arrays for each byte position
  const byteArrays: number[][] = Array.from({ length: bytesPerWord }, () => []);

  // Split bytes by position within word
  for (let w = 0; w < wordCount; w++) {
    for (let b = 0; b < bytesPerWord; b++) {
      byteArrays[b].push(romBytes[w * bytesPerWord + b]);
    }
  }

  // Order sections based on byte order preference
  // For big-endian data: byte 0 is high byte, byte N-1 is low byte
  // "high-first" means high bytes first in output
  // "low-first" means low bytes first in output
  if (options.byteOrder === "low-first") {
    byteArrays.reverse();
  }

  // Concatenate all sections
  const output = new Uint8Array(outputSize);
  let offset = 0;
  for (const bytes of byteArrays) {
    for (const b of bytes) {
      output[offset++] = b;
    }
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
      return layoutOptions.slotSize * roms.length;

    case "page-aligned": {
      const pageSize = layoutOptions.pageSize;
      let total = 0;
      for (const rom of roms) {
        const remainder = rom.size % pageSize;
        total += remainder === 0 ? rom.size : rom.size + (pageSize - remainder);
      }
      return total;
    }

    case "banked": {
      const bankSize = layoutOptions.bankSize;
      let headerSize = 0;
      if (layoutOptions.headerFormat === "simple") {
        headerSize = 8;
      } else if (layoutOptions.headerFormat === "detailed") {
        headerSize = 8 + roms.length * 4;
      }
      return headerSize + bankSize * roms.length;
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
