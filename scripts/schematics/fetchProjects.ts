/**
 * Downloads the KiCad folders of the projects pinned in scripts/schematics/projects.json
 * into .cache/schematics/projects/<id>/<commit>/, for imports and the golden netlist tests.
 *
 *   npm run schematics:fetch [-- <id> ...]
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readProjects, sourceDir, type ProjectSource } from "@/tools/schematics/lib/pinnedProjects";

async function fetchProject(project: ProjectSource) {
  const destination = sourceDir(project);
  if (existsSync(destination)) {
    console.log(`Already fetched: ${destination}`);
    return;
  }
  const url = `https://codeload.github.com/${project.repository}/tar.gz/${project.commit}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  const target = path.dirname(destination);
  mkdirSync(target, { recursive: true });
  const work = mkdtempSync(path.join(target, "download-"));
  try {
    const archive = path.join(work, "source.tar.gz");
    writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
    execFileSync("tar", ["-xzf", archive, "-C", work]);
    const top = readdirSync(work).find((name) => name !== "source.tar.gz");
    if (!top || !existsSync(path.join(work, top, project.folder))) throw new Error(`${project.folder}/ is missing from ${url}`);
    cpSync(path.join(work, top, project.folder), destination, { recursive: true });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  console.log(`Fetched ${project.repository}@${project.commit.slice(0, 7)} into ${destination}`);
}

async function main() {
  const ids = process.argv.slice(2);
  const projects = readProjects();
  const unknown = ids.filter((id) => !projects.some((project) => project.id === id));
  if (unknown.length > 0) throw new Error(`Not in projects.json: ${unknown.join(", ")}`);
  for (const project of projects) if (ids.length === 0 || ids.includes(project.id)) await fetchProject(project);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
