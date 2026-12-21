/**
 * Imports a KiCad project folder into public/data/schematics/<id>/generated/ and lists it
 * in public/data/schematics/index.json.
 *
 *   npm run schematics:import -- <project folder> [--id <id>] [--repository <owner/repo> --commit <sha> --path <folder in repo>]
 *   npm run schematics:import -- --project <id>   (pinned in scripts/schematics/projects.json, after npm run schematics:fetch)
 *   npm run schematics:import -- --all            (every pinned project)
 *
 * The folder must hold exactly one .kicad_pro. Without --repository the source is
 * recorded as the folder name. The annotations/ folder next to generated/ is never touched.
 * The browser import prepares its input through the same prepareBundleInput.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stableJson } from "@/tools/schematics/lib/stableJson";
import { checkBundleFile, SCHEMATIC_PRECISION, type BundleSource } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { buildBundle, upsertProjectIndex } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { checkHostedProjectId, findProjectName, prepareBundleInput, projectIdFromName } from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";
import { option } from "./lib/cliArgs";
import { readProjects, sourceDir, type ProjectSource } from "./lib/projects";

const PROJECTS_DIR = path.join("public", "data", "schematics");

function source(folder: string, args: string[]): BundleSource {
  const repository = option(args, "--repository");
  if (!repository) return { kind: "directory", name: path.basename(path.resolve(folder)) };
  const commit = option(args, "--commit");
  if (!commit) throw new Error("--repository needs --commit");
  return { kind: "git", repository, commit, path: option(args, "--path") ?? "" };
}

/** The folder and import options of a pinned project. */
function pinned(project: ProjectSource): [string, string[]] {
  const dir = sourceDir(project);
  if (!existsSync(dir)) throw new Error(`${dir} is missing; run "npm run schematics:fetch" first`);
  return [dir, ["--id", project.id, "--repository", project.repository, "--commit", project.commit, "--path", project.folder]];
}

async function main() {
  const [folder, ...args] = process.argv.slice(2);
  if (folder === "--all") {
    for (const project of readProjects()) await importFolder(...pinned(project));
    return;
  }
  if (folder === "--project") {
    const project = readProjects().find((p) => p.id === args[0]);
    if (!project) throw new Error(`Project "${args[0] ?? ""}" is not in scripts/schematics/projects.json`);
    return importFolder(...pinned(project));
  }
  if (!folder || folder.startsWith("--")) {
    console.error("usage: npm run schematics:import -- <project folder> [--id <id>] [--repository <owner/repo> --commit <sha> --path <folder>] | --project <id> | --all");
    process.exit(2);
  }
  return importFolder(folder, args);
}

async function importFolder(folder: string, args: string[]) {
  const names = readdirSync(folder);
  const name = findProjectName(names, folder);
  const id = checkHostedProjectId(option(args, "--id") ?? projectIdFromName(name));

  const annotationsPath = path.join(PROJECTS_DIR, id, "annotations", "index.json");
  const read = (file: string) => {
    const full = path.join(folder, file);
    // A file, not a folder: a sheet with an empty file name named the project folder itself.
    return existsSync(full) && statSync(full).isFile() ? readFileSync(full, "utf8") : undefined;
  };
  const bundle = await buildBundle(
    prepareBundleInput(
      { names, read },
      {
        id,
        source: source(folder, args),
        annotations: existsSync(annotationsPath) ? readFileSync(annotationsPath, "utf8") : undefined,
        where: folder,
      },
    ),
  );

  const out = path.join(PROJECTS_DIR, id, "generated");
  rmSync(out, { recursive: true, force: true });
  for (const [file, text] of bundle.files) {
    mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    writeFileSync(path.join(out, file), text);
  }
  const indexPath = path.join(PROJECTS_DIR, "index.json");
  const index = existsSync(indexPath) ? checkBundleFile(JSON.parse(readFileSync(indexPath, "utf8")), "index") : undefined;
  writeFileSync(indexPath, stableJson(upsertProjectIndex(index, bundle.entry), SCHEMATIC_PRECISION));

  const { stats } = bundle.entry;
  console.log(`Imported ${name} as "${id}" into ${out}`);
  console.log(`  ${Object.entries(stats).map(([key, value]) => `${value} ${key}`).join(", ")}`);
  const { warnings, skipped, hierarchy, crossref } = bundle.report;
  for (const warning of warnings) console.log(`  warning: ${warning}`);
  for (const [file, tokens] of Object.entries(skipped)) console.log(`  skipped in ${file}: ${Object.entries(tokens).map(([token, count]) => `${count} ${token}`).join(", ")}`);
  for (const issue of hierarchy) console.log(`  hierarchy: ${issue.message}`);
  if (crossref.length > 0) console.log(`  ${crossref.length} schematic/board differences (see import-report.json)`);
  const { annotations } = bundle.report;
  if (annotations) console.log(`  ${annotations.items} annotations checked`);
  for (const orphan of annotations?.orphans ?? []) console.log(`  orphaned anchor: ${orphan.id}${orphan.channel ? ` ${orphan.channel}` : ""} → ${orphan.anchor}: ${orphan.reason}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
