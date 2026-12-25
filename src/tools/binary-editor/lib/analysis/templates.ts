/**
 * The built-in ROM templates: known layouts of a file, as named regions.
 *
 * A template with magic bytes is known by them. One without says only how
 * large its regions come to and what the file may be called, so it is a
 * guess: offered, and never applied without being asked for.
 *
 * @module tools/binary-editor/lib/analysis/templates
 */

import type { RomLoadAddresses } from "@/core/lib/rom/handoff";
import builtinRomTemplates from "@/tools/binary-editor/lib/data/builtinRomTemplates.json";
import { createDocumentFromFile, createRegion, type BinaryDocument, type Region, type RomTemplate } from "@/tools/binary-editor/lib/types";

/** The templates the data file holds. Its region types are text there; a test holds them to the ones there are. */
export const ROM_TEMPLATES: readonly RomTemplate[] = builtinRomTemplates as RomTemplate[];

/** A template that fits a file. */
export interface TemplateFit {
  template: RomTemplate;
  /** True when the file's own bytes say so; false for a guess by its size and name. */
  identified: boolean;
}

const extensionOf = (fileName: string) => {
  const dot = fileName.lastIndexOf(".");
  return dot < 0 ? "" : fileName.slice(dot).toLowerCase();
};

/** How many bytes a template lays out: where its last region ends. */
const extentOf = (template: RomTemplate) => Math.max(...template.regions.map((region) => region.offset + region.size));

/** The templates that fit `data`: by their magic bytes, or else by the size they lay out and the file's extension. */
export function fittingTemplates(data: Uint8Array, fileName: string): TemplateFit[] {
  const extension = extensionOf(fileName);
  return ROM_TEMPLATES.flatMap((template): TemplateFit[] => {
    if (template.magic) {
      const { offset, bytes } = template.magic;
      return bytes.every((byte, index) => data[offset + index] === byte) ? [{ template, identified: true }] : [];
    }
    return data.length === extentOf(template) && template.extensions.includes(extension) ? [{ template, identified: false }] : [];
  });
}

const regionIdPrefix = (template: RomTemplate) => `template:${template.id}:`;

/**
 * A template's regions over `dataLength` bytes: one that runs past the end
 * stops there, one that starts past it is left out. Their ids say which
 * template they are from, so the same template gives the same regions twice.
 */
export function templateRegions(template: RomTemplate, dataLength: number): Region[] {
  return template.regions.flatMap((definition, index) => {
    if (definition.offset >= dataLength) return [];
    const end = Math.min(definition.offset + definition.size, dataLength) - 1;
    const region = { ...createRegion(definition.name, definition.offset, end, definition.type, definition.color), id: `${regionIdPrefix(template)}${index}` };
    return [definition.description ? { ...region, description: definition.description } : region];
  });
}

/** Whether these regions are ones `template` laid out. */
export const isTemplateApplied = (template: RomTemplate, regions: readonly Region[]) => regions.some((region) => region.id.startsWith(regionIdPrefix(template)));

/** The regions of the one template the bytes themselves identify; none when no template does, or more than one. */
export function identifiedRegions(data: Uint8Array): Region[] {
  const identified = fittingTemplates(data, "").filter((fit) => fit.identified);
  return identified.length === 1 ? templateRegions(identified[0]!.template, data.length) : [];
}

/** The document for a file being opened, with the regions its bytes identify. */
export function documentFromOpenedFile(file: File, data: Uint8Array, addresses?: RomLoadAddresses): BinaryDocument {
  return { ...createDocumentFromFile(file, data, addresses), regions: identifiedRegions(data) };
}
