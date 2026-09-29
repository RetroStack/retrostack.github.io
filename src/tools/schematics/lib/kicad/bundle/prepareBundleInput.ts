import type { BundleInput } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import type { BundleSource } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";

/**
 * How a project folder becomes the input of buildBundle, for the Node importer and the
 * browser import alike. Both go through here, so a project imported in the browser is
 * named, identified and drawn exactly as the committed bundles are.
 */

/** Ids a hosted project cannot take: they are the static routes beside /tools/schematics/<id>/. */
export const RESERVED_PROJECT_IDS: ReadonlySet<string> = new Set(["view", "import"]);

/** A KiCad project folder: the one that holds the .kicad_pro. */
export interface ProjectFolder {
  /** Names of the files directly in the folder. */
  names: readonly string[];
  /** Reads a file by its path relative to the folder; undefined when it does not exist. */
  read(path: string): string | undefined;
}

/** The project's name: the base name of the folder's one .kicad_pro. */
export function findProjectName(names: readonly string[], where = "the project folder"): string {
  const projects = names.filter((name) => name.endsWith(".kicad_pro"));
  if (projects.length !== 1) throw new Error(`Expected one .kicad_pro in ${where}, found ${projects.length}`);
  return projects[0]!.replace(/\.kicad_pro$/, "");
}

/** The id a project gets when none is given: its name in lowercase, with dashes for everything else. */
export function projectIdFromName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** The id, if it is lowercase letters, digits and dashes. */
export function checkProjectId(id: string): string {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error(`Project id "${id}" must be lowercase letters, digits and dashes`);
  return id;
}

/** The id, if a hosted project may take it: a valid id that is not one of the tool's routes. */
export function checkHostedProjectId(id: string): string {
  if (RESERVED_PROJECT_IDS.has(checkProjectId(id))) throw new Error(`Project id "${id}" is reserved: /tools/schematics/${id}/ is a page of the tool`);
  return id;
}

/** Everything buildBundle needs to import a project folder. */
export function prepareBundleInput(
  folder: ProjectFolder,
  options: { source: BundleSource; id?: string; annotations?: string; where?: string },
): BundleInput {
  const name = findProjectName(folder.names, options.where);
  return {
    id: checkProjectId(options.id ?? projectIdFromName(name)),
    name,
    source: options.source,
    read: folder.read,
    defaultDrawingSheet: DEFAULT_DRAWING_SHEET,
    annotations: options.annotations,
  };
}
