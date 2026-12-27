import type { AnchorOrphan } from "@/tools/schematics/lib/annotations/resolveAnchors";
import type { Board } from "@/tools/schematics/lib/kicad/board/boardTypes";
import type { SchNet, SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import type { CrossRef, CrossRefIssue } from "@/tools/schematics/lib/kicad/crossref/crossref";
import type { KicadProject } from "@/tools/schematics/lib/kicad/project/parseKicadPro";
import type { LibSymbol, SchematicFile } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import type { HierarchyIssue, SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { DrawingSheet } from "@/tools/schematics/lib/kicad/wks/parseWks";

/** Bump when a change would make older viewers misread a bundle. */
export const BUNDLE_FORMAT_VERSION = 1;

/** Decimals kept: the schematic's 100 nm grid and the board's 1 nm grid. */
export const SCHEMATIC_PRECISION = 4;
export const BOARD_PRECISION = 6;

interface Header<K extends string> {
  formatVersion: typeof BUNDLE_FORMAT_VERSION;
  kind: K;
}

export type BundleSource =
  | {
      kind: "git";
      repository: string;
      commit: string;
      path: string;
      /** The licence the repository gives the design under, as an SPDX expression. Read it with `licenseText`. */
      license?: string;
    }
  | { kind: "directory"; name: string };

const LICENSE_ID = /^\(*[A-Za-z0-9.-]+\+?\)*$/;
const LICENSE_OPERATOR = /^(AND|OR|WITH)$/;

/**
 * A licence as a bundle may record one: an SPDX expression, which is
 * identifiers ("MIT", "CC-BY-SA-4.0", "GPL-2.0+") joined by AND, OR and WITH,
 * in brackets or not, 64 characters at most. Undefined for anything else.
 *
 * A bundle is a file, and what it calls its licence is shown beside the
 * design, printed and told to agents. Nothing but an expression gets there.
 */
export function licenseText(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return undefined;
  const words = value.split(" ");
  const expression = words.length % 2 === 1 && words.every((word, i) => (i % 2 === 1 ? LICENSE_OPERATOR : LICENSE_ID).test(word));
  return expression ? value : undefined;
}

export interface SourceFile {
  path: string;
  sha256: string;
  kind: "project" | "schematic" | "board" | "drawing-sheet";
  version?: number;
  generator?: string;
}

/** `project.json`: what was imported, from where, and how the files fit together. */
export interface ProjectFile extends Header<"project"> {
  id: string;
  name: string;
  source: BundleSource;
  files: SourceFile[];
  settings: KicadProject;
  drawingSheet: DrawingSheet;
  /** Each schematic file and the slug of its `sheets/<slug>.json`. */
  sheets: { file: string; slug: string }[];
  /** Sheet instances in page order. */
  instances: SheetInstance[];
  /** The board file, when the project has one. */
  board?: string;
  stats: Record<string, number>;
}

/** `lib-symbols.json`: library symbols of all sheets, identical copies merged. */
export interface LibSymbolsFile extends Header<"lib-symbols"> {
  symbols: Record<string, LibSymbol>;
}

/** `sheets/<slug>.json`: one schematic file; its library symbols point into lib-symbols.json. */
export interface SheetFile extends Header<"sheet">, Omit<SchematicFile, "libSymbols"> {
  libSymbols: Record<string, string>;
}

/** `netlist.json`: nets and, per sheet instance, the net of every item key. */
export interface NetlistFile extends Header<"netlist"> {
  nets: SchNet[];
  items: Record<string, Record<string, number>>;
  /** Per sheet instance: keys of items carrying a bus. */
  busItems: Record<string, string[]>;
}

/** `board.json`: the parsed board. */
export interface BoardFile extends Header<"board">, Board {
  file: string;
}

/** `crossref.json`: schematic nets against board nets. */
export interface CrossRefFile extends Header<"crossref"> {
  pads: Record<string, number>;
  schToPcb: number[][];
  pcbToSch: number[][];
  issues: CrossRefIssue[];
}

/** `import-report.json`: what the importer skipped or found wrong. */
export interface ImportReportFile extends Header<"import-report"> {
  warnings: string[];
  /** Per source file: tokens that were not imported, with counts. */
  skipped: Record<string, Record<string, number>>;
  hierarchy: HierarchyIssue[];
  crossref: CrossRefIssue[];
  /** The project's annotations checked against this import: anchors that no longer fit. */
  annotations?: { items: number; orphans: AnchorOrphan[] };
}

/** One project in `public/data/schematics/index.json`. */
export interface ProjectIndexEntry {
  id: string;
  name: string;
  title?: string;
  revision?: string;
  source: BundleSource;
  stats: Record<string, number>;
}

/** What a project is called: its title block's title, or the KiCad project's name where it has none. */
export function projectDisplayTitle(entry: Pick<ProjectIndexEntry, "title" | "name">): string {
  return entry.title || entry.name;
}

/** Whether a project came with a board: its import counted footprints. */
export function entryHasBoard(entry: Pick<ProjectIndexEntry, "stats"> | undefined): boolean {
  return (entry?.stats.footprints ?? 0) > 0;
}

/** `public/data/schematics/index.json`: the imported projects, by id. */
export interface ProjectIndexFile extends Header<"index"> {
  projects: ProjectIndexEntry[];
}

export type BundleFile = ProjectFile | LibSymbolsFile | SheetFile | NetlistFile | BoardFile | CrossRefFile | ImportReportFile | ProjectIndexFile;

/**
 * A bundle written in a format this viewer does not read. What to do about
 * it depends on where the bundle came from, which the caller knows and this
 * does not: every source was told "Re-import the project.", the projects the
 * site hosts among them, which nobody looking at one can re-import.
 */
export class BundleFormatError extends Error {
  override readonly name = "BundleFormatError";
}

/** Run `read`, and say what to do about a bundle in another format: `remedy`, after the refusal. */
export function withFormatRemedy<T>(remedy: string, read: () => T): T {
  try {
    return read();
  } catch (error) {
    throw error instanceof BundleFormatError ? new BundleFormatError(`${error.message} ${remedy}`) : error;
  }
}

/** Checks a loaded file's header; viewers refuse formats they do not know. */
export function checkBundleFile<K extends BundleFile["kind"]>(data: unknown, kind: K): Extract<BundleFile, { kind: K }> {
  if (typeof data !== "object" || data === null) throw new Error(`Expected a ${kind} file`);
  const header: { formatVersion?: unknown; kind?: unknown } = data;
  if (header.formatVersion !== BUNDLE_FORMAT_VERSION) {
    throw new BundleFormatError(`Unsupported bundle format ${String(header.formatVersion)}; this viewer reads version ${BUNDLE_FORMAT_VERSION}.`);
  }
  if (header.kind !== kind) throw new Error(`Expected a ${kind} file, found ${String(header.kind)}`);
  return data as Extract<BundleFile, { kind: K }>;
}

/** File-name slug for a schematic file ("Video Latch.kicad_sch" → "video-latch"). */
export function sheetSlug(file: string, taken: ReadonlySet<string>): string {
  const base = file.replace(/\.kicad_sch$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sheet";
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/**
 * Moves library symbols out of the sheets into one table. Identical copies share an
 * id (the symbol's own name, suffixed `~2`, `~3`… when versions differ).
 */
export function shareLibSymbols(files: SchematicFile[]): { symbols: Record<string, LibSymbol>; refs: Record<string, string>[] } {
  const symbols: Record<string, LibSymbol> = {};
  const byContent = new Map<string, string>();
  const refs = files.map((file) => {
    const local: Record<string, string> = {};
    for (const [key, lib] of Object.entries(file.libSymbols)) {
      const content = JSON.stringify(lib);
      let id = byContent.get(content);
      if (!id) {
        id = lib.id;
        for (let n = 2; id in symbols; n++) id = `${lib.id}~${n}`;
        symbols[id] = lib;
        byContent.set(content, id);
      }
      local[key] = id;
    }
    return local;
  });
  return { symbols, refs };
}

export function sheetToFile(file: SchematicFile, libSymbols: Record<string, string>): SheetFile {
  return { formatVersion: BUNDLE_FORMAT_VERSION, kind: "sheet", ...file, libSymbols };
}

export function sheetFromFile(sheet: SheetFile, symbols: Record<string, LibSymbol>): SchematicFile {
  const { formatVersion, kind, libSymbols, ...file } = sheet;
  if (formatVersion !== BUNDLE_FORMAT_VERSION || kind !== "sheet") throw new Error(`${file.file} is not a version ${BUNDLE_FORMAT_VERSION} sheet file`);
  const resolved: Record<string, LibSymbol> = {};
  for (const [key, id] of Object.entries(libSymbols)) {
    const lib = symbols[id];
    if (lib) resolved[key] = lib;
  }
  return { ...file, libSymbols: resolved };
}

export function netlistToFile(netlist: SchNetlist): NetlistFile {
  const items: Record<string, Record<string, number>> = {};
  const busItems: Record<string, string[]> = {};
  for (const [path, keys] of netlist.items) {
    items[path] = Object.fromEntries([...keys].map(([key, item]) => [key, item.net]));
    const buses = [...keys].filter(([, item]) => item.bus).map(([key]) => key);
    if (buses.length > 0) busItems[path] = buses;
  }
  return { formatVersion: BUNDLE_FORMAT_VERSION, kind: "netlist", nets: netlist.nets, items, busItems };
}

export function netlistFromFile(file: NetlistFile): SchNetlist {
  const items = new Map(
    Object.entries(file.items).map(([path, keys]) => {
      const buses = new Set(file.busItems[path] ?? []);
      return [path, new Map(Object.entries(keys).map(([key, net]) => [key, { net, bus: buses.has(key) }]))];
    }),
  );
  return { nets: file.nets, items };
}

export function crossRefToFile(crossRef: CrossRef): CrossRefFile {
  const { pads, ...rest } = crossRef;
  return { formatVersion: BUNDLE_FORMAT_VERSION, kind: "crossref", pads: Object.fromEntries(pads), ...rest };
}

export function crossRefFromFile(file: CrossRefFile): CrossRef {
  return { pads: new Map(Object.entries(file.pads)), schToPcb: file.schToPcb, pcbToSch: file.pcbToSch, issues: file.issues };
}
