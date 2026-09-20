/**
 * Catalog schema validation.
 *
 * Runs in tests over the full generated catalog; the rules encode the
 * invariants the schema cannot express in types alone:
 * - slugs are well-formed and unique
 * - a pinout is absent or exactly pinCount long (no partial pinouts)
 * - every content section that is present carries provenance
 * - confirmed provenance is dated (YYYY-MM-DD)
 * - slugged replacement references resolve
 * - datasheet links are https
 *
 * @module resources/catalog/lib/validate
 */

import type { ComponentEntry, ProvenanceSection } from "./types";
import { findSlugCollisions, isValidSlug } from "./slug";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Which provenance section covers a given entry field. */
const SECTION_OF_FIELD: Array<[keyof ComponentEntry, ProvenanceSection]> = [
  ["description", "description"],
  ["pinout", "pinout"],
  ["howItWorks", "howItWorks"],
  ["functionTable", "functionTable"],
  ["specs", "specs"],
  ["replacements", "replacements"],
  ["datasheets", "datasheets"],
  ["citations", "citations"],
];

function isPresent(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "string") return value.trim().length > 0;
  return true;
}

/**
 * Validate one entry. Returns human-readable problems, empty when sound.
 */
export function validateEntry(entry: ComponentEntry): string[] {
  const problems: string[] = [];
  const where = entry.slug || entry.id;

  if (!isValidSlug(entry.slug)) {
    problems.push(`${where}: slug ${JSON.stringify(entry.slug)} is not URL-safe`);
  }

  if (!entry.description?.trim()) {
    problems.push(`${where}: description is empty`);
  }

  if (entry.partNumbers.length === 0) {
    problems.push(`${where}: no part numbers`);
  }

  if (entry.pinout !== undefined) {
    if (!entry.pinCount) {
      problems.push(`${where}: pinout present but pinCount missing`);
    } else if (entry.pinout.length !== entry.pinCount) {
      problems.push(`${where}: pinout has ${entry.pinout.length} names for ${entry.pinCount} pins`);
    }
  }

  for (const [field, section] of SECTION_OF_FIELD) {
    const provenance = entry.provenance[section];
    if (isPresent(entry[field])) {
      if (!provenance) {
        problems.push(`${where}: section "${section}" has content but no provenance`);
      } else if (provenance.status === "confirmed" && !ISO_DATE.test(provenance.date)) {
        problems.push(`${where}: section "${section}" confirmed without a YYYY-MM-DD date`);
      } else if (provenance.status === "unconfirmed" && !provenance.source.trim()) {
        problems.push(`${where}: section "${section}" unconfirmed without a source`);
      }
    }
  }

  for (const link of entry.datasheets) {
    if (!link.url.startsWith("https://")) {
      problems.push(`${where}: datasheet link is not https: ${link.url}`);
    }
  }

  return problems;
}

/**
 * Validate the whole catalog: per-entry rules plus cross-entry uniqueness
 * and replacement resolution.
 */
export function validateCatalog(entries: readonly ComponentEntry[]): string[] {
  const problems: string[] = [];

  for (const entry of entries) {
    problems.push(...validateEntry(entry));
  }

  for (const slug of findSlugCollisions(entries.map((e) => e.slug))) {
    problems.push(`slug "${slug}" is used by more than one entry`);
  }

  const slugs = new Set(entries.map((e) => e.slug));
  for (const entry of entries) {
    for (const replacement of entry.replacements) {
      if (replacement.slug && !slugs.has(replacement.slug)) {
        problems.push(`${entry.slug}: replacement "${replacement.part}" references unknown slug "${replacement.slug}"`);
      }
    }
  }

  return problems;
}
