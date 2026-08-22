/**
 * Stamps the Next.js build ID into the exported service worker.
 *
 * public/sw.js is copied verbatim into out/ by the static export - it is not
 * processed by the bundler, so it cannot read the build ID itself. Without
 * this step CACHE_VERSION is a hand-edited literal, which in practice changed
 * in 2 of 261 commits while every one of those commits deployed. Any cache
 * entry the worker holds therefore survives indefinitely across deploys.
 *
 * Runs automatically as npm's `postbuild` hook.
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const buildIdPath = join(root, ".next", "BUILD_ID");
const swPath = join(root, "out", "sw.js");

function fail(message) {
  console.error(`[stamp-sw] ${message}`);
  process.exit(1);
}

if (!existsSync(buildIdPath)) {
  fail(`No build ID at ${buildIdPath}. Run \`next build\` first.`);
}
if (!existsSync(swPath)) {
  fail(`No service worker at ${swPath}. Expected the export to copy public/sw.js.`);
}

const buildId = readFileSync(buildIdPath, "utf8").trim();
if (!buildId) {
  fail("Build ID file is empty.");
}

const source = readFileSync(swPath, "utf8");
const pattern = /^const CACHE_VERSION = "[^"]*";$/m;

if (!pattern.test(source)) {
  fail("Could not find the CACHE_VERSION declaration in out/sw.js. If its shape changed, update this script.");
}

const stamped = source.replace(pattern, `const CACHE_VERSION = "${buildId}";`);
writeFileSync(swPath, stamped);

console.log(`[stamp-sw] CACHE_VERSION set to "${buildId}"`);
