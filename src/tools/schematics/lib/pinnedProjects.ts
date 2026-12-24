import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The KiCad projects the site hosts and where their files are kept. Node only:
 * the importer scripts, the suites that check the committed bundles and the
 * route files that read the index at build time use it, never client code.
 * Every path is relative to the repository root, where all of those run.
 */

/** Where the hosted projects' bundles and annotations are committed, and what the site serves them from. */
export const HOSTED_DATA_DIR = path.join("public", "data", "schematics");

/** A KiCad project the site hosts: a folder of a GitHub repository at a pinned commit. */
export interface ProjectSource {
  id: string;
  repository: string;
  commit: string;
  /** The folder holding the .kicad_pro, inside the repository. */
  folder: string;
  license: string;
}

/** The projects pinned in scripts/schematics/projects.json. */
export function readProjects(): ProjectSource[] {
  return (JSON.parse(readFileSync(path.join("scripts", "schematics", "projects.json"), "utf8")) as { projects: ProjectSource[] }).projects;
}

/** Where `npm run schematics:fetch` keeps a project's KiCad folder. */
export function sourceDir(project: ProjectSource): string {
  return path.join(".cache", "schematics", "projects", project.id, project.commit, project.folder);
}
