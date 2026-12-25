import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { BUNDLE_FORMAT_VERSION, checkBundleFile, withFormatRemedy, type ProjectIndexFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { HOSTED_DATA_DIR } from "@/tools/schematics/lib/pinnedProjects";

/**
 * The imported projects, read at build time from public/data/schematics/index.json.
 * Node only: import it from route files and scripts, never from client code.
 */
export function readProjectIndex(file = path.join(process.cwd(), HOSTED_DATA_DIR, "index.json")): ProjectIndexFile {
  if (!existsSync(file)) return { formatVersion: BUNDLE_FORMAT_VERSION, kind: "index", projects: [] };
  // Read by a build and by the importer: rebuilding the hosted projects rewrites it.
  return withFormatRemedy("Run npm run schematics:import:all.", () => checkBundleFile(JSON.parse(readFileSync(file, "utf8")), "index"));
}
