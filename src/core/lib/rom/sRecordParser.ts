/**
 * Binary Editor - Motorola S-Record Import
 *
 * Parses Motorola S-Record format files into binary data.
 * S-Record is commonly used for programming embedded systems.
 *
 * Format specification:
 * - Each line starts with 'S' followed by record type digit
 * - S0: Header record (optional)
 * - S1: Data record with 16-bit address
 * - S2: Data record with 24-bit address
 * - S3: Data record with 32-bit address
 * - S5: Record count (16-bit)
 * - S6: Record count (24-bit)
 * - S7: End record with 32-bit start address
 * - S8: End record with 24-bit start address
 * - S9: End record with 16-bit start address
 *
 * @module core/lib/rom/sRecordParser
 */

import { MAX_IMAGE_BYTES, dataTooLargeMessage } from "@/core/lib/rom/imageSize";

/** A byte as two hex digits, for a message. */
const byteToHex = (byte: number) => (byte & 0xff).toString(16).toUpperCase().padStart(2, "0");

/**
 * S-Record parse result
 */
export interface SRecordParseResult {
  /** Parsed binary data */
  data: Uint8Array;
  /** Starting address */
  startAddress: number;
  /** Ending address */
  endAddress: number;
  /** Number of data records processed */
  recordCount: number;
  /** Header string if present */
  header?: string;
  /** Entry point address if specified */
  entryPoint?: number;
  /** Any warnings during parsing */
  warnings: string[];
}

/**
 * S-Record parse error
 */
export class SRecordParseError extends Error {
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
    super(line !== undefined ? `S-Record parse error at line ${line}: ${message}` : `S-Record parse error: ${message}`);
    this.name = "SRecordParseError";
  }
}

/**
 * Address size for each record type
 */
const ADDRESS_SIZES: Record<string, number> = {
  "0": 2, // S0 - 16-bit
  "1": 2, // S1 - 16-bit
  "2": 3, // S2 - 24-bit
  "3": 4, // S3 - 32-bit
  "5": 2, // S5 - 16-bit count
  "6": 3, // S6 - 24-bit count
  "7": 4, // S7 - 32-bit start
  "8": 3, // S8 - 24-bit start
  "9": 2, // S9 - 16-bit start
};

/**
 * Parse a single S-Record line
 */
function parseRecord(
  line: string,
  lineNumber: number
): {
  recordType: string;
  byteCount: number;
  address: number;
  data: number[];
  checksum: number;
} {
  // Remove whitespace and check format
  const trimmed = line.trim();
  if (!trimmed.startsWith("S")) {
    throw new SRecordParseError("Record must start with 'S'", lineNumber, line);
  }

  if (trimmed.length < 4) {
    throw new SRecordParseError("Record too short", lineNumber, line);
  }

  const recordType = trimmed[1];
  if (!(recordType in ADDRESS_SIZES)) {
    throw new SRecordParseError(
      `Unknown record type: S${recordType}`,
      lineNumber,
      line
    );
  }

  const hex = trimmed.slice(2);
  if (!/^[0-9A-Fa-f]+$/.test(hex)) {
    throw new SRecordParseError("Invalid hex characters", lineNumber, line);
  }

  // Parse byte count (includes address, data, and checksum)
  const byteCount = parseInt(hex.slice(0, 2), 16);
  if (hex.length !== byteCount * 2 + 2) {
    throw new SRecordParseError(
      `Invalid record length: expected ${byteCount * 2 + 2}, got ${hex.length}`,
      lineNumber,
      line
    );
  }

  // Parse address. By multiplication: `<<` works in 32 signed bits, and turned
  // every S3 and S7 address from 0x80000000 up into a negative number. The
  // checksum is summed from the bytes as read, not from the number they make.
  const addressSize = ADDRESS_SIZES[recordType];
  let address = 0;
  let sum = byteCount;
  for (let i = 0; i < addressSize; i++) {
    const byte = parseInt(hex.slice(2 + i * 2, 4 + i * 2), 16);
    address = address * 256 + byte;
    sum += byte;
  }

  // Parse data bytes
  const dataStart = 2 + addressSize * 2;
  const dataEnd = byteCount * 2; // Before checksum
  const data: number[] = [];
  for (let i = dataStart; i < dataEnd; i += 2) {
    data.push(parseInt(hex.slice(i, i + 2), 16));
  }

  // Parse and verify checksum
  const checksum = parseInt(hex.slice(-2), 16);
  sum += data.reduce((a, b) => a + b, 0);
  const calculatedChecksum = (~sum) & 0xff;

  if (checksum !== calculatedChecksum) {
    throw new SRecordParseError(
      `Checksum mismatch: expected ${byteToHex(calculatedChecksum)}, got ${byteToHex(checksum)}`,
      lineNumber,
      line
    );
  }

  return { recordType, byteCount, address, data, checksum };
}

/**
 * Parse Motorola S-Record format string into binary data
 *
 * @param content - S-Record format string
 * @returns Parse result with binary data and metadata
 * @throws SRecordParseError if format is invalid
 */
export function parseSRecord(content: string, maxBytes: number = MAX_IMAGE_BYTES): SRecordParseResult {
  // Every line is kept, so a record's index is its line in the file. Blank
  // ones are passed over where the records are read: dropped here, they made
  // every line number after them too small.
  const lines = content.split(/\r?\n/);
  const isBlank = (line: string) => line.trim().length === 0;
  const warnings: string[] = [];

  if (lines.every(isBlank)) {
    throw new SRecordParseError("Empty file");
  }

  // First pass: determine address range and collect metadata
  let minAddress = Infinity;
  let maxAddress = -Infinity;
  let hasEndRecord = false;
  let recordCount = 0;
  let header: string | undefined;
  let entryPoint: number | undefined;

  for (let i = 0; i < lines.length; i++) {
    if (isBlank(lines[i])) continue;
    const record = parseRecord(lines[i], i + 1);

    switch (record.recordType) {
      case "0": // Header
        // Interpret data as ASCII string
        header = record.data.map((b) => String.fromCharCode(b)).join("");
        break;

      case "1":
      case "2":
      case "3": // Data records
        recordCount++;
        minAddress = Math.min(minAddress, record.address);
        maxAddress = Math.max(
          maxAddress,
          record.address + record.data.length - 1
        );
        break;

      case "5":
      case "6": // Record count - validate
        if (record.address !== recordCount) {
          warnings.push(
            `Line ${i + 1}: Record count mismatch: expected ${recordCount}, got ${record.address}`
          );
        }
        break;

      case "7":
      case "8":
      case "9": // End records
        hasEndRecord = true;
        entryPoint = record.address;
        break;
    }
  }

  if (!hasEndRecord) {
    warnings.push("File does not have end record (S7/S8/S9)");
  }

  if (minAddress === Infinity) {
    throw new SRecordParseError("No data records found");
  }

  // Second pass: fill in data
  const size = maxAddress - minAddress + 1;
  if (size > maxBytes) {
    throw new SRecordParseError(dataTooLargeMessage(size, maxBytes));
  }

  const data = new Uint8Array(size);
  data.fill(0xff); // Default to 0xFF

  for (let i = 0; i < lines.length; i++) {
    if (isBlank(lines[i])) continue;
    const record = parseRecord(lines[i], i + 1);

    if (record.recordType === "1" || record.recordType === "2" || record.recordType === "3") {
      const offset = record.address - minAddress;
      for (let j = 0; j < record.data.length; j++) {
        data[offset + j] = record.data[j];
      }
    }
  }

  return {
    data,
    startAddress: minAddress,
    endAddress: maxAddress,
    recordCount,
    header,
    entryPoint,
    warnings,
  };
}

/**
 * Check if content appears to be S-Record format
 *
 * @param content - Content to check
 * @returns True if content appears to be S-Record
 */
export function isSRecord(content: string): boolean {
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return false;

  // Check if all non-empty lines start with 'S' followed by valid type
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.match(/^S[0-35-9]/)) return false;
  }

  // Try to parse first line
  try {
    parseRecord(lines[0], 1);
    return true;
  } catch {
    return false;
  }
}
