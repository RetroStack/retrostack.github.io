/**
 * Binary Editor - Intel HEX Import
 *
 * Parses Intel HEX format files into binary data.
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
 * @module core/lib/rom/intelHexParser
 */

import { MAX_IMAGE_BYTES, dataTooLargeMessage } from "@/core/lib/rom/imageSize";

/** A byte as two hex digits, for a message. */
const byteToHex = (byte: number) => (byte & 0xff).toString(16).toUpperCase().padStart(2, "0");

/**
 * Intel HEX parse result
 */
export interface IntelHexParseResult {
  /** Parsed binary data */
  data: Uint8Array;
  /** Starting address */
  startAddress: number;
  /** Ending address */
  endAddress: number;
  /** Number of records processed */
  recordCount: number;
  /** Any warnings during parsing */
  warnings: string[];
}

/**
 * Intel HEX parse error
 */
export class IntelHexParseError extends Error {
  /**
   * @param line - The 1-based line the record is on, counted as an editor
   *   counts, blank lines included. Left out for what is wrong with the file
   *   as a whole.
   */
  constructor(
    message: string,
    public line?: number,
    public content?: string
  ) {
    super(line !== undefined ? `Intel HEX parse error at line ${line}: ${message}` : `Intel HEX parse error: ${message}`);
    this.name = "IntelHexParseError";
  }
}

/**
 * Parse a single Intel HEX record
 */
function parseRecord(
  line: string,
  lineNumber: number
): {
  byteCount: number;
  address: number;
  recordType: number;
  data: number[];
  checksum: number;
} {
  // Remove whitespace and check start character
  const trimmed = line.trim();
  if (!trimmed.startsWith(":")) {
    throw new IntelHexParseError("Record must start with ':'", lineNumber, line);
  }

  const hex = trimmed.slice(1);
  if (hex.length < 10) {
    throw new IntelHexParseError("Record too short", lineNumber, line);
  }

  if (!/^[0-9A-Fa-f]+$/.test(hex)) {
    throw new IntelHexParseError("Invalid hex characters", lineNumber, line);
  }

  // Parse fields
  const byteCount = parseInt(hex.slice(0, 2), 16);
  const address = parseInt(hex.slice(2, 6), 16);
  const recordType = parseInt(hex.slice(6, 8), 16);

  // Check record length
  const expectedLength = 8 + byteCount * 2 + 2; // header + data + checksum
  if (hex.length !== expectedLength) {
    throw new IntelHexParseError(
      `Invalid record length: expected ${expectedLength}, got ${hex.length}`,
      lineNumber,
      line
    );
  }

  // Parse data bytes
  const data: number[] = [];
  for (let i = 0; i < byteCount; i++) {
    data.push(parseInt(hex.slice(8 + i * 2, 10 + i * 2), 16));
  }

  // Parse and verify checksum
  const checksum = parseInt(hex.slice(-2), 16);
  const calculatedSum =
    byteCount +
    ((address >> 8) & 0xff) +
    (address & 0xff) +
    recordType +
    data.reduce((a, b) => a + b, 0);
  const calculatedChecksum = (256 - (calculatedSum & 0xff)) & 0xff;

  if (checksum !== calculatedChecksum) {
    throw new IntelHexParseError(
      `Checksum mismatch: expected ${byteToHex(calculatedChecksum)}, got ${byteToHex(checksum)}`,
      lineNumber,
      line
    );
  }

  return { byteCount, address, recordType, data, checksum };
}

/**
 * Parse Intel HEX format string into binary data
 *
 * @param content - Intel HEX format string
 * @returns Parse result with binary data and metadata
 * @throws IntelHexParseError if format is invalid
 */
/**
 * Address extension carried by an Extended Segment (02) or Extended Linear
 * (04) Address record. Multiplication instead of a shift keeps a linear base
 * of 0x8000 and above positive - `0x8000 << 16` is negative in JavaScript.
 */
function extendedAddressOf(
  record: { data: number[] },
  kind: "segment" | "linear",
  lineNumber: number,
  line: string
): number {
  if (record.data.length !== 2) {
    throw new IntelHexParseError(
      `Extended ${kind === "segment" ? "Segment" : "Linear"} Address record must have 2 data bytes`,
      lineNumber,
      line
    );
  }
  const value = (record.data[0] << 8) | record.data[1];
  return kind === "segment" ? value * 0x10 : value * 0x10000;
}

export function parseIntelHex(content: string, maxBytes: number = MAX_IMAGE_BYTES): IntelHexParseResult {
  // Every line is kept, so a record's index is its line in the file. Blank
  // ones are passed over where the records are read: dropped here, they made
  // every line number after them too small.
  const lines = content.split(/\r?\n/);
  const isBlank = (line: string) => line.trim().length === 0;
  const warnings: string[] = [];

  if (lines.every(isBlank)) {
    throw new IntelHexParseError("Empty file");
  }

  // First pass: determine address range
  let minAddress = Infinity;
  let maxAddress = -Infinity;
  let extendedAddress = 0;
  let hasEof = false;
  let recordCount = 0;

  for (let i = 0; i < lines.length; i++) {
    if (isBlank(lines[i])) continue;
    const record = parseRecord(lines[i], i + 1);
    recordCount++;

    switch (record.recordType) {
      case 0x00: // Data record
        {
          const fullAddress = extendedAddress + record.address;
          minAddress = Math.min(minAddress, fullAddress);
          maxAddress = Math.max(maxAddress, fullAddress + record.data.length - 1);
        }
        break;

      case 0x01: // EOF
        hasEof = true;
        break;

      case 0x02: // Extended Segment Address
        extendedAddress = extendedAddressOf(record, "segment", i + 1, lines[i]);
        break;

      case 0x04: // Extended Linear Address
        extendedAddress = extendedAddressOf(record, "linear", i + 1, lines[i]);
        break;

      case 0x03: // Start Segment Address - ignore
      case 0x05: // Start Linear Address - ignore
        break;

      default:
        warnings.push(`Line ${i + 1}: Unknown record type ${record.recordType}`);
    }
  }

  if (!hasEof) {
    warnings.push("File does not have EOF record");
  }

  if (minAddress === Infinity) {
    throw new IntelHexParseError("No data records found");
  }

  // Second pass: fill in data
  const size = maxAddress - minAddress + 1;
  if (size > maxBytes) {
    throw new IntelHexParseError(dataTooLargeMessage(size, maxBytes));
  }

  const data = new Uint8Array(size);
  data.fill(0xff); // Default to 0xFF (unprogrammed EPROM state)

  extendedAddress = 0;

  for (let i = 0; i < lines.length; i++) {
    if (isBlank(lines[i])) continue;
    const record = parseRecord(lines[i], i + 1);

    switch (record.recordType) {
      case 0x00: // Data record
        {
          const fullAddress = extendedAddress + record.address;
          const offset = fullAddress - minAddress;
          for (let j = 0; j < record.data.length; j++) {
            data[offset + j] = record.data[j];
          }
        }
        break;

      case 0x02: // Extended Segment Address
        extendedAddress = extendedAddressOf(record, "segment", i + 1, lines[i]);
        break;

      case 0x04: // Extended Linear Address
        extendedAddress = extendedAddressOf(record, "linear", i + 1, lines[i]);
        break;
    }
  }

  return {
    data,
    startAddress: minAddress,
    endAddress: maxAddress,
    recordCount,
    warnings,
  };
}

/**
 * Check if content appears to be Intel HEX format
 *
 * @param content - Content to check
 * @returns True if content appears to be Intel HEX
 */
export function isIntelHex(content: string): boolean {
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return false;

  // Check if all non-empty lines start with ':'
  for (const line of lines) {
    if (!line.trim().startsWith(":")) return false;
  }

  // Try to parse first line
  try {
    parseRecord(lines[0], 1);
    return true;
  } catch {
    return false;
  }
}
