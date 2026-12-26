/**
 * What the ROM Export wizard's last step shows of the file before it is
 * saved.
 *
 * The preview is made from the file `buildRomExport` builds, the one Download
 * saves, so the two cannot differ: a preview drawn by code of its own would
 * be a second opinion on what the options mean.
 *
 * @module tools/character-editor/lib/export/romExportPreview
 */

import { unzipSync } from "fflate";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { buildRomExport, isZippedSplit, romExportProblem, toRomEntries } from "@/tools/character-editor/lib/export/buildRomExport";
import { formatByteSize } from "@/tools/character-editor/lib/export/multi";
import { calculateBlocksByMode } from "@/tools/character-editor/lib/export/multiPreview";
import { getRomColor, type FormatOptions, type PreviewData, type WizardRomEntry } from "@/tools/character-editor/lib/export/wizardTypes";

/** How many of a binary's bytes the preview shows: sixteen rows of sixteen. */
export const PREVIEW_HEX_BYTES = 256;

const hex = (value: number, digits: number) => value.toString(16).toUpperCase().padStart(digits, "0");

/** The first `limit` bytes as a hex dump: sixteen to a row, each row led by its offset. */
export function hexDumpHead(bytes: Uint8Array, limit = PREVIEW_HEX_BYTES): string {
  const end = Math.min(bytes.length, limit);
  const rows: string[] = [];
  for (let offset = 0; offset < end; offset += 16) {
    const row = Array.from(bytes.subarray(offset, Math.min(offset + 16, end)), (byte) => hex(byte, 2));
    rows.push(`${hex(offset, 4)}: ${row.join(" ")}`);
  }
  return rows.join("\n");
}

/**
 * The file Download would save under `filename`, as the last step shows it,
 * or null for a format the step has no preview of.
 *
 * - A binary: its first bytes as a hex dump, with its size.
 * - A zip: its files, a line each, by the names they are saved under.
 *
 * @throws what `buildRomExport` throws: a layout that cannot be built says why.
 */
export async function buildRomExportPreview(
  roms: readonly WizardRomEntry[],
  loaded: ReadonlyMap<string, CharacterSet>,
  formatOptions: FormatOptions,
  filename: string,
): Promise<PreviewData | null> {
  const built = await buildRomExport(roms, loaded, formatOptions, filename);
  if (built.filename.endsWith(".zip")) {
    const files = Object.entries(unzipSync(new Uint8Array(await built.blob.arrayBuffer())));
    return { type: "files", content: files.map(([name, data]) => `${name}  ${formatByteSize(data.length)}`).join("\n"), meta: { fileCount: files.length } };
  }
  if (formatOptions.format === "binary") {
    const bytes = new Uint8Array(await built.blob.arrayBuffer());
    return { type: "hex", content: hexDumpHead(bytes), meta: { totalSize: bytes.length } };
  }
  return null;
}

/** One run of a binary: a ROM, or what a layout puts around it. */
export interface AddressMapRow {
  label: string;
  /** The first byte's offset in the file. */
  start: number;
  /** The last byte's offset in the file. */
  end: number;
  size: number;
  /** Filler, padding or an empty slot: not a ROM's bytes. */
  filler: boolean;
  /** The ROM's colour in the wizard's lists, or the layout's own for what is not a ROM. */
  color: string;
}

/**
 * Where each ROM, and each run of filler, lies in the binary these options
 * build. Null where there is no one binary to map: another format, a split
 * ROM saved as a zip of its sections, or a layout that cannot be built.
 */
export function addressMap(roms: readonly WizardRomEntry[], loaded: ReadonlyMap<string, CharacterSet>, formatOptions: FormatOptions): AddressMapRow[] | null {
  if (formatOptions.format !== "binary" || isZippedSplit(formatOptions) || romExportProblem(roms, loaded, formatOptions)) return null;
  return calculateBlocksByMode(toRomEntries(roms, loaded), formatOptions.layoutOptions).map((block) => {
    const rom = block.isFiller ? undefined : roms[block.romIndex];
    return {
      label: block.label,
      start: block.startAddress,
      end: block.endAddress - 1,
      size: block.size,
      filler: block.isFiller,
      color: rom ? getRomColor(rom.colorIndex).value : block.color,
    };
  });
}
