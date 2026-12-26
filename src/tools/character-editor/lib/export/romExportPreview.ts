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
import { buildRomExport, isZippedSplit, romExportProblem, sheetOptionsFor, toRomEntries } from "@/tools/character-editor/lib/export/buildRomExport";
import { exportToReferenceSheet } from "@/tools/character-editor/lib/export/referenceSheet";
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

/** How many of a text file's lines the preview shows. */
export const PREVIEW_TEXT_LINES = 40;
/** The most characters of a text file the preview shows: JSON may be written on one line. */
export const PREVIEW_TEXT_CHARACTERS = 8000;

/** The start of a text file: its first lines, how many lines it has, and whether that is all of it. */
export function textHead(text: string): { head: string; lineCount: number; whole: boolean } {
  const lines = text.split("\n");
  // A line break at the end closes the last line; it does not open another.
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  const body = lines.join("\n");
  const head = lines.slice(0, PREVIEW_TEXT_LINES).join("\n").slice(0, PREVIEW_TEXT_CHARACTERS);
  return { head, lineCount: lines.length, whole: head.length === body.length };
}

/**
 * The file Download would save under `filename`, as the last step shows it.
 *
 * - A binary: its first bytes as a hex dump, with its size.
 * - Source code and JSON: their first lines, with how many there are.
 * - A PNG, and a reference sheet saved as one: the picture.
 * - A PDF: its first page as it is drawn, with how many pages there are.
 * - A zip: its files, a line each, by the names they are saved under.
 *
 * @throws what `buildRomExport` throws: a layout that cannot be built says why.
 */
export async function buildRomExportPreview(
  roms: readonly WizardRomEntry[],
  loaded: ReadonlyMap<string, CharacterSet>,
  formatOptions: FormatOptions,
  filename: string,
): Promise<PreviewData> {
  // A PDF is not a picture a page can show. Its pages are: each is a sheet,
  // drawn by the routine that draws a sheet saved as a PNG, so the first is
  // drawn as a PNG and the PDF itself is not built.
  if (formatOptions.format === "reference-sheet" && formatOptions.referenceSheetOptions.outputFormat === "pdf") {
    const characterSets = roms.flatMap((rom) => loaded.get(rom.id) ?? []);
    const first = characterSets[0];
    if (!first) throw new Error("No character sets loaded");
    const page = await exportToReferenceSheet(first.characters, first.config, sheetOptionsFor(first, formatOptions, characterSets.length > 1));
    return { type: "image", content: page, meta: { pageCount: characterSets.length } };
  }

  const built = await buildRomExport(roms, loaded, formatOptions, filename);
  if (built.filename.endsWith(".zip")) {
    const files = Object.entries(unzipSync(new Uint8Array(await built.blob.arrayBuffer())));
    return { type: "files", content: files.map(([name, data]) => `${name}  ${formatByteSize(data.length)}`).join("\n"), meta: { fileCount: files.length } };
  }
  switch (formatOptions.format) {
    case "binary":
    case "psf": {
      const bytes = new Uint8Array(await built.blob.arrayBuffer());
      return { type: "hex", content: hexDumpHead(bytes), meta: { totalSize: bytes.length } };
    }
    case "source-code":
    case "bdf":
    case "json": {
      const text = await built.blob.text();
      const { head, lineCount } = textHead(text);
      return { type: formatOptions.format === "json" ? "json" : "code", content: head, meta: { lineCount, totalSize: text.length } };
    }
    case "png":
    case "reference-sheet":
      return { type: "image", content: built.blob };
  }
}

/** One run of a binary: a ROM, or what a layout puts around it. */
export interface AddressMapRow {
  label: string;
  /** The first byte's address: its offset in the file, from the layout's base address where it has one. */
  start: number;
  /** The last byte's address. */
  end: number;
  size: number;
  /** Filler, padding or an empty slot: not a ROM's bytes. */
  filler: boolean;
  /** The ROM's colour in the wizard's lists, or the layout's own for what is not a ROM. */
  color: string;
}

/**
 * Where each ROM, and each run of filler, lies in the binary these options
 * build, counted from the layout's base address. Null where there is no one
 * binary to map: another format, a split
 * ROM saved as a zip of its sections, or a layout that cannot be built.
 */
export function addressMap(roms: readonly WizardRomEntry[], loaded: ReadonlyMap<string, CharacterSet>, formatOptions: FormatOptions): AddressMapRow[] | null {
  if (formatOptions.format !== "binary" || isZippedSplit(formatOptions) || romExportProblem(roms, loaded, formatOptions)) return null;
  const layout = formatOptions.layoutOptions;
  // Where the image starts in the machine's memory. It is for display, as the
  // options say: it moves the map's addresses and no byte of the file.
  const base = "baseAddress" in layout ? (layout.baseAddress ?? 0) : 0;
  return calculateBlocksByMode(toRomEntries(roms, loaded), layout).map((block) => {
    const rom = block.isFiller ? undefined : roms[block.romIndex];
    return {
      label: block.label,
      start: base + block.startAddress,
      end: base + block.endAddress - 1,
      size: block.size,
      filler: block.isFiller,
      color: rom ? getRomColor(rom.colorIndex).value : block.color,
    };
  });
}
