import { readFileSync } from "node:fs";
import path from "node:path";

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
