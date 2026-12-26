/**
 * The ROM Export wizard's output: the file its Download button saves, built
 * from the ROMs in their order, the chosen format's options and the filename.
 *
 * The wizard and its agent tools both build through here, so what an agent
 * receives is the file the user would download.
 *
 * @module tools/character-editor/lib/export/buildRomExport
 */

import type { CharacterSet, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { exportToJson, exportMultipleToJson, createJsonBlob } from "@/tools/character-editor/lib/export/jsonExport";
import { generateSlotSizeOptions, type MultiBinaryOptions, type RomEntry } from "@/tools/character-editor/lib/export/multi";
import { generateBinaryByMode, splitSectionNames, splitSections } from "@/tools/character-editor/lib/export/multiModes";
import { getDefaultLayoutOptions, type LayoutMode, type LayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { validateLayoutOptions, validateRomCount } from "@/tools/character-editor/lib/export/multiValidation";
import { exportToPng } from "@/tools/character-editor/lib/export/png";
import { zipOfSetFiles } from "@/tools/character-editor/lib/export/zipEntries";
import { exportToCombinedPng, exportToPngZip } from "@/tools/character-editor/lib/export/pngMulti";
import { exportToReferenceSheet, exportToReferenceSheetPdf } from "@/tools/character-editor/lib/export/referenceSheet";
import { exportToMultiPagePdf, exportToReferenceSheetZip } from "@/tools/character-editor/lib/export/referenceSheetMulti";
import {
  createSourceCodeBlob,
  exportToCombinedAssembly,
  exportToCombinedCHeader,
  exportToSourceCodeZip,
} from "@/tools/character-editor/lib/export/sourceCodeMulti";
import type { ReferenceSheetOptions } from "@/tools/character-editor/lib/export/types";
import { WIZARD_FORMAT_INFO, type FormatOptions, type ReferenceSheetFormatOptions, type SourceCodeFormatOptions, type WizardRomEntry } from "@/tools/character-editor/lib/export/wizardTypes";
import { exportToBdf } from "@/tools/character-editor/lib/export/bdfExport";
import { exportToPsf2 } from "@/tools/character-editor/lib/export/psfExport";

/** The wizard's ROMs as the multi-ROM layouts take them, each with its own colour. */
/** The three settings that say how a row of pixels is laid into bytes. */
export type ByteLayout = Required<Pick<CharacterSetConfig, "padding" | "bitDirection" | "byteOrder">>;

/**
 * The byte layout an export starts from: the one its first ROM is stored
 * with. Without a ROM it is a new set's.
 */
export const byteLayoutOf = (config?: CharacterSetConfig): ByteLayout => ({
  padding: config?.padding ?? "right",
  bitDirection: config?.bitDirection ?? "msb",
  byteOrder: config?.byteOrder ?? "big",
});

/**
 * What to say when the ROMs of one export are stored with different byte
 * layouts, or null. One layout is written for all of them, so some come out
 * other than they are stored. A difference that shows in no byte is none:
 * padding where every row fills its bytes, byte order where a row is one byte.
 */
export function byteLayoutMismatch(configs: readonly CharacterSetConfig[]): string | null {
  const differ = (values: unknown[]) => new Set(values).size > 1;
  const padded = configs.filter((config) => config.width % 8 !== 0);
  const wide = configs.filter((config) => config.width > 8);
  const names = [
    differ(padded.map((config) => config.padding)) ? "padding" : null,
    differ(configs.map((config) => config.bitDirection)) ? "bit order" : null,
    differ(wide.map((config) => config.byteOrder ?? "big")) ? "byte order" : null,
  ].filter((name): name is string => name !== null);
  if (names.length === 0) return null;
  const listed = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `These ROMs are stored with different ${listed}. The export writes all of them with the layout chosen here.`;
}

export function toRomEntries(roms: readonly WizardRomEntry[], characterSets: ReadonlyMap<string, CharacterSet>): RomEntry[] {
  return roms.map((rom, index) => {
    const characterSet = characterSets.get(rom.id);
    return {
      id: rom.id,
      characterSetId: rom.id,
      name: rom.name,
      characters: characterSet?.characters ?? [],
      config: characterSet?.config ?? { width: 8, height: 8, padding: "right" as const, bitDirection: "msb" as const },
      size: rom.size,
      color: `hsl(${(index * 137.5) % 360}, 70%, 60%)`,
      ...(rom.bytes && { bytes: rom.bytes }),
    };
  });
}

/**
 * Why these ROMs cannot be built into the file the options ask for, or null.
 *
 * The one check the options step, Download and the agent's export share: the
 * step showed the reason and the other two built the file regardless, which
 * for a ROM larger than its slot threw from the byte copy or overwrote a
 * neighbour.
 *
 * A raw binary is bytes and no characters: only the binary format can be
 * made from it, and the format step does not offer it the others. A link
 * can still name one of them.
 */
export function romExportProblem(roms: readonly WizardRomEntry[], loaded: ReadonlyMap<string, CharacterSet>, formatOptions: FormatOptions): string | null {
  const format = WIZARD_FORMAT_INFO.find((info) => info.id === formatOptions.format);
  const raw = roms.find((rom) => rom.type === "raw-binary");
  if (raw && format?.requiresCharacterSet) {
    return `"${raw.name}" is a raw binary, and the ${format.name} format is made from character sets: choose Binary ROM, or take it out of the export`;
  }
  if (formatOptions.format !== "binary") return null;
  const entries = toRomEntries(roms, loaded);
  return validateRomCount(entries, formatOptions.layoutOptions.mode).error ?? validateLayoutOptions(entries, formatOptions.layoutOptions).error;
}

/**
 * The options a layout mode starts with for these ROMs.
 *
 * A mode's own defaults know nothing of the ROMs, and 2 KB slots cut off any
 * larger one: slots start at the smallest size the largest ROM fits, the first
 * the slot size list offers.
 */
export function defaultLayoutOptionsFor(mode: LayoutMode, roms: readonly RomEntry[]): LayoutOptions {
  const options = getDefaultLayoutOptions(mode, roms[0]?.size);
  if (options.mode !== "slot") return options;
  return { ...options, slotSize: generateSlotSizeOptions([...roms])[0]?.value ?? options.slotSize };
}

/** The combined C header or assembly the source-code format produces, and Copy copies. */
export function sourceCodeText(characterSets: CharacterSet[], options: SourceCodeFormatOptions): string {
  return options.language === "c-header" ? exportToCombinedCHeader(characterSets, options) : exportToCombinedAssembly(characterSets, options);
}

/** Whether these options save a split ROM's sections as a zip of one file each, and not as one binary. */
export function isZippedSplit(formatOptions: FormatOptions): boolean {
  return formatOptions.format === "binary" && formatOptions.layoutOptions.mode === "split" && formatOptions.layoutOptions.outputSeparateFiles === true;
}

/** `name` ending in `ext`, any of the `replaced` extensions it had swapped for it. */
function withExtension(name: string, ext: string, replaced?: RegExp): string {
  if (name.endsWith(ext)) return name;
  return (replaced ? name.replace(replaced, "") : name) + ext;
}

/**
 * The name Download saves the file under: `filename` with the extension of
 * what these options build of that many ROMs. The builder below, the last
 * step's "Will be saved as" and the name the wizard suggests all ask here.
 */
export function exportFilename(filename: string, formatOptions: FormatOptions, romCount: number): string {
  const multi = romCount > 1;
  switch (formatOptions.format) {
    case "binary":
      return isZippedSplit(formatOptions) ? withExtension(filename, ".zip", /\.(bin|zip)$/) : withExtension(filename, ".bin", /\.zip$/);
    case "json":
      return withExtension(filename, ".json");
    // A name may come with any extension its format can have, the zip's included: the
    // wizard suggests the name before the options that decide between them are chosen.
    case "source-code": {
      const zipped = multi && formatOptions.multiRomOutput === "separate-zip";
      return withExtension(filename, zipped ? ".zip" : formatOptions.language === "c-header" ? ".h" : ".asm", /\.(h|asm|zip)$/);
    }
    case "png":
      return withExtension(filename, multi && formatOptions.multiRomOutput === "separate-zip" ? ".zip" : ".png", /\.(png|zip)$/);
    case "reference-sheet": {
      // One PDF holds every ROM's sheet; PNG sheets of several are zipped.
      const pdf = formatOptions.referenceSheetOptions.outputFormat === "pdf";
      return withExtension(filename, pdf ? ".pdf" : multi ? ".zip" : ".png", /\.(png|pdf|zip)$/);
    }
    // A font file holds one font: several ROMs are a zip of one each.
    case "psf":
    case "bdf":
      return withExtension(filename, multi ? ".zip" : `.${formatOptions.format}`, /\.(psf|bdf|zip)$/);
  }
}

/**
 * The options one set's sheet is drawn with. It is titled with the set's
 * name, unless it is the one sheet of an export that was given a title.
 */
export function sheetOptionsFor(cs: CharacterSet, formatOptions: ReferenceSheetFormatOptions, multi: boolean): ReferenceSheetOptions {
  const { referenceSheetOptions } = formatOptions;
  return { ...referenceSheetOptions, title: (!multi && referenceSheetOptions.title) || cs.metadata.name };
}

/** The file the wizard's Download saves, and the name it saves it under. */
export async function buildRomExport(
  roms: readonly WizardRomEntry[],
  loaded: ReadonlyMap<string, CharacterSet>,
  formatOptions: FormatOptions,
  filename: string,
): Promise<{ blob: Blob; filename: string }> {
  const characterSets = roms.map((rom) => loaded.get(rom.id)).filter((cs): cs is CharacterSet => cs !== undefined);
  if (characterSets.length === 0 && !roms.some((rom) => rom.bytes)) throw new Error("No character sets loaded");
  const problem = romExportProblem(roms, loaded, formatOptions);
  if (problem) throw new Error(problem);
  const multi = roms.length > 1;
  const name = exportFilename(filename, formatOptions, roms.length);

  switch (formatOptions.format) {
    case "binary": {
      const binaryOptions: MultiBinaryOptions = { padding: formatOptions.padding, bitDirection: formatOptions.bitDirection, byteOrder: formatOptions.byteOrder };
      const layout = formatOptions.layoutOptions;
      if (layout.mode === "split" && layout.outputSeparateFiles) {
        // One file to a section, named after the export: what Split's "Download as separate files (ZIP)" asks for.
        const sections = splitSections(toRomEntries(roms, loaded), binaryOptions, layout);
        const names = splitSectionNames(layout);
        const stem = name.replace(/\.zip$/, "");
        const files = sections.map((section, index) => ({ setName: stem, suffix: `-${names[index]}.bin`, data: new Blob([new Uint8Array(section)]) }));
        return { blob: await zipOfSetFiles(files), filename: name };
      }
      const binary = generateBinaryByMode(toRomEntries(roms, loaded), binaryOptions, formatOptions.layoutOptions);
      return { blob: new Blob([new Uint8Array(binary)], { type: "application/octet-stream" }), filename: name };
    }
    case "json": {
      const json = multi ? exportMultipleToJson(characterSets, formatOptions) : exportToJson(characterSets[0], formatOptions);
      return { blob: createJsonBlob(json), filename: name };
    }
    case "source-code": {
      if (multi && formatOptions.multiRomOutput === "separate-zip") {
        return { blob: await exportToSourceCodeZip(characterSets, formatOptions), filename: name };
      }
      const header = formatOptions.language === "c-header";
      return { blob: createSourceCodeBlob(sourceCodeText(characterSets, formatOptions), header), filename: name };
    }
    case "png": {
      if (multi && formatOptions.multiRomOutput === "separate-zip") {
        return { blob: await exportToPngZip(characterSets, formatOptions), filename: name };
      }
      const blob = multi
        ? await exportToCombinedPng(characterSets, formatOptions)
        : await exportToPng(characterSets[0].characters, characterSets[0].config, formatOptions.pngOptions);
      return { blob, filename: name };
    }
    case "reference-sheet": {
      const pdf = formatOptions.referenceSheetOptions.outputFormat === "pdf";
      if (multi) {
        return pdf
          ? { blob: await exportToMultiPagePdf(characterSets, formatOptions), filename: name }
          : { blob: await exportToReferenceSheetZip(characterSets, formatOptions), filename: name };
      }
      const cs = characterSets[0];
      const sheetOptions = sheetOptionsFor(cs, formatOptions, false);
      return pdf
        ? { blob: await exportToReferenceSheetPdf(cs.characters, cs.config, sheetOptions), filename: name }
        : { blob: await exportToReferenceSheet(cs.characters, cs.config, sheetOptions), filename: name };
    }
    case "psf":
    case "bdf": {
      // Each set as a font of its own. A name given in the options is one font's: several are named after their sets.
      const fontOf = (cs: CharacterSet): Blob =>
        formatOptions.format === "psf"
          ? new Blob([new Uint8Array(exportToPsf2(cs.characters, cs.config, { unicodeTable: formatOptions.unicodeTable }))], { type: "application/octet-stream" })
          : new Blob([exportToBdf(cs.characters, cs.config, { fontName: (!multi && formatOptions.fontName) || cs.metadata.name })], { type: "text/plain" });
      if (!multi) return { blob: fontOf(characterSets[0]), filename: name };
      const files = characterSets.map((cs) => ({ setName: cs.metadata.name, suffix: `.${formatOptions.format}`, data: fontOf(cs) }));
      return { blob: await zipOfSetFiles(files), filename: name };
    }
  }
}
