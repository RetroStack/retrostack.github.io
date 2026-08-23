/**
 * Stage Monaco's AMD bundle under public/ so the editors serve it from this origin.
 *
 * @monaco-editor/loader defaults to fetching Monaco from cdn.jsdelivr.net at runtime,
 * which does not work offline, breaks under a strict CSP, and silently changes the
 * editor version whenever the loader's floating dependency range moves. The assembly
 * IDE and the GAL assembler both point the loader at /monaco/vs instead.
 *
 * Runs from `predev` and `prebuild`. ~16 MB, so public/monaco/ is gitignored.
 * MONACO_DEST overrides the destination root (the unit test points it at a temp dir).
 */
import { cp, mkdir, readFile, rm, writeFile, access } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "node_modules", "monaco-editor", "min", "vs");
const destRoot = process.env.MONACO_DEST
  ? path.resolve(process.env.MONACO_DEST)
  : path.join(root, "public", "monaco");

async function exists(p) {
  try {
    await access(p, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (!(await exists(src))) {
    console.error(`[copy-monaco] ${src} not found. Run \`npm install\` before dev or build.`);
    process.exit(1);
  }

  const pkg = JSON.parse(
    await readFile(path.join(root, "node_modules", "monaco-editor", "package.json"), "utf8"),
  );
  await syncMonaco({ src, destRoot, version: pkg.version });
}

/**
 * Stage `src` as `destRoot/vs`, stamped with `version`. Returns whether anything was
 * copied. Exported so the behaviour is testable against a scratch tree.
 */
export async function syncMonaco({ src, destRoot, version, log = console.log }) {
  const dest = path.join(destRoot, "vs");
  const stamp = path.join(destRoot, ".version");
  const label = path.relative(process.cwd(), dest) || dest;

  // Skip when the copy already matches the installed version.
  if (await exists(stamp)) {
    const current = (await readFile(stamp, "utf8")).trim();
    if (current === version && (await exists(path.join(dest, "loader.js")))) {
      log(`[copy-monaco] ${label} already at ${version}`);
      return false;
    }
  }

  log(`[copy-monaco] copying monaco-editor ${version} → ${label}`);
  await mkdir(destRoot, { recursive: true });
  // cp merges into an existing tree, so a chunk the new version no longer ships stayed
  // servable from the old one. Start clean whenever the version changes.
  await rm(dest, { recursive: true, force: true });
  await cp(src, dest, { recursive: true, force: true });
  await writeFile(stamp, `${version}\n`);
  log("[copy-monaco] done");
  return true;
}

// Run only as a script (predev/prebuild), not when imported.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
