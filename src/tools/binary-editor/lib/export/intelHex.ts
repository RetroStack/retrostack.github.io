/**
 * Binary Editor - Intel HEX Export
 *
 * Converts binary data to Intel HEX format.
 * Intel HEX is a common file format for programming EPROMs and microcontrollers.
 *
 * Format specification:
 * - Each line starts with ':'
 * - Followed by: byte count, address (2 bytes), record type, data, checksum
 * - Supported record types:
 *   - 00: Data record
 *   - 01: End of File record
 *   - 02: Extended Segment Address (for >64KB files)
 *   - 04: Extended Linear Address (for 32-bit addresses)
 *
 * @module lib/binary-editor/export/intelHex
 */

/**
 * Intel HEX record type
 */
export type IntelHexRecordType =
  | 0x00 // Data
  | 0x01 // EOF
  | 0x02 // Extended Segment Address
  | 0x04; // Extended Linear Address

/**
 * Intel HEX export options
 */
export interface IntelHexOptions {
  /** Starting address (default: 0x0000) */
  startAddress?: number;
  /** Bytes per data record (default: 16, max: 255) */
  bytesPerLine?: number;
  /** Whether to include extended address records for >64KB (default: true) */
  includeExtendedAddress?: boolean;
}

/**
 * Calculate Intel HEX checksum
 * Checksum is two's complement of sum of all bytes
 */
function calculateChecksum(bytes: number[]): number {
  const sum = bytes.reduce((acc, b) => acc + b, 0);
  return (256 - (sum & 0xff)) & 0xff;
}

/**
 * Format a number as uppercase hex with specified width
 */
function toHex(value: number, width: number): string {
  return value.toString(16).toUpperCase().padStart(width, "0");
}

/**
 * Create a single Intel HEX record
 */
function createRecord(
  address: number,
  recordType: IntelHexRecordType,
  data: number[]
): string {
  const byteCount = data.length;
  const addressHigh = (address >> 8) & 0xff;
  const addressLow = address & 0xff;

  // Build byte array for checksum
  const bytes = [byteCount, addressHigh, addressLow, recordType, ...data];
  const checksum = calculateChecksum(bytes);

  // Format the record
  const dataHex = data.map((b) => toHex(b, 2)).join("");
  return `:${toHex(byteCount, 2)}${toHex(address, 4)}${toHex(recordType, 2)}${dataHex}${toHex(checksum, 2)}`;
}

/**
 * Create an Extended Linear Address record (type 04)
 * For addressing above 64KB (bits 16-31 of the address)
 */
function createExtendedLinearAddressRecord(upperAddress: number): string {
  const data = [(upperAddress >> 8) & 0xff, upperAddress & 0xff];
  return createRecord(0x0000, 0x04, data);
}

/**
 * Create an Extended Segment Address record (type 02)
 * For 8086-style segment addressing
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function createExtendedSegmentAddressRecord(segment: number): string {
  const data = [(segment >> 8) & 0xff, segment & 0xff];
  return createRecord(0x0000, 0x02, data);
}

/**
 * Create an End of File record
 */
function createEofRecord(): string {
  return createRecord(0x0000, 0x01, []);
}

/**
 * Convert binary data to Intel HEX format
 *
 * @param data - Binary data to convert
 * @param options - Export options
 * @returns Intel HEX formatted string
 */
export function toIntelHex(data: Uint8Array, options: IntelHexOptions = {}): string {
  const {
    startAddress = 0,
    bytesPerLine = 16,
    includeExtendedAddress = true,
  } = options;

  // Validate options
  const recordSize = Math.min(255, Math.max(1, bytesPerLine));
  const lines: string[] = [];

  let currentExtendedAddress = 0;
  let offset = 0;

  while (offset < data.length) {
    const address = startAddress + offset;

    // Check if we need an extended address record
    if (includeExtendedAddress && address >= 0x10000) {
      const upperAddress = Math.floor(address / 0x10000);
      if (upperAddress !== currentExtendedAddress) {
        lines.push(createExtendedLinearAddressRecord(upperAddress));
        currentExtendedAddress = upperAddress;
      }
    }

    // Create data record. The address field is 16 bits, so a record must not
    // run past the end of its 64 KB segment - a conforming reader would wrap
    // the excess bytes onto 0x0000. Clamp the record to the segment and let
    // the next iteration emit the extended address record for the remainder.
    const recordAddress = address & 0xffff;
    const recordLength = Math.min(recordSize, data.length - offset, 0x10000 - recordAddress);
    const recordData: number[] = [];

    for (let i = 0; i < recordLength; i++) {
      recordData.push(data[offset + i]);
    }

    lines.push(createRecord(recordAddress, 0x00, recordData));
    offset += recordLength;
  }

  // Add EOF record
  lines.push(createEofRecord());

  return lines.join("\n") + "\n";
}

/**
 * Get file extension for Intel HEX
 */
export function getIntelHexExtension(): string {
  return ".hex";
}

/**
 * Get MIME type for Intel HEX
 */
export function getIntelHexMimeType(): string {
  return "application/octet-stream";
}
