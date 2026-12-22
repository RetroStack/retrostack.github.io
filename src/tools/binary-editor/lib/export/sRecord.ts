/**
 * Binary Editor - Motorola S-Record Export
 *
 * Converts binary data to Motorola S-Record format.
 * S-Record is a file format for storing binary data in text form.
 *
 * Record types:
 * - S0: Header (optional, contains module name)
 * - S1: Data with 16-bit address (S19 format)
 * - S2: Data with 24-bit address (S28 format)
 * - S3: Data with 32-bit address (S37 format)
 * - S5: Record count (16-bit, optional)
 * - S6: Record count (24-bit, for more than 65,535 records)
 * - S7: Start address for S3 records (32-bit)
 * - S8: Start address for S2 records (24-bit)
 * - S9: Start address for S1 records (16-bit, end of file)
 *
 * @module lib/binary-editor/export/sRecord
 */

/**
 * S-Record format variant
 */
export type SRecordFormat = "S19" | "S28" | "S37";

/**
 * S-Record export options
 */
export interface SRecordOptions {
  /** S-Record format variant (default: the smallest whose addresses reach the data's last byte) */
  format?: SRecordFormat;
  /** Starting address (default: 0x0000) */
  startAddress?: number;
  /** Bytes per data record (default: 16, max: 250) */
  bytesPerLine?: number;
  /** Optional header text (included in S0 record) */
  header?: string;
  /** Whether to include record count (S5) record */
  includeRecordCount?: boolean;
}

/** The highest address each format can say. */
const MAX_ADDRESS: Record<SRecordFormat, number> = { S19: 0xffff, S28: 0xffffff, S37: 0xffffffff };

/** The address of the data's last byte. */
const lastAddress = (length: number, startAddress: number) => startAddress + Math.max(length, 1) - 1;

/** The smallest format whose addresses reach the data's last byte; S37 where none does. */
export function sRecordFormatFor(length: number, startAddress = 0): SRecordFormat {
  const last = lastAddress(length, startAddress);
  return last <= MAX_ADDRESS.S19 ? "S19" : last <= MAX_ADDRESS.S28 ? "S28" : "S37";
}

/**
 * Why `format` cannot hold `length` bytes from `startAddress`, or null when it
 * can. An address past the format's last was masked to it, so the data there
 * was written over the start of the file.
 */
export function sRecordRangeProblem(length: number, startAddress: number, format: SRecordFormat): string | null {
  const last = lastAddress(length, startAddress);
  if (last <= MAX_ADDRESS[format]) return null;
  const stops = `${format} addresses stop at 0x${MAX_ADDRESS[format].toString(16).toUpperCase()}`;
  if (last > MAX_ADDRESS.S37) return `${stops}; this data does not fit at that start address.`;
  return `${stops}; this data needs ${format === "S19" && last <= MAX_ADDRESS.S28 ? "S28 or S37" : "S37"}.`;
}

/** The data reaches past the addresses of the format that was asked for. */
export class SRecordRangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SRecordRangeError";
  }
}

/**
 * Calculate S-Record checksum
 * Checksum is one's complement of sum of byte count, address, and data
 */
function calculateChecksum(bytes: number[]): number {
  const sum = bytes.reduce((acc, b) => acc + b, 0);
  return (~sum) & 0xff;
}

/**
 * Format a number as uppercase hex with specified width
 */
function toHex(value: number, width: number): string {
  return value.toString(16).toUpperCase().padStart(width, "0");
}

/**
 * Get address bytes based on format
 */
function getAddressBytes(address: number, format: SRecordFormat): number[] {
  switch (format) {
    case "S19":
      return [(address >> 8) & 0xff, address & 0xff];
    case "S28":
      return [(address >> 16) & 0xff, (address >> 8) & 0xff, address & 0xff];
    case "S37":
      return [
        (address >> 24) & 0xff,
        (address >> 16) & 0xff,
        (address >> 8) & 0xff,
        address & 0xff,
      ];
  }
}

/**
 * Get the record type character for data records
 */
function getDataRecordType(format: SRecordFormat): string {
  switch (format) {
    case "S19":
      return "S1";
    case "S28":
      return "S2";
    case "S37":
      return "S3";
  }
}

/**
 * Get the EOF record type
 */
function getEofRecordType(format: SRecordFormat): string {
  switch (format) {
    case "S19":
      return "S9";
    case "S28":
      return "S8";
    case "S37":
      return "S7";
  }
}

/**
 * Create an S0 header record
 */
function createHeaderRecord(text: string): string {
  const textBytes = Array.from(text).map((c) => c.charCodeAt(0));
  const addressBytes = [0x00, 0x00]; // S0 always has 16-bit address of 0000
  const byteCount = addressBytes.length + textBytes.length + 1; // +1 for checksum

  const allBytes = [byteCount, ...addressBytes, ...textBytes];
  const checksum = calculateChecksum(allBytes);

  const dataHex = textBytes.map((b) => toHex(b, 2)).join("");
  return `S0${toHex(byteCount, 2)}0000${dataHex}${toHex(checksum, 2)}`;
}

/**
 * Create a data record (S1, S2, or S3)
 */
function createDataRecord(
  address: number,
  data: number[],
  format: SRecordFormat
): string {
  const addressBytes = getAddressBytes(address, format);
  const byteCount = addressBytes.length + data.length + 1; // +1 for checksum

  const allBytes = [byteCount, ...addressBytes, ...data];
  const checksum = calculateChecksum(allBytes);

  const recordType = getDataRecordType(format);
  const addressHex = addressBytes.map((b) => toHex(b, 2)).join("");
  const dataHex = data.map((b) => toHex(b, 2)).join("");

  return `${recordType}${toHex(byteCount, 2)}${addressHex}${dataHex}${toHex(checksum, 2)}`;
}

/**
 * Create a record count record: S5 with a 16-bit count, S6 with a 24-bit one
 * for a count S5 has no room for
 */
function createRecordCountRecord(count: number): string {
  const wide = count > 0xffff;
  const countBytes = [...(wide ? [(count >> 16) & 0xff] : []), (count >> 8) & 0xff, count & 0xff];
  const byteCount = countBytes.length + 1;

  const allBytes = [byteCount, ...countBytes];
  const checksum = calculateChecksum(allBytes);

  const countHex = countBytes.map((b) => toHex(b, 2)).join("");
  return `${wide ? "S6" : "S5"}${toHex(byteCount, 2)}${countHex}${toHex(checksum, 2)}`;
}

/**
 * Create an EOF record (S7, S8, or S9)
 */
function createEofRecord(startAddress: number, format: SRecordFormat): string {
  const addressBytes = getAddressBytes(startAddress, format);
  const byteCount = addressBytes.length + 1;

  const allBytes = [byteCount, ...addressBytes];
  const checksum = calculateChecksum(allBytes);

  const recordType = getEofRecordType(format);
  const addressHex = addressBytes.map((b) => toHex(b, 2)).join("");

  return `${recordType}${toHex(byteCount, 2)}${addressHex}${toHex(checksum, 2)}`;
}

/**
 * Convert binary data to Motorola S-Record format
 *
 * @param data - Binary data to convert
 * @param options - Export options
 * @returns S-Record formatted string
 * @throws SRecordRangeError when the data reaches past the addresses of the format asked for
 */
export function toSRecord(data: Uint8Array, options: SRecordOptions = {}): string {
  const { startAddress = 0, bytesPerLine = 16, header, includeRecordCount = false } = options;
  const format = options.format ?? sRecordFormatFor(data.length, startAddress);
  const problem = sRecordRangeProblem(data.length, startAddress, format);
  if (problem) throw new SRecordRangeError(problem);

  // Validate bytes per line (max data is 250 to allow for address and checksum)
  const recordSize = Math.min(250, Math.max(1, bytesPerLine));
  const lines: string[] = [];

  // Optional header record
  if (header) {
    lines.push(createHeaderRecord(header));
  }

  // Data records
  let recordCount = 0;
  for (let offset = 0; offset < data.length; offset += recordSize) {
    const address = startAddress + offset;
    const recordLength = Math.min(recordSize, data.length - offset);
    const recordData: number[] = [];

    for (let i = 0; i < recordLength; i++) {
      recordData.push(data[offset + i]);
    }

    lines.push(createDataRecord(address, recordData, format));
    recordCount++;
  }

  // Optional record count; past 24 bits no record has room for it
  if (includeRecordCount && recordCount <= 0xffffff) {
    lines.push(createRecordCountRecord(recordCount));
  }

  // EOF record
  lines.push(createEofRecord(startAddress, format));

  return lines.join("\n") + "\n";
}

/**
 * Get file extension for S-Record based on format
 */
export function getSRecordExtension(format: SRecordFormat = "S19"): string {
  switch (format) {
    case "S19":
      return ".s19";
    case "S28":
      return ".s28";
    case "S37":
      return ".s37";
  }
}

/**
 * Get MIME type for S-Record
 */
export function getSRecordMimeType(): string {
  return "application/octet-stream";
}
