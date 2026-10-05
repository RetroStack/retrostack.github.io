/**
 * Data Inspector Hook
 *
 * Interprets bytes as various data types:
 * - Signed/unsigned integers (8, 16, 32, 64-bit)
 * - Floating point (32, 64-bit)
 * - Text (ASCII, UTF-8)
 * - Binary representation
 *
 * @module hooks/binary-editor/useDataInspector
 */
"use client";

import { useMemo } from "react";
import type { DataInspectorValues, EndianMode } from "@/tools/binary-editor/lib/types";

/**
 * Options for useDataInspector hook
 */
export interface UseDataInspectorOptions {
  /** Binary data source */
  data: Uint8Array;
  /** Starting offset to inspect */
  offset: number;
  /** Endianness mode */
  endianMode: EndianMode;
}

/**
 * Result from useDataInspector hook
 */
export interface UseDataInspectorResult {
  /** Interpreted values at the current offset */
  values: DataInspectorValues;
  /** Number of bytes available from offset */
  availableBytes: number;
  /** Format a value for display */
  formatValue: (key: keyof DataInspectorValues) => string;
}

/**
 * Interpret bytes as signed 8-bit integer
 */
function readInt8(data: Uint8Array, offset: number): number | null {
  if (offset >= data.length) return null;
  const value = data[offset];
  return value > 127 ? value - 256 : value;
}

/**
 * Interpret bytes as unsigned 8-bit integer
 */
function readUint8(data: Uint8Array, offset: number): number | null {
  if (offset >= data.length) return null;
  return data[offset];
}

/**
 * Interpret bytes as signed 16-bit integer
 */
function readInt16(data: Uint8Array, offset: number, littleEndian: boolean): number | null {
  if (offset + 1 >= data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset + offset, 2);
  return view.getInt16(0, littleEndian);
}

/**
 * Interpret bytes as unsigned 16-bit integer
 */
function readUint16(data: Uint8Array, offset: number, littleEndian: boolean): number | null {
  if (offset + 1 >= data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset + offset, 2);
  return view.getUint16(0, littleEndian);
}

/**
 * Interpret bytes as signed 32-bit integer
 */
function readInt32(data: Uint8Array, offset: number, littleEndian: boolean): number | null {
  if (offset + 3 >= data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset + offset, 4);
  return view.getInt32(0, littleEndian);
}

/**
 * Interpret bytes as unsigned 32-bit integer
 */
function readUint32(data: Uint8Array, offset: number, littleEndian: boolean): number | null {
  if (offset + 3 >= data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset + offset, 4);
  return view.getUint32(0, littleEndian);
}

/**
 * Interpret bytes as signed 64-bit integer
 */
function readInt64(data: Uint8Array, offset: number, littleEndian: boolean): bigint | null {
  if (offset + 7 >= data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset + offset, 8);
  return view.getBigInt64(0, littleEndian);
}

/**
 * Interpret bytes as unsigned 64-bit integer
 */
function readUint64(data: Uint8Array, offset: number, littleEndian: boolean): bigint | null {
  if (offset + 7 >= data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset + offset, 8);
  return view.getBigUint64(0, littleEndian);
}

/**
 * Interpret bytes as 32-bit float
 */
function readFloat32(data: Uint8Array, offset: number, littleEndian: boolean): number | null {
  if (offset + 3 >= data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset + offset, 4);
  return view.getFloat32(0, littleEndian);
}

/**
 * Interpret bytes as 64-bit float
 */
function readFloat64(data: Uint8Array, offset: number, littleEndian: boolean): number | null {
  if (offset + 7 >= data.length) return null;
  const view = new DataView(data.buffer, data.byteOffset + offset, 8);
  return view.getFloat64(0, littleEndian);
}

/**
 * Convert byte to displayable ASCII character
 */
function byteToAscii(byte: number): string {
  // Printable ASCII range: 32-126
  if (byte >= 32 && byte <= 126) {
    return String.fromCharCode(byte);
  }
  return ".";
}

/**
 * Read ASCII string from bytes
 */
function readAscii(data: Uint8Array, offset: number, maxLength: number = 16): string {
  const end = Math.min(offset + maxLength, data.length);
  let result = "";
  for (let i = offset; i < end; i++) {
    result += byteToAscii(data[i]);
  }
  return result;
}

/**
 * Read UTF-8 string from bytes
 */
function readUtf8(data: Uint8Array, offset: number, maxLength: number = 16): string {
  const end = Math.min(offset + maxLength, data.length);
  const slice = data.slice(offset, end);

  try {
    const decoder = new TextDecoder("utf-8", { fatal: false });
    return decoder.decode(slice);
  } catch {
    return readAscii(data, offset, maxLength);
  }
}

/**
 * Read binary string representation
 */
function readBinary(data: Uint8Array, offset: number, maxBytes: number = 4): string {
  const end = Math.min(offset + maxBytes, data.length);
  const parts: string[] = [];
  for (let i = offset; i < end; i++) {
    parts.push(data[i].toString(2).padStart(8, "0"));
  }
  return parts.join(" ");
}

/** What the inspector reads at an offset: every integer width both ways round, the floats, and the text and bits there. */
export function inspectBytes(data: Uint8Array, offset: number): DataInspectorValues {
  if (data.length === 0 || offset < 0 || offset >= data.length) {
    return {
      int8: null,
      int16LE: null,
      int16BE: null,
      int32LE: null,
      int32BE: null,
      int64LE: null,
      int64BE: null,
      uint8: null,
      uint16LE: null,
      uint16BE: null,
      uint32LE: null,
      uint32BE: null,
      uint64LE: null,
      uint64BE: null,
      float32LE: null,
      float32BE: null,
      float64LE: null,
      float64BE: null,
      ascii: "",
      utf8: "",
      binary: "",
    };
  }

  return {
    // Signed integers
    int8: readInt8(data, offset),
    int16LE: readInt16(data, offset, true),
    int16BE: readInt16(data, offset, false),
    int32LE: readInt32(data, offset, true),
    int32BE: readInt32(data, offset, false),
    int64LE: readInt64(data, offset, true),
    int64BE: readInt64(data, offset, false),

    // Unsigned integers
    uint8: readUint8(data, offset),
    uint16LE: readUint16(data, offset, true),
    uint16BE: readUint16(data, offset, false),
    uint32LE: readUint32(data, offset, true),
    uint32BE: readUint32(data, offset, false),
    uint64LE: readUint64(data, offset, true),
    uint64BE: readUint64(data, offset, false),

    // Floating point
    float32LE: readFloat32(data, offset, true),
    float32BE: readFloat32(data, offset, false),
    float64LE: readFloat64(data, offset, true),
    float64BE: readFloat64(data, offset, false),

    // Text
    ascii: readAscii(data, offset),
    utf8: readUtf8(data, offset),

    // Binary
    binary: readBinary(data, offset),
  };
}

/** A value as the inspector shows it: "-" where the bytes run out, floats to six significant digits. */
export function formatInspectorValue(values: DataInspectorValues, key: keyof DataInspectorValues): string {
  const value = values[key];

  if (value === null) return "-";

  // BigInt values
  if (typeof value === "bigint") {
    return value.toString();
  }

  // Float values - format with precision
  if (key.startsWith("float")) {
    const numValue = value as number;
    if (!isFinite(numValue)) {
      if (isNaN(numValue)) return "NaN";
      return numValue > 0 ? "+Infinity" : "-Infinity";
    }
    // Show up to 6 significant digits, trimming trailing zeros only after
    // a decimal point - an unanchored trim ate the significant zeros of
    // integral floats (100000 rendered as "1").
    return numValue
      .toPrecision(6)
      .replace(/(\.\d*?)0+$/, "$1")
      .replace(/\.$/, "");
  }

  // Number values
  if (typeof value === "number") {
    return value.toString();
  }

  // String values (ascii, utf8, binary)
  return value;
}

/**
 * Hook for inspecting bytes as various data types
 */
export function useDataInspector({ data, offset }: UseDataInspectorOptions): UseDataInspectorResult {
  // Calculate all interpreted values
  const values = useMemo(() => inspectBytes(data, offset), [data, offset]);

  // Calculate available bytes from offset
  const availableBytes = useMemo(() => {
    if (offset < 0 || offset >= data.length) return 0;
    return data.length - offset;
  }, [data.length, offset]);

  // Format a value for display
  const formatValue = useMemo(() => (key: keyof DataInspectorValues) => formatInspectorValue(values, key), [values]);

  return {
    values,
    availableBytes,
    formatValue,
  };
}

/**
 * Data type groups for UI display
 */
export const DATA_TYPE_GROUPS = {
  integers8: [
    { key: "uint8" as const, label: "Unsigned 8-bit", bytes: 1 },
    { key: "int8" as const, label: "Signed 8-bit", bytes: 1 },
  ],
  integers16: [
    { key: "uint16LE" as const, label: "Unsigned 16-bit (LE)", bytes: 2 },
    { key: "uint16BE" as const, label: "Unsigned 16-bit (BE)", bytes: 2 },
    { key: "int16LE" as const, label: "Signed 16-bit (LE)", bytes: 2 },
    { key: "int16BE" as const, label: "Signed 16-bit (BE)", bytes: 2 },
  ],
  integers32: [
    { key: "uint32LE" as const, label: "Unsigned 32-bit (LE)", bytes: 4 },
    { key: "uint32BE" as const, label: "Unsigned 32-bit (BE)", bytes: 4 },
    { key: "int32LE" as const, label: "Signed 32-bit (LE)", bytes: 4 },
    { key: "int32BE" as const, label: "Signed 32-bit (BE)", bytes: 4 },
  ],
  integers64: [
    { key: "uint64LE" as const, label: "Unsigned 64-bit (LE)", bytes: 8 },
    { key: "uint64BE" as const, label: "Unsigned 64-bit (BE)", bytes: 8 },
    { key: "int64LE" as const, label: "Signed 64-bit (LE)", bytes: 8 },
    { key: "int64BE" as const, label: "Signed 64-bit (BE)", bytes: 8 },
  ],
  floats: [
    { key: "float32LE" as const, label: "Float 32-bit (LE)", bytes: 4 },
    { key: "float32BE" as const, label: "Float 32-bit (BE)", bytes: 4 },
    { key: "float64LE" as const, label: "Float 64-bit (LE)", bytes: 8 },
    { key: "float64BE" as const, label: "Float 64-bit (BE)", bytes: 8 },
  ],
  text: [
    { key: "ascii" as const, label: "ASCII", bytes: 16 },
    { key: "utf8" as const, label: "UTF-8", bytes: 16 },
  ],
  binary: [{ key: "binary" as const, label: "Binary", bytes: 4 }],
} as const;

/**
 * Get simplified data types based on endianness
 */
export function getDataTypesForEndian(endianMode: EndianMode) {
  const suffix = endianMode === "little" ? "LE" : "BE";
  return {
    integers: [
      { key: `uint8`, label: "Unsigned 8-bit", bytes: 1 },
      { key: `int8`, label: "Signed 8-bit", bytes: 1 },
      { key: `uint16${suffix}`, label: "Unsigned 16-bit", bytes: 2 },
      { key: `int16${suffix}`, label: "Signed 16-bit", bytes: 2 },
      { key: `uint32${suffix}`, label: "Unsigned 32-bit", bytes: 4 },
      { key: `int32${suffix}`, label: "Signed 32-bit", bytes: 4 },
      { key: `uint64${suffix}`, label: "Unsigned 64-bit", bytes: 8 },
      { key: `int64${suffix}`, label: "Signed 64-bit", bytes: 8 },
    ],
    floats: [
      { key: `float32${suffix}`, label: "Float 32-bit", bytes: 4 },
      { key: `float64${suffix}`, label: "Float 64-bit", bytes: 8 },
    ],
    text: [
      { key: "ascii", label: "ASCII", bytes: 16 },
      { key: "utf8", label: "UTF-8", bytes: 16 },
    ],
    binary: [{ key: "binary", label: "Binary", bytes: 4 }],
  };
}
