import type { PlacedSymbol, SchematicFile } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";

/** KiCad 6 files keep symbol instance data in the root; later versions in each symbol. */
const LEGACY_INSTANCES_BEFORE = 20221002;

export interface SheetInstance {
  /** KIID path: root uuid followed by each sheet symbol uuid ("/<root>/<sheet>…"). */
  path: string;
  /** Human-readable path as used in net names ("/", "/Video/Video Latch/"). */
  humanPath: string;
  name: string;
  file: string;
  page: string;
  depth: number;
  parentPath?: string;
  /** Uuid of the sheet symbol in the parent sheet. */
  sheetUuid?: string;
}

export interface HierarchyIssue {
  code: "missing-file" | "recursive-sheet";
  message: string;
}

/**
 * The most sheet instances a project may have. A file that is placed several
 * times is an instance each time, at every level, so a handful of small
 * files that each place the next twenty times are millions of instances, all
 * of them walked again for connectivity. The hosted projects have tens.
 */
export const MAX_SHEET_INSTANCES = 2000;

const naturalCompare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/**
 * Walks the sheet tree from the root file. Files are looked up by the `Sheetfile`
 * path relative to the project directory. Instances are returned in page order.
 */
export function buildSheetHierarchy(
  files: Map<string, SchematicFile>,
  rootFile: string,
): { instances: SheetInstance[]; issues: HierarchyIssue[] } {
  const root = files.get(rootFile);
  if (!root) throw new Error(`Root schematic ${rootFile} was not loaded`);
  const instances: SheetInstance[] = [];
  const issues: HierarchyIssue[] = [];
  const rootPath = `/${root.uuid}`;
  const rootPage = root.sheetInstances.find((i) => i.path === "/")?.page ?? "1";
  instances.push({ path: rootPath, humanPath: "/", name: "Root", file: rootFile, page: rootPage, depth: 0 });

  // KiCad 6 keeps every sheet's page in the root's sheet_instances, keyed by
  // the sheet's path without the root's uuid; later versions give each sheet
  // symbol its own. Only the root's own page ("/") was read from there, so
  // every other sheet of a KiCad 6 project had no page.
  const legacyPages = root.version < LEGACY_INSTANCES_BEFORE ? new Map(root.sheetInstances.map((i) => [i.path, i.page])) : undefined;
  const legacyPage = (path: string) => legacyPages?.get(`/${path.split("/").slice(2).join("/")}`);

  const visit = (parent: SheetInstance, chain: string[]) => {
    const schematic = files.get(parent.file);
    if (!schematic) return;
    for (const sheet of schematic.sheets) {
      // Counted here, whatever becomes of the placement: one of a missing or
      // a recursive file is no instance, but it is a line in the report, and
      // there can be as many of those.
      if (instances.length + issues.length > MAX_SHEET_INSTANCES) {
        throw new Error(`This project has more than ${MAX_SHEET_INSTANCES.toLocaleString("en-US")} sheet instances, which is more than the viewer reads.`);
      }
      const path = `${parent.path}/${sheet.uuid}`;
      const child: SheetInstance = {
        path,
        humanPath: `${parent.humanPath}${sheet.name}/`,
        name: sheet.name,
        file: sheet.file,
        page: sheet.instances.find((i) => i.path === parent.path)?.page ?? legacyPage(path) ?? "",
        depth: parent.depth + 1,
        parentPath: parent.path,
        sheetUuid: sheet.uuid,
      };
      if (chain.includes(sheet.file)) {
        issues.push({ code: "recursive-sheet", message: `Sheet ${child.humanPath} includes its own ancestor ${sheet.file}` });
        continue;
      }
      if (!files.has(sheet.file)) {
        issues.push({ code: "missing-file", message: `Sheet ${child.humanPath} refers to missing file ${sheet.file}` });
        continue;
      }
      instances.push(child);
      visit(child, [...chain, sheet.file]);
    }
  };
  visit(instances[0]!, [rootFile]);

  const ordered = [instances[0]!, ...instances.slice(1).sort((a, b) => naturalCompare(a.page, b.page) || a.path.localeCompare(b.path))];
  return { instances: ordered, issues };
}

/** The root's KiCad 6 `symbol_instances`, keyed as `resolveSymbolInstance` looks them up. */
export function legacyInstanceMap(root: SchematicFile): Map<string, { reference: string; unit: number }> | undefined {
  if (root.version >= LEGACY_INSTANCES_BEFORE || root.legacySymbolInstances.length === 0) return undefined;
  return new Map(root.legacySymbolInstances.map((i) => [i.path, { reference: i.reference, unit: i.unit }]));
}

export interface ResolvedSymbolInstance {
  reference: string;
  unit: number;
}

/**
 * Reference and unit of a placed symbol on one sheet instance. Symbols may carry
 * entries for other projects that reuse the file, so the full sheet path decides.
 * KiCad 6 files keep them in the root's `symbol_instances` (path without the root
 * uuid, ending in the symbol uuid).
 */
export function resolveSymbolInstance(
  symbol: PlacedSymbol,
  sheetPath: string,
  legacy?: Map<string, { reference: string; unit: number }>,
): ResolvedSymbolInstance {
  const match = symbol.instances.find((i) => i.path === sheetPath);
  if (match) return { reference: match.reference, unit: match.unit };
  if (legacy) {
    const withoutRoot = sheetPath.split("/").slice(2).join("/");
    const key = `${withoutRoot ? `/${withoutRoot}` : ""}/${symbol.uuid}`;
    const old = legacy.get(key);
    if (old) return old;
  }
  const reference = symbol.fields.find((f) => f.name === "Reference")?.value ?? "?";
  return { reference, unit: symbol.unit };
}
