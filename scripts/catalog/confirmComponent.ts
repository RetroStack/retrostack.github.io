/**
 * Stamp a component catalog section as manually confirmed.
 *
 * Usage:
 *   npm run confirm:component -- <slug-or-id> [section]
 *
 * With no section, every populated section of the entry is confirmed.
 * Sections: description, pinout, howItWorks, functionTable, specs,
 * replacements, datasheets. The stamp is { confirmed, manual, today },
 * which the catalog UI shows and the generator preserves on regeneration.
 */
import {
  CATEGORY_EXPORTS,
  emitDataFile,
  listExistingCategories,
  readDataFile,
  refreshIndexFile,
} from "./catalogEmit";
import { PROVENANCE_SECTIONS, type ComponentEntry, type ProvenanceSection } from "@/resources/catalog/lib/types";
import { fail, runMain } from "../lib/cli";

const SCRIPT = "confirm:component";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function main() {
  const [target, sectionArg] = process.argv.slice(2);
  if (!target) {
    fail(SCRIPT, `Usage: npm run confirm:component -- <slug-or-id> [section]\nSections: ${PROVENANCE_SECTIONS.join(", ")}`);
  }
  if (sectionArg && !PROVENANCE_SECTIONS.includes(sectionArg as ProvenanceSection)) {
    fail(SCRIPT, `Unknown section "${sectionArg}". Sections: ${PROVENANCE_SECTIONS.join(", ")}`);
  }

  const categories = listExistingCategories();
  if (categories.length === 0) {
    fail(SCRIPT, "No generated data files found - run `npm run generate:catalog` first.");
  }

  for (const category of categories) {
    const entries = readDataFile<ComponentEntry>(category);
    const entry = entries.find((e) => e.slug === target || e.id.toLowerCase() === target.toLowerCase());
    if (!entry) continue;

    const sections = sectionArg
      ? [sectionArg as ProvenanceSection]
      : (Object.keys(entry.provenance) as ProvenanceSection[]);

    const stamped: string[] = [];
    for (const section of sections) {
      if (!entry.provenance[section]) {
        console.error(`${entry.slug}: section "${section}" has no content to confirm.`);
        continue;
      }
      entry.provenance[section] = { status: "confirmed", confirmedBy: "manual", date: today() };
      stamped.push(section);
    }

    if (stamped.length === 0) {
      fail(SCRIPT, `${entry.slug}: nothing stamped.`);
    }

    emitDataFile(category, entries);
    // The stamp flips CatalogIndexEntry.confirmed, so the card's "Unconfirmed"
    // badge goes stale unless the index is rebuilt alongside the data file.
    refreshIndexFile();
    console.log(`${entry.slug} (${CATEGORY_EXPORTS[category]}): confirmed ${stamped.join(", ")} on ${today()}.`);
    return;
  }

  fail(SCRIPT, `No catalog entry matches "${target}". Give an entry's slug, as in /resources/components/<slug>, or its id.`);
}

void runMain(SCRIPT, main);
