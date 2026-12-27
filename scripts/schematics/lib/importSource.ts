/**
 * Where an import says its project came from: the repository, commit and
 * folder it was pinned at, with the licence the repository gives the design
 * under, or the name of a folder that came from no repository.
 */
import path from "node:path";
import { licenseText, type BundleSource } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import type { ProjectSource } from "@/tools/schematics/lib/pinnedProjects";
import { option } from "./cliArgs";

/** The source an import records, from the folder it read and its options. */
export function importSource(folder: string, args: string[]): BundleSource {
  const repository = option(args, "--repository");
  if (!repository) return { kind: "directory", name: path.basename(path.resolve(folder)) };
  const commit = option(args, "--commit");
  if (!commit) throw new Error("--repository needs --commit");
  const given = option(args, "--license");
  const license = licenseText(given);
  // What is recorded here is shown beside the design: an expression, or nothing.
  if (given !== undefined && license === undefined) throw new Error('--license takes an SPDX expression such as "MIT" or "CC-BY-SA-4.0"');
  return { kind: "git", repository, commit, path: option(args, "--path") ?? "", ...(license && { license }) };
}

/** The import options of a project pinned in projects.json. */
export function pinnedImportArgs(project: ProjectSource): string[] {
  return ["--id", project.id, "--repository", project.repository, "--commit", project.commit, "--path", project.folder, "--license", project.license];
}
