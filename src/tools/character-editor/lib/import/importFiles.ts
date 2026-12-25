/**
 * What each Character ROM Editor importer does with the file it is given:
 * checks it, reads it, and works out the settings and name it starts from.
 *
 * The importer pages and their agent tools both read files through here.
 *
 * @module tools/character-editor/lib/import/importFiles
 */

import { getBdfCodeRange, getSuggestedBdfDimensions, isValidBdfFile, parseBdfFont, type BdfFont, type BdfImportOptions } from "@/tools/character-editor/lib/import/bdfImport";
import { getSupportedFontExtensions, isValidFontFile } from "@/tools/character-editor/lib/import/fontImportUtils";
import { getSupportedImageExtensions, gridFitsImage, isValidImageFile, loadImageData, readImportOptionsFromPng, type ImageImportOptions } from "@/tools/character-editor/lib/import/imageImport";
import { isValidPsfFile, parsePsfFont, type PsfFont, type PsfImportOptions } from "@/tools/character-editor/lib/import/psfImport";
import type { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { inflateCapped, InflateLimitError } from "@/core/lib/inflateCapped";
import { DEFAULT_BYTE_LAYOUT } from "@/core/lib/rom/types";
import { fileTooLargeMessage } from "@/core/lib/utils/formatting";

export const MAX_FONT_FILE_SIZE = 5 * 1024 * 1024;
const FONT_FILE_TOO_LARGE = fileTooLargeMessage(MAX_FONT_FILE_SIZE);
export const MAX_IMAGE_FILE_SIZE = 10 * 1024 * 1024;
/** The largest ROM dump the binary importer reads. A character ROM is kilobytes. */
export const MAX_BINARY_FILE_SIZE = 1024 * 1024;

/** A file's name without its extension, which an importer offers as the set's name. */
export const fileBaseName = (name: string, extension: RegExp = /\.[^/.]+$/) => name.replace(extension, "");

/**
 * How many bytes at the start of a ROM file are not the ROM, going by its
 * name: a .64c or a .prg starts with the two bytes of the address it loads
 * at. Read as ROM they shift every character by two rows.
 */
export const suggestedSkipBytes = (fileName: string): number => (/\.(64c|prg)$/i.test(fileName) ? 2 : 0);

/** `bytes` without its first `skip`, which is what the binary importer parses. */
export const skipLeadingBytes = (bytes: ArrayBuffer, skip: number): ArrayBuffer => (skip > 0 ? bytes.slice(Math.min(skip, bytes.byteLength)) : bytes);

/** The sample ROMs the binary importer offers. */
export const EXAMPLE_FILES = [
  {
    name: "Cyber",
    description: "128 characters, 8x8 pixels",
    path: "/examples/cyber-8x8-128.bin",
    suggestedName: "Cyber",
    suggestedDescription: "Cyber-style character set",
    suggestedWidth: 8,
    suggestedHeight: 8,
    characterCount: 128,
  },
] as const;

export type ExampleFile = (typeof EXAMPLE_FILES)[number];

/** A sample ROM's bytes. */
export async function fetchExample(example: ExampleFile): Promise<ArrayBuffer> {
  const response = await fetch(example.path);
  // By its status: the status text is empty over HTTP/2, and the message ended after a colon.
  if (!response.ok) throw new Error(`Could not load the example file (HTTP ${response.status}).`);
  return response.arrayBuffer();
}

/** A BDF font, the settings it suggests, and the family name from its XLFD name. */
export async function readBdfFile(file: File): Promise<{ font: BdfFont; options: Pick<BdfImportOptions, "charWidth" | "charHeight" | "startCode" | "endCode">; name: string }> {
  if (!isValidBdfFile(file)) throw new Error("Please select a valid BDF font file (.bdf)");
  if (file.size > MAX_FONT_FILE_SIZE) throw new Error(FONT_FILE_TOO_LARGE);
  const font = parseBdfFont(await file.text());
  if (font.glyphs.size === 0) throw new Error("No glyphs found in BDF file");
  const suggested = getSuggestedBdfDimensions(font);
  const range = getBdfCodeRange(font);
  let name: string;
  if (font.name) {
    const parts = font.name.split("-");
    const familyName = parts.length > 2 ? parts[2]! : font.name;
    name = familyName.charAt(0).toUpperCase() + familyName.slice(1);
  } else {
    name = fileBaseName(file.name, /\.bdf$/i);
  }
  return { font, options: { charWidth: suggested.width, charHeight: suggested.height, startCode: range.min, endCode: Math.min(range.max, 255) }, name };
}

/** What the PSF importer says of a file it does not take by its name. */
export const PSF_FILE_REFUSED = "Please select a valid PSF font file (.psf, .psfu or .psf.gz)";

/**
 * A PSF font's bytes, out of the gzip that Linux ships its console fonts in.
 * It goes by the bytes, which start 1f 8b when packed. What it unpacks to is
 * held to the size a font file may have: a packed size says nothing of it.
 */
function unpackedPsf(bytes: Uint8Array<ArrayBuffer>): ArrayBuffer {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer;
  try {
    const unpacked = inflateCapped(bytes, { format: "gzip", maxBytes: MAX_FONT_FILE_SIZE });
    return new Uint8Array(unpacked).buffer;
  } catch (error) {
    throw new Error(error instanceof InflateLimitError ? FONT_FILE_TOO_LARGE : "This gzipped PSF font is damaged and could not be unpacked.");
  }
}

/** A PSF font, the settings it suggests, and its file name. */
export async function readPsfFile(file: File): Promise<{ font: PsfFont; options: Pick<PsfImportOptions, "targetWidth" | "targetHeight" | "endGlyph">; name: string }> {
  if (!isValidPsfFile(file)) throw new Error(PSF_FILE_REFUSED);
  if (file.size > MAX_FONT_FILE_SIZE) throw new Error(FONT_FILE_TOO_LARGE);
  const font = parsePsfFont(unpackedPsf(new Uint8Array(await file.arrayBuffer())));
  if (font.glyphs.length === 0) throw new Error("No glyphs found in PSF file");
  return {
    font,
    options: { targetWidth: font.header.width, targetHeight: font.header.height, endGlyph: Math.min(font.header.glyphCount - 1, 255) },
    name: fileBaseName(file.name, /\.(psf|psfu)(\.gz)?$/i),
  };
}

/** Why the font importer refuses a file, or null. */
export function fontFileProblem(file: File): string | null {
  if (!isValidFontFile(file)) return `Invalid file type. Please select a font file (${getSupportedFontExtensions()})`;
  if (file.size > MAX_FONT_FILE_SIZE) return FONT_FILE_TOO_LARGE;
  return null;
}

/** Why the image importer refuses a file, or null. */
export function imageFileProblem(file: File): string | null {
  if (!isValidImageFile(file)) return `Invalid file type. Please select an image file (${getSupportedImageExtensions()})`;
  if (file.size > MAX_IMAGE_FILE_SIZE) return fileTooLargeMessage(MAX_IMAGE_FILE_SIZE);
  return null;
}

/**
 * Why the binary importer refuses a file, or null. Its size only: a ROM dump
 * has no extension of its own, so a file of any name is taken.
 */
export function binaryFileProblem(file: File): string | null {
  return file.size > MAX_BINARY_FILE_SIZE ? fileTooLargeMessage(MAX_BINARY_FILE_SIZE) : null;
}

/**
 * An image's pixels, and the settings a PNG this tool exported carries (null
 * for any other image, which needs its grid set by hand).
 */
export async function readImageFile(file: File): Promise<{ imageData: ImageData; fromExport: ImageImportOptions | null; name: string }> {
  const imageData = await loadImageData(file);
  const written = await readImportOptionsFromPng(file);
  // Only when the image is the sheet those settings describe.
  const fromExport = written && gridFitsImage(written, imageData) ? written : null;
  return { imageData, fromExport, name: fileBaseName(file.name) };
}

/** The set the font importer makes: its glyphs drawn into cells of the chosen size. */
export const fontConfig = (options: { charWidth: number; charHeight: number }): CharacterSetConfig => ({
  width: options.charWidth,
  height: options.charHeight,
  ...DEFAULT_BYTE_LAYOUT,
});

/**
 * The set the image importer makes. `left`, matching all 117 built-in sets:
 * `right` is inert at 8 bits wide, where most sheets are, and wrong at 5x7 or
 * 6x8, which 50 of the built-ins are.
 */
export const imageConfig = (options: { charWidth: number; charHeight: number }): CharacterSetConfig => ({
  width: options.charWidth,
  height: options.charHeight,
  padding: "left",
  bitDirection: "msb",
});
