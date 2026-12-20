/**
 * Stamps the Next.js build ID, and the list of the build's content-hashed
 * files, into the exported service worker.
 *
 * public/sw.js is copied verbatim into out/ by the static export - it is not
 * processed by the bundler, so it cannot read the build ID itself. Without
 * this step CACHE_VERSION is a hand-edited literal, which in practice changed
 * in 2 of 261 commits while every one of those commits deployed. Any cache
 * entry the worker holds therefore survives indefinitely across deploys.
 *
 * The list is every file under out/_next/static/. The worker keeps the
 * chunks of this build and of the one before it, and can only tell which
 * those are from the lists the two builds carry.
 *
 * Runs automatically as npm's `postbuild` hook.
 */

import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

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

const assetsPattern = /^const BUILD_ASSETS = \[\];$/m;
if (!assetsPattern.test(source)) {
  fail("Could not find the BUILD_ASSETS declaration in out/sw.js. If its shape changed, update this script.");
}

const staticDir = join(root, "out", "_next", "static");
if (!existsSync(staticDir)) {
  fail(`No static files at ${staticDir}. Expected the export to write the build's chunks there.`);
}
const assets = readdirSync(staticDir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => `/_next/static/${relative(staticDir, join(entry.parentPath, entry.name)).split(sep).join("/")}`)
  .sort();
if (assets.length === 0) {
  // An empty list reads as "not stamped" to the worker, which then prunes nothing, for good.
  fail(`No files under ${staticDir}.`);
}

const stamped = source
  .replace(pattern, `const CACHE_VERSION = "${buildId}";`)
  // A function, so that a `$` in a file name is not read as a replacement pattern.
  .replace(assetsPattern, () => `const BUILD_ASSETS = ${JSON.stringify(assets)};`);
writeFileSync(swPath, stamped);

console.log(`[stamp-sw] CACHE_VERSION set to "${buildId}", BUILD_ASSETS to ${assets.length} files`);
