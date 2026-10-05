/**
 * The ROM Export wizard's output: the file its Download button saves, built
 * from the ROMs in their order, the chosen format's options and the filename.
 *
 * The wizard and its agent tools both build through here, so what an agent
 * receives is the file the user would download.
 *
 * @module tools/character-editor/lib/exports/buildRomExport
 */

import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { exportToJson, exportMultipleToJson, createJsonBlob } from "@/tools/character-editor/lib/exports/jsonExport";
import type { MultiBinaryOptions, RomEntry } from "@/tools/character-editor/lib/exports/multi";
import { generateBinaryByMode } from "@/tools/character-editor/lib/exports/multiModes";
import { exportToPng } from "@/tools/character-editor/lib/exports/png";
import { exportToCombinedPng, exportToPngZip } from "@/tools/character-editor/lib/exports/pngMulti";
import { exportToReferenceSheet, exportToReferenceSheetPdf } from "@/tools/character-editor/lib/exports/referenceSheet";
import { exportToMultiPagePdf, exportToReferenceSheetZip } from "@/tools/character-editor/lib/exports/referenceSheetMulti";
import {
  createSourceCodeBlob,
  exportToCombinedAssembly,
  exportToCombinedCHeader,
  exportToSourceCodeZip,
} from "@/tools/character-editor/lib/exports/sourceCodeMulti";
import type { FormatOptions, SourceCodeFormatOptions, WizardRomEntry } from "@/tools/character-editor/lib/exports/wizardTypes";

/** The wizard's ROMs as the multi-ROM layouts take them, each with its own colour. */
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
    };
  });
}

/** The combined C header or assembly the source-code format produces, and Copy copies. */
export function sourceCodeText(characterSets: CharacterSet[], options: SourceCodeFormatOptions): string {
  return options.language === "c-header" ? exportToCombinedCHeader(characterSets, options) : exportToCombinedAssembly(characterSets, options);
}

/** `name` ending in `ext`, any of the `replaced` extensions it had swapped for it. */
function withExtension(name: string, ext: string, replaced?: RegExp): string {
  if (name.endsWith(ext)) return name;
  return (replaced ? name.replace(replaced, "") : name) + ext;
}

/** The file the wizard's Download saves, and the name it saves it under. */
export async function buildRomExport(
  roms: readonly WizardRomEntry[],
  loaded: ReadonlyMap<string, CharacterSet>,
  formatOptions: FormatOptions,
  filename: string,
): Promise<{ blob: Blob; filename: string }> {
  const characterSets = roms.map((rom) => loaded.get(rom.id)).filter((cs): cs is CharacterSet => cs !== undefined);
  if (characterSets.length === 0) throw new Error("No character sets loaded");
  const multi = roms.length > 1;

  switch (formatOptions.format) {
    case "binary": {
      const binaryOptions: MultiBinaryOptions = { padding: formatOptions.padding, bitDirection: formatOptions.bitDirection, byteOrder: formatOptions.byteOrder };
      const binary = generateBinaryByMode(toRomEntries(roms, loaded), binaryOptions, formatOptions.layoutOptions);
      return { blob: new Blob([new Uint8Array(binary)], { type: "application/octet-stream" }), filename: withExtension(filename, ".bin") };
    }
    case "json": {
      const json = multi ? exportMultipleToJson(characterSets, formatOptions) : exportToJson(characterSets[0], formatOptions);
      return { blob: createJsonBlob(json), filename: withExtension(filename, ".json") };
    }
    case "source-code": {
      if (multi && formatOptions.multiRomOutput === "separate-zip") {
        return { blob: await exportToSourceCodeZip(characterSets, formatOptions), filename: withExtension(filename, ".zip", /\.(h|asm)$/) };
      }
      const header = formatOptions.language === "c-header";
      return { blob: createSourceCodeBlob(sourceCodeText(characterSets, formatOptions), header), filename: withExtension(filename, header ? ".h" : ".asm", /\.(h|asm)$/) };
    }
    case "png": {
      if (multi && formatOptions.multiRomOutput === "separate-zip") {
        return { blob: await exportToPngZip(characterSets, formatOptions), filename: withExtension(filename, ".zip", /\.png$/) };
      }
      const blob = multi
        ? await exportToCombinedPng(characterSets, formatOptions)
        : await exportToPng(characterSets[0].characters, characterSets[0].config, formatOptions.pngOptions);
      return { blob, filename: withExtension(filename, ".png") };
    }
    case "reference-sheet": {
      const pdf = formatOptions.referenceSheetOptions.outputFormat === "pdf";
      if (multi) {
        return pdf
          ? { blob: await exportToMultiPagePdf(characterSets, formatOptions), filename: withExtension(filename, ".pdf", /\.(png|pdf)$/) }
          : { blob: await exportToReferenceSheetZip(characterSets, formatOptions), filename: withExtension(filename, ".zip", /\.(png|pdf)$/) };
      }
      const cs = characterSets[0];
      const sheetOptions = { ...formatOptions.referenceSheetOptions, title: formatOptions.referenceSheetOptions.title || cs.metadata.name };
      return pdf
        ? { blob: await exportToReferenceSheetPdf(cs.characters, cs.config, sheetOptions), filename: withExtension(filename, ".pdf", /\.(png|pdf)$/) }
        : { blob: await exportToReferenceSheet(cs.characters, cs.config, sheetOptions), filename: withExtension(filename, ".png", /\.(png|pdf)$/) };
    }
  }
}
