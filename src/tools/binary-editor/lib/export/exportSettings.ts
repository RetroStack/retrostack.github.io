/**
 * The Binary ROM Editor's Export page, apart from the page: each format's
 * starting options, the file name it suggests, the file it builds and the
 * preview it shows.
 *
 * The page and its agent tools both export through here.
 *
 * @module tools/binary-editor/lib/export/exportSettings
 */

import {
  EXPORT_FORMATS,
  exportBinary,
  type AssemblyOptions,
  type CArrayOptions,
  type ExportFormat,
  type ExportResult,
  type IntelHexOptions,
  type SRecordOptions,
} from "@/tools/binary-editor/lib/export/formats";
import { sRecordFormatFor, sRecordRangeProblem } from "@/tools/binary-editor/lib/export/sRecord";
import { parseOffset } from "@/tools/binary-editor/lib/utils/conversion";
import type { RomLoadAddresses } from "@/core/lib/rom/handoff";

/** What the Export page's controls hold. */
export interface ExportSettings {
  format: ExportFormat;
  filename: string;
  cArray: CArrayOptions;
  assembly: AssemblyOptions;
  intelHex: IntelHexOptions;
  sRecord: SRecordOptions;
}

const identifier = (name: string) => name.replace(/[^a-zA-Z0-9_]/g, "_") || "rom_data";

export function defaultCArrayOptions(name: string): CArrayOptions {
  return {
    arrayName: identifier(name),
    dataType: "uint8_t",
    bytesPerLine: 16,
    uppercase: true,
    includeSize: true,
    usePragmaOnce: false,
    includeGuards: true,
    includeTimestamp: true,
    addConst: true,
    useConstexpr: false,
  };
}

export function defaultAssemblyOptions(name: string, from: RomLoadAddresses = {}): AssemblyOptions {
  return {
    label: identifier(name),
    syntax: "generic",
    numberFormat: "hex",
    bytesPerLine: 16,
    uppercase: true,
    includeSize: true,
    includeComments: true,
    startAddress: from.baseAddress ?? 0,
  };
}

/*
 * The addressed formats start where the document says its bytes go: a file
 * imported from C000 was written back out at 0000. A document that says
 * nothing starts at 0, as every document did.
 */
export const defaultIntelHexOptions = (from: RomLoadAddresses = {}): IntelHexOptions => ({ startAddress: from.baseAddress ?? 0, bytesPerLine: 16 });

/** No format: until one is chosen, the writer takes the smallest whose addresses reach the data's last byte. */
export const defaultSRecordOptions = (from: RomLoadAddresses = {}): SRecordOptions => ({
  startAddress: from.baseAddress ?? 0,
  bytesPerLine: 16,
  ...(from.header && { header: from.header }),
});

/** The S-Record format an export of `length` bytes is written in: the one chosen, or the data's own. */
export const sRecordFormatOf = (options: SRecordOptions, length: number) => options.format ?? sRecordFormatFor(length, options.startAddress);

/** The highest start address an export takes: 32 bits, the most any of the formats can say. */
export const MAX_START_ADDRESS = 0xffffffff;

/** What is wrong with a start address typed in hex, or null when it is one. */
export function startAddressProblem(text: string): string | null {
  if (text.trim() === "") return "Enter a start address.";
  const address = parseOffset(text, "hex");
  if (address === null) return "Start address must be a hex number (0-9, A-F).";
  if (address > MAX_START_ADDRESS) return "Start address must be at most FFFFFFFF.";
  return null;
}

/** Why these settings cannot build a file of `data`, or null when they can. */
export function exportProblem(data: Uint8Array, settings: ExportSettings): string | null {
  if (settings.format !== "s-record") return null;
  return sRecordRangeProblem(data.length, settings.sRecord.startAddress ?? 0, sRecordFormatOf(settings.sRecord, data.length));
}

/**
 * A name without the extension an export adds. Only those are cut: whatever
 * else follows a dot is part of the name, as in "kernal.901227-03", and
 * cutting at the last dot took a ROM's part number off it.
 */
export const stripExportExtension = (name: string) => name.replace(/\.(bin|rom|hex|ihex|srec|s19|s28|s37|h|c|asm|s|inc)$/i, "");

/** The file name the page starts from: the document's name without an export's extension. */
export const suggestedFilename = stripExportExtension;

/** The file name after choosing a format: any export extension swapped for the format's first. */
export function withFormatExtension(filename: string, format: ExportFormat): string {
  return stripExportExtension(filename) + (EXPORT_FORMATS.find((info) => info.id === format)?.extensions[0] ?? ".bin");
}

/** The file Export builds; `fileName` is given without its extension, which the format adds. */
export function exportDocument(data: Uint8Array, settings: ExportSettings, fileName = stripExportExtension(settings.filename)): ExportResult {
  return exportBinary(data, {
    format: settings.format,
    fileName,
    cArray: settings.cArray,
    assembly: settings.assembly,
    intelHex: settings.intelHex,
    sRecord: settings.sRecord,
  });
}

/** What the preview shows: a text format's first 30 lines, or a binary's first 256 bytes in hex. */
export function exportPreview(result: ExportResult): { lines: string[]; hasMore: boolean; totalLines: number } {
  if (result.isText && typeof result.data === "string") {
    const all = result.data.split("\n");
    return { lines: all.slice(0, 30), hasMore: all.length > 30, totalLines: all.length };
  }
  if (result.data instanceof Uint8Array) {
    const bytes = result.data.slice(0, 256);
    const lines: string[] = [];
    for (let i = 0; i < bytes.length; i += 16) {
      const hex = Array.from(bytes.slice(i, Math.min(i + 16, bytes.length)))
        .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
        .join(" ");
      lines.push(`${i.toString(16).padStart(4, "0").toUpperCase()}: ${hex}`);
    }
    return { lines, hasMore: result.data.length > 256, totalLines: Math.ceil(result.data.length / 16) };
  }
  return { lines: [], hasMore: false, totalLines: 0 };
}
