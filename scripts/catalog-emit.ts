/**
 * Shared emitter for the component catalog's generated data files.
 *
 * Both generate-component-catalog.ts and confirm-component.ts write data
 * files through this one formatter, so a confirmation run produces the same
 * bytes the generator would - only the provenance stamps differ. The array
 * literal is pure JSON, which is what lets confirm-component.ts read a data
 * file back with JSON.parse.
 */
import fs from "node:fs";
import path from "node:path";

export const DATA_DIR = path.join(process.cwd(), "src", "resources", "catalog", "lib", "data");

export const CATEGORY_EXPORTS: Record<string, string> = {
  logic: "LOGIC_COMPONENTS",
  rom: "ROM_COMPONENTS",
  sram: "SRAM_COMPONENTS",
  dram: "DRAM_COMPONENTS",
  cpu: "CPU_COMPONENTS",
  support: "SUPPORT_COMPONENTS",
};

export function dataFilePath(category: string): string {
  return path.join(DATA_DIR, `${category}.ts`);
}

export function emitDataFile(category: string, entries: unknown[]): void {
  const exportName = CATEGORY_EXPORTS[category];
  if (!exportName) throw new Error(`Unknown catalog category: ${category}`);

  const body = JSON.stringify(entries, null, 2);
  const content = `/**
 * GENERATED FILE - do not edit by hand.
 *
 * Seeded by scripts/generate-component-catalog.ts from
 * research/WebGAL/lists/unified_ic_catalog.json; provenance confirmations
 * are stamped by scripts/confirm-component.ts. Regenerating overwrites
 * everything except sections whose provenance an operator confirmed.
 */
import type { ComponentEntry } from "@/resources/catalog/lib/types";

export const ${exportName}: ComponentEntry[] = ${body};
`;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(dataFilePath(category), content);
}

/**
 * Read a generated data file's entry array back out.
 */
export function readDataFile<T = unknown>(category: string): T[] {
  const file = dataFilePath(category);
  const text = fs.readFileSync(file, "utf8");
  const start = text.indexOf("= [");
  const end = text.lastIndexOf("];");
  if (start === -1 || end === -1) {
    throw new Error(`${file} does not look like a generated catalog data file`);
  }
  return JSON.parse(text.slice(start + 2, end + 1));
}

export function listExistingCategories(): string[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.endsWith(".ts"))
    .map((f) => f.replace(/\.ts$/, ""))
    .filter((c) => c in CATEGORY_EXPORTS);
}
