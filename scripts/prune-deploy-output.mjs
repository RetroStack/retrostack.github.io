/**
 * Removes what must never be published from the static export.
 *
 * The export copies `public/` whole. On a developer's machine that includes
 * `public/roms/` - user-supplied, copyrighted machine ROMs the repository
 * ignores - and whatever `.DS_Store` files Finder has left behind. A local
 * `npm run deploy` would push both to the `gh-pages` branch, whose history
 * cannot be withdrawn, and the IDE's ROM loader would then serve those ROMs to
 * every visitor.
 *
 * Runs between the build and the publish, locally and in the deploy workflow.
 * It strips rather than fails: ROMs in `public/roms/` are how the IDE is meant
 * to be used locally, so their presence is not an error.
 *
 * Usage: node scripts/prune-deploy-output.mjs [export-dir]   (default: out)
 */

import { existsSync, readdirSync, rmSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const outDir = resolve(process.cwd(), process.argv[2] ?? "out");

if (!existsSync(outDir)) {
  console.error(`[prune-deploy-output] No export at ${outDir}. Run \`npm run build\` first.`);
  process.exit(1);
}

const removed = [];

const roms = join(outDir, "roms");
if (existsSync(roms)) {
  const count = readdirSync(roms, { recursive: true }).length;
  rmSync(roms, { recursive: true, force: true });
  removed.push(`roms/ (${count} ${count === 1 ? "entry" : "entries"})`);
}

for (const entry of readdirSync(outDir, { recursive: true, withFileTypes: true })) {
  if (entry.isFile() && entry.name === ".DS_Store") {
    const file = join(entry.parentPath, entry.name);
    rmSync(file, { force: true });
    removed.push(relative(outDir, file));
  }
}

if (removed.length === 0) {
  console.log("[prune-deploy-output] Nothing to remove.");
} else {
  console.log(`[prune-deploy-output] Removed from the export: ${removed.join(", ")}`);
}
