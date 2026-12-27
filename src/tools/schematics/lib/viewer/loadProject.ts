import { ANNOTATIONS_FORMAT_VERSION, checkAnnotationsFile, type AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";
import type { Board } from "@/tools/schematics/lib/kicad/board/boardTypes";
import { BundleFormatError, checkBundleFile, crossRefFromFile, netlistFromFile, sheetFromFile, type ImportReportFile, type ProjectFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import type { SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import type { CrossRef } from "@/tools/schematics/lib/kicad/crossref/crossref";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/schematicTypes";
import { errorMessage } from "@/core/lib/errors";

export interface LoadedProject {
  /** Where the project's files come from; notes' captures and pictures are read through it too. */
  reader: ProjectReader;
  project: ProjectFile;
  /** Parsed schematic files by file name. */
  sheets: Map<string, SchematicFile>;
  netlist: SchNetlist;
  board?: Board;
  crossRef?: CrossRef;
  /** Notes and captures about the project; empty when it has none. */
  annotations: AnnotationsFile;
  /** Why the annotations could not be read, when they could not. */
  annotationsProblem?: string;
  /** What the import skipped or found wrong; absent when the bundle has no report that can be read. */
  importReport?: ImportReportFile;
}

/** Reads one JSON file, by path relative to a project folder; undefined when an optional file is absent. */
export type FetchJson = (path: string) => Promise<unknown>;

/**
 * Where a project's files come from: the hosted bundles under /data/schematics/, or a
 * bundle kept in a .kicad.json file (see projectReader.ts).
 */
export interface ProjectReader {
  /** Reads one file of the bundle, by its path in generated/. */
  bundle: FetchJson;
  /** Where the project comes from, for what a failure advises: the site's own, or a .kicad.json file of the user's. */
  source?: "hosted" | "embedded";
  /** The project's annotations/ folder; absent when the project keeps none. */
  annotations?: AnnotationsReader;
}

/** Reads and locates the files of a project's annotations/ folder. */
export interface AnnotationsReader {
  /** Reads a file by its path in annotations/; undefined when it does not exist. */
  read: FetchJson;
  /** Where a file of annotations/ can be loaded from, such as a picture. */
  url(path: string): string;
}

const NO_ANNOTATIONS: AnnotationsFile = { formatVersion: ANNOTATIONS_FORMAT_VERSION, kind: "annotations", items: [] };

/** A project's annotations; problems with them never keep the design from loading. */
async function loadAnnotations(fetchAnnotations: FetchJson | undefined): Promise<Pick<LoadedProject, "annotations" | "annotationsProblem">> {
  try {
    const data = await fetchAnnotations?.("index.json");
    return { annotations: data === undefined ? NO_ANNOTATIONS : checkAnnotationsFile(data) };
  } catch (error) {
    return { annotations: NO_ANNOTATIONS, annotationsProblem: errorMessage(error) };
  }
}

/**
 * What the import had to say. The design does not need it: a bundle without
 * one, or with one that cannot be read, loads all the same.
 */
async function loadImportReport(fetchJson: FetchJson): Promise<ImportReportFile | undefined> {
  try {
    const report = checkBundleFile(await fetchJson("import-report.json"), "import-report");
    const lists = [report.warnings, report.hierarchy, report.crossref];
    const whole = lists.every(Array.isArray) && typeof report.skipped === "object" && report.skipped !== null;
    return whole ? report : undefined;
  } catch {
    return undefined;
  }
}

/** What to do about a bundle in a format this viewer does not read, by where it came from. */
const FORMAT_REMEDY = {
  // The page and the data it fetched are of two releases: a reload brings them together.
  hosted: "Reload the page.",
  embedded: "Import the project again.",
} as const;

/** Loads a project bundle and its annotations through its reader, and restores the parsed models. */
export async function loadProject(reader: ProjectReader): Promise<LoadedProject> {
  try {
    return await readProject(reader);
  } catch (error) {
    if (error instanceof BundleFormatError && reader.source) throw new BundleFormatError(`${error.message} ${FORMAT_REMEDY[reader.source]}`);
    throw error;
  }
}

async function readProject(reader: ProjectReader): Promise<LoadedProject> {
  const fetchJson = reader.bundle;
  const project = checkBundleFile(await fetchJson("project.json"), "project");
  const [libSymbols, netlist, sheetFiles, board, crossRef, annotations, importReport] = await Promise.all([
    fetchJson("lib-symbols.json").then((data) => checkBundleFile(data, "lib-symbols")),
    fetchJson("netlist.json").then((data) => netlistFromFile(checkBundleFile(data, "netlist"))),
    Promise.all(project.sheets.map(({ slug }) => fetchJson(`sheets/${slug}.json`).then((data) => checkBundleFile(data, "sheet")))),
    project.board ? fetchJson("board.json").then((data) => checkBundleFile(data, "board")) : undefined,
    project.board ? fetchJson("crossref.json").then((data) => crossRefFromFile(checkBundleFile(data, "crossref"))) : undefined,
    loadAnnotations(reader.annotations?.read),
    loadImportReport(fetchJson),
  ]);
  const sheets = new Map(sheetFiles.map((sheet) => [sheet.file, sheetFromFile(sheet, libSymbols.symbols)]));
  return { reader, project, sheets, netlist, board, crossRef, ...annotations, importReport };
}
