import type { ImportReportFile, ProjectIndexEntry } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";

/**
 * The message contract between the import page and the import worker. The page posts the KiCad
 * files it read, not a folder object, as functions cannot cross to a worker.
 */
export interface ImportJob {
  /** Every KiCad file found, by its path in the zip or folder. */
  texts: Record<string, string>;
  /** The path of the .kicad_pro to import, which selects one project among several. */
  project: string;
  /** What the files came from, the zip's or folder's name, which becomes the project's source. */
  sourceName: string;
}

/** An imported project: its bundle's files, as the importer writes them, and its summary. */
export interface ImportResult {
  entry: ProjectIndexEntry;
  files: Record<string, string>;
  report: ImportReportFile;
}

export type ImportRequest = { type: "import" } & ImportJob;

export type ImportResponse = ({ type: "done" } & ImportResult) | { type: "failed"; message: string };
