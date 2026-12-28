import { sha256Hex } from "@/core/lib/checksum";
import { checkAnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";
import { createAnchorResolver, findOrphans } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { stableJson } from "@/tools/schematics/lib/kicad/bundle/stableJson";
import { parseBoard } from "@/tools/schematics/lib/kicad/board/parseBoard";
import {
  BOARD_PRECISION,
  BUNDLE_FORMAT_VERSION,
  crossRefToFile,
  netlistToFile,
  SCHEMATIC_PRECISION,
  shareLibSymbols,
  sheetSlug,
  sheetToFile,
  type BundleSource,
  type ImportReportFile,
  type ProjectFile,
  type ProjectIndexEntry,
  type ProjectIndexFile,
  type SourceFile,
} from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { expandTextVariables } from "@/tools/schematics/lib/kicad/common/kicadText";
import { buildConnectionGraph } from "@/tools/schematics/lib/kicad/connectivity/connectionGraph";
import { buildNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import { buildCrossRef } from "@/tools/schematics/lib/kicad/crossref/crossref";
import { unmatchedPatterns } from "@/tools/schematics/lib/kicad/project/netClasses";
import { parseKicadPro } from "@/tools/schematics/lib/kicad/project/parseKicadPro";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { buildSheetHierarchy, legacyInstanceMap, resolveSymbolInstance, type SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import { parseWks } from "@/tools/schematics/lib/kicad/wks/parseWks";
import { SexprError } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";
import { dirOf, resolvePath } from "@/tools/schematics/lib/kicad/common/paths";
import { sheetTextResolver } from "@/tools/schematics/lib/kicad/common/sheetTextVariables";
import { errorMessage } from "@/core/lib/errors";
import { formatCount } from "@/core/lib/utils/formatting";

/** How many net class patterns that matched nothing are named one by one. */
const MAX_PATTERN_WARNINGS = 5;

export interface BundleInput {
  id: string;
  /** The `.kicad_pro` file name without extension. */
  name: string;
  source: BundleSource;
  /** Reads a file relative to the project folder; undefined when it does not exist. */
  read(path: string): string | undefined;
  /** KiCad's default drawing sheet, for projects that name none. */
  defaultDrawingSheet: string;
  /** Text of the project's annotations/index.json, whose anchors are checked against the new import. */
  annotations?: string;
}

export interface ProjectBundle {
  /** File contents by path below `generated/`. */
  files: Map<string, string>;
  entry: ProjectIndexEntry;
  report: ImportReportFile;
}

/**
 * Parse a file, and say which file and which line when its brackets or its
 * strings do not add up: "Unbalanced '('" was the whole of it, in a project
 * of many sheets.
 */
function parsedAt<T>(path: string, text: string, parse: () => T): T {
  try {
    return parse();
  } catch (error) {
    if (!(error instanceof SexprError)) throw error;
    const line = text.slice(0, error.offset).split("\n").length;
    throw new Error(`${path}, line ${line}: ${error.message}`, { cause: error });
  }
}

/**
 * Imports one KiCad project: the root schematic and every sheet it uses, the board,
 * the drawing sheet, connectivity and the schematic/board cross-reference. Output is
 * the bundle described in README.md next to this file; the same input always gives the same bytes.
 */
export async function buildBundle(input: BundleInput): Promise<ProjectBundle> {
  const warnings: string[] = [];
  const sources: SourceFile[] = [];
  const skipped: Record<string, Record<string, number>> = {};
  const record = async (path: string, text: string, kind: SourceFile["kind"], parsed?: { version?: number; generator?: string; skipped?: Record<string, number> }) => {
    sources.push({ path, sha256: await sha256Hex(new TextEncoder().encode(text)), kind, ...(parsed?.version !== undefined ? { version: parsed.version } : {}), ...(parsed?.generator ? { generator: parsed.generator } : {}) });
    if (parsed?.skipped && Object.keys(parsed.skipped).length > 0) skipped[path] = parsed.skipped;
  };

  const proPath = `${input.name}.kicad_pro`;
  const proText = input.read(proPath);
  if (proText === undefined) throw new Error(`${proPath} not found`);
  const settings = parseKicadPro(proText, input.name);
  await record(proPath, proText, "project");
  // A project file of no settings: an empty one, or the one the import page makes up for a schematic given by itself.
  if (proText.replace(/\s/g, "") === "{}") warnings.push(`No project settings: ${proPath} is empty, or the schematic was imported by itself. KiCad's defaults are used.`);

  const rootFile = `${input.name}.kicad_sch`;
  const files = new Map<string, SchematicFile>();
  const queue = [rootFile];
  while (queue.length > 0) {
    const path = queue.shift()!;
    if (files.has(path)) continue;
    const text = input.read(path);
    if (text === undefined) {
      if (path === rootFile) throw new Error(`${rootFile} not found`);
      continue;
    }
    const file = parsedAt(path, text, () => parseSchematic(text, path));
    files.set(path, file);
    await record(path, text, "schematic", file);
    // A sheet's file is written relative to the file that places it. Each is
    // brought to its path from the top of the project here, once, so the
    // files are keyed one way and a file reached by two spellings is one
    // file. They were all looked up from the top as written: a sheet in a
    // folder could not find the sheets beside it, and its subtree was lost.
    // A path that climbs out of the project, or names nothing, stays as it
    // was written and is reported missing with the rest.
    for (const sheet of file.sheets) {
      const resolved = sheet.file === "" ? undefined : resolvePath(dirOf(path), sheet.file);
      if (resolved === undefined) continue;
      sheet.file = resolved;
      queue.push(resolved);
    }
  }
  const root = files.get(rootFile)!;
  const { instances, issues: hierarchy } = buildSheetHierarchy(files, rootFile);

  const wksPath = settings.schematicDrawingSheetFile?.replace(/^\$\{KIPRJMOD\}\//, "");
  const wksText = wksPath ? input.read(wksPath) : undefined;
  if (wksPath && wksText === undefined) warnings.push(`Drawing sheet ${wksPath} not found; using KiCad's default`);
  const wksSource = wksText ?? input.defaultDrawingSheet;
  const drawingSheet = parsedAt(wksText === undefined ? "KiCad's default drawing sheet" : wksPath!, wksSource, () => parseWks(wksSource));
  if (wksPath && wksText !== undefined) await record(wksPath, wksText, "drawing-sheet", drawingSheet);

  const boardPath = `${input.name}.kicad_pcb`;
  const boardText = input.read(boardPath);
  const board = boardText === undefined ? undefined : parsedAt(boardPath, boardText, () => parseBoard(boardText, boardPath));
  if (boardText !== undefined && board) await record(boardPath, boardText, "board", board);
  else warnings.push(`${boardPath} not found; the project has no board view`);
  // Knockout text is drawn near enough, and not as KiCad draws it: the notes say how.
  const knockouts = board ? [...board.texts, ...board.footprints.flatMap((footprint) => footprint.texts), ...board.dimensions.flatMap((dimension) => (dimension.text ? [dimension.text] : []))].filter((text) => text.knockout && !text.hidden).length : 0;
  if (knockouts > 0) warnings.push(`${formatCount(knockouts, "knockout text")} on the board ${knockouts === 1 ? "is" : "are"} drawn as a filled box with the letters in the board's colour; KiCad cuts the letters out of the box.`);

  const legacyInstances = legacyInstanceMap(root);
  const naming = { separator: settings.subpartIdSeparator, firstId: settings.subpartFirstId };
  // As the page is drawn: a sheet's own variables (its name, path, page and title block), then the project's.
  // Only the project's were expanded, so a label like "${SHEETNAME}_CLK" was netlisted as it is written.
  const expandText = (text: string, sheet: SheetInstance) =>
    expandTextVariables(
      text,
      sheetTextResolver({
        titleBlock: files.get(sheet.file)!.titleBlock,
        pageNumber: sheet.page,
        sheetCount: instances.length,
        sheetName: sheet.name,
        sheetPath: sheet.humanPath,
        projectName: input.name,
        project: settings.textVariables,
      }),
    );
  const netlist = buildNetlist(buildConnectionGraph(files, instances, { naming, legacyInstances, expandText }), instances);
  // A pattern KiCad would read as a regular expression matches nothing here: said, where a class would be missing without a word.
  const unmatched = unmatchedPatterns(settings, netlist.nets.map((net) => net.name));
  for (const pattern of unmatched.slice(0, MAX_PATTERN_WARNINGS)) warnings.push(`Net class pattern "${pattern}" matched no net: patterns are read with * and ?, not as regular expressions.`);
  if (unmatched.length > MAX_PATTERN_WARNINGS) warnings.push(`${unmatched.length - MAX_PATTERN_WARNINGS} more net class patterns matched no net.`);

  const refs = new Set<string>();
  for (const instance of instances) {
    for (const symbol of files.get(instance.file)?.symbols ?? []) {
      const { reference } = resolveSymbolInstance(symbol, instance.path, legacyInstances);
      if (symbol.onBoard && !reference.startsWith("#")) refs.add(reference);
    }
  }
  const crossRef = board && buildCrossRef(netlist, board, refs);

  const ordered = [...files.values()];
  const { symbols, refs: libRefs } = shareLibSymbols(ordered);
  const taken = new Set<string>();
  const sheets = ordered.map((file) => {
    const slug = sheetSlug(file.file, taken);
    taken.add(slug);
    return { file: file.file, slug };
  });
  const stats: Record<string, number> = {
    sheets: instances.length,
    schematicFiles: files.size,
    parts: refs.size,
    nets: netlist.nets.filter((net) => net.name && !net.members).length,
    buses: netlist.nets.filter((net) => net.members).length,
    ...(board && {
      footprints: board.footprints.length,
      pads: board.footprints.reduce((n, fp) => n + fp.pads.length, 0),
      tracks: board.tracks.length,
      vias: board.vias.length,
      zones: board.zones.length,
    }),
  };
  let annotations: ImportReportFile["annotations"];
  if (input.annotations !== undefined) {
    try {
      const file = checkAnnotationsFile(JSON.parse(input.annotations));
      annotations = { items: file.items.length, orphans: findOrphans(file, createAnchorResolver({ netlist, board, crossRef })) };
    } catch (error) {
      warnings.push(`annotations/index.json was not checked: ${errorMessage(error)}`);
    }
  }

  const header = { formatVersion: BUNDLE_FORMAT_VERSION } as const;
  const project: ProjectFile = { ...header, kind: "project", id: input.id, name: input.name, source: input.source, files: sources, settings, drawingSheet, sheets, instances, board: board && boardPath, stats };
  const report: ImportReportFile = { ...header, kind: "import-report", warnings, skipped, hierarchy, crossref: crossRef?.issues ?? [], ...(annotations && { annotations }) };

  const out = new Map<string, string>();
  out.set("project.json", stableJson(project, SCHEMATIC_PRECISION));
  out.set("lib-symbols.json", stableJson({ ...header, kind: "lib-symbols", symbols }, SCHEMATIC_PRECISION));
  sheets.forEach(({ slug }, i) => out.set(`sheets/${slug}.json`, stableJson(sheetToFile(ordered[i]!, libRefs[i]!), SCHEMATIC_PRECISION)));
  out.set("netlist.json", stableJson(netlistToFile(netlist), SCHEMATIC_PRECISION));
  if (board) out.set("board.json", stableJson({ ...header, kind: "board", file: boardPath, ...board }, BOARD_PRECISION));
  if (crossRef) out.set("crossref.json", stableJson(crossRefToFile(crossRef), SCHEMATIC_PRECISION));
  out.set("import-report.json", stableJson(report, SCHEMATIC_PRECISION));

  const entry: ProjectIndexEntry = { id: input.id, name: input.name, title: root.titleBlock.title, revision: root.titleBlock.rev, source: input.source, stats };
  return { files: out, entry, report };
}

/** Adds or replaces a project in the index, keeping entries sorted by id. */
export function upsertProjectIndex(index: ProjectIndexFile | undefined, entry: ProjectIndexEntry): ProjectIndexFile {
  const projects = [...(index?.projects ?? []).filter((p) => p.id !== entry.id), entry].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { formatVersion: BUNDLE_FORMAT_VERSION, kind: "index", projects };
}
