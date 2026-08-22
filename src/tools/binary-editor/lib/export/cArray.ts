/**
 * Binary Editor - C/C++ Array Export
 *
 * Converts binary data to C or C++ array format.
 * Useful for embedding binary data in source code.
 *
 * @module lib/binary-editor/export/cArray
 */

import type { EndianMode } from "@/tools/binary-editor/lib/types";

/**
 * C array data type options
 */
export type CArrayDataType =
  | "uint8_t"
  | "unsigned char"
  | "char"
  | "uint16_t"
  | "uint32_t";

/**
 * C array export options
 */
export interface CArrayOptions {
  /** Array name (default: "data") */
  arrayName?: string;
  /** Data type (default: "uint8_t") */
  dataType?: CArrayDataType;
  /** Byte order within uint16_t/uint32_t elements (default: "little") */
  endian?: EndianMode;
  /** Bytes per line (default: 16) */
  bytesPerLine?: number;
  /** Use uppercase hex (default: true) */
  uppercase?: boolean;
  /** Include size constant (default: true) */
  includeSize?: boolean;
  /** Include C++ pragma once (default: false, uses #ifndef guards) */
  usePragmaOnce?: boolean;
  /** Include header guards (default: true) */
  includeGuards?: boolean;
  /** Custom guard name (default: derived from array name) */
  guardName?: string;
  /** Include timestamp comment (default: true) */
  includeTimestamp?: boolean;
  /** Add const qualifier (default: true) */
  addConst?: boolean;
  /** For C++: use constexpr instead of const (default: false) */
  useConstexpr?: boolean;
}

/**
 * Bytes per element of a data type
 */
export function elementSizeOf(dataType: CArrayDataType): number {
  switch (dataType) {
    case "uint16_t":
      return 2;
    case "uint32_t":
      return 4;
    default:
      return 1;
  }
}

/**
 * Format an element value as a hex literal wide enough for its type
 */
function formatElement(value: number, elementSize: number, uppercase: boolean): string {
  const hex = value.toString(16).padStart(elementSize * 2, "0");
  return uppercase ? `0x${hex.toUpperCase()}` : `0x${hex}`;
}

/**
 * Pack `elementSize` bytes starting at `offset` into one element value; bytes
 * past the end of the data read as zero. Plain arithmetic rather than shifts
 * keeps a uint32_t with its top bit set positive.
 */
function packElement(data: Uint8Array, offset: number, elementSize: number, endian: EndianMode): number {
  let value = 0;
  for (let i = 0; i < elementSize; i++) {
    const byte = offset + i < data.length ? data[offset + i] : 0;
    const shift = endian === "little" ? i * 8 : (elementSize - 1 - i) * 8;
    value += byte * 2 ** shift;
  }
  return value;
}

/**
 * Generate header guard name from array name
 */
function generateGuardName(arrayName: string): string {
  return `${arrayName.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_H`;
}

/**
 * Convert binary data to C/C++ array format
 *
 * @param data - Binary data to convert
 * @param options - Export options
 * @returns C/C++ source code string
 */
export function toCArray(data: Uint8Array, options: CArrayOptions = {}): string {
  const {
    arrayName = "data",
    dataType = "uint8_t",
    endian = "little",
    bytesPerLine = 16,
    uppercase = true,
    includeSize = true,
    usePragmaOnce = false,
    includeGuards = true,
    guardName,
    includeTimestamp = true,
    addConst = true,
    useConstexpr = false,
  } = options;

  const lines: string[] = [];
  const guard = guardName || generateGuardName(arrayName);

  // Wide types hold several bytes per element; the size constant stays in
  // bytes and the last element is zero-padded when the data does not divide.
  const elementSize = elementSizeOf(dataType);
  const elementCount = Math.ceil(data.length / elementSize);
  const paddingBytes = elementCount * elementSize - data.length;

  // Header comment
  lines.push("/**");
  lines.push(` * Binary data: ${arrayName}`);
  lines.push(` * Size: ${data.length} bytes`);
  if (elementSize > 1) {
    lines.push(` * Element byte order: ${endian}-endian`);
  }
  if (paddingBytes > 0) {
    lines.push(` * Note: the last element is padded with ${paddingBytes} zero byte${paddingBytes !== 1 ? "s" : ""}`);
  }
  if (includeTimestamp) {
    lines.push(` * Generated: ${new Date().toISOString()}`);
  }
  lines.push(" */");
  lines.push("");

  // Header guards
  if (includeGuards) {
    if (usePragmaOnce) {
      lines.push("#pragma once");
    } else {
      lines.push(`#ifndef ${guard}`);
      lines.push(`#define ${guard}`);
    }
    lines.push("");
  }

  // Include for stdint.h if using uint8_t etc.
  if (dataType.startsWith("uint")) {
    lines.push("#include <stdint.h>");
    lines.push("");
  }

  // Qualifier
  const qualifier = useConstexpr ? "constexpr" : addConst ? "const" : "";
  const qualifierPrefix = qualifier ? `${qualifier} ` : "";

  // Size constant
  if (includeSize) {
    const sizeName = `${arrayName.toUpperCase()}_SIZE`;
    if (useConstexpr) {
      lines.push(`constexpr size_t ${sizeName} = ${data.length};`);
    } else {
      lines.push(`#define ${sizeName} ${data.length}`);
    }
    lines.push("");
  }

  // Array declaration
  lines.push(`${qualifierPrefix}${dataType} ${arrayName}[${elementCount}] = {`);

  // Array data; bytesPerLine is in bytes whatever the element width
  const elementsPerLine = Math.max(1, Math.floor(Math.max(1, bytesPerLine) / elementSize));
  for (let element = 0; element < elementCount; element += elementsPerLine) {
    const lineElements: string[] = [];
    const endElement = Math.min(element + elementsPerLine, elementCount);

    for (let i = element; i < endElement; i++) {
      lineElements.push(formatElement(packElement(data, i * elementSize, elementSize, endian), elementSize, uppercase));
    }

    const isLastLine = endElement >= elementCount;
    const suffix = isLastLine ? "" : ",";
    const firstByte = element * elementSize;
    const lastByte = Math.min(endElement * elementSize, data.length) - 1;
    const comment = `  /* ${firstByte.toString(16).padStart(4, "0")}-${lastByte.toString(16).padStart(4, "0")} */`;

    lines.push(`    ${lineElements.join(", ")}${suffix}${comment}`);
  }

  lines.push("};");

  // Close header guards
  if (includeGuards && !usePragmaOnce) {
    lines.push("");
    lines.push(`#endif /* ${guard} */`);
  }

  return lines.join("\n") + "\n";
}

/**
 * Get file extension for C header
 */
export function getCArrayExtension(): string {
  return ".h";
}

/**
 * Get MIME type for C source
 */
export function getCArrayMimeType(): string {
  return "text/x-c";
}
