/**
 * @jest-environment node
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Runs scripts/copy-monaco.mjs — the predev/prebuild hook that self-hosts Monaco
 * under public/monaco/vs — against a temp directory via MONACO_DEST. These exercise
 * the real copy, the version-stamp short-circuit and the clean re-copy on a version
 * change, not a mock of them.
 */
const SCRIPT = path.join(process.cwd(), "scripts", "copy-monaco.mjs");
const MONACO_VERSION: string = JSON.parse(
  readFileSync(path.join(process.cwd(), "node_modules", "monaco-editor", "package.json"), "utf8"),
).version;

function runScript(destRoot: string) {
  const run = spawnSync(process.execPath, [SCRIPT], {
    env: { ...process.env, MONACO_DEST: destRoot },
    encoding: "utf8",
  });
  if (run.error) throw run.error;
  return run;
}

describe("scripts/copy-monaco.mjs", () => {
  let tmp: string;
  let destRoot: string;

  beforeEach(() => {
    tmp = mkdtempSync(path.join(os.tmpdir(), "copy-monaco-"));
    destRoot = path.join(tmp, "monaco");
  });

  afterEach(() => {
    rmSync(tmp, { recursive: true, force: true });
  });

  it("copies the Monaco AMD bundle under <dest>/vs and stamps the monaco-editor version", () => {
    const run = runScript(destRoot);

    expect(run.status).toBe(0);
    expect(run.stdout).toContain(`copying monaco-editor ${MONACO_VERSION}`);
    expect(existsSync(path.join(destRoot, "vs", "loader.js"))).toBe(true);
    expect(readFileSync(path.join(destRoot, ".version"), "utf8")).toBe(`${MONACO_VERSION}\n`);
  });

  it("is a no-op when the staged copy already matches the installed version", () => {
    runScript(destRoot);
    const second = runScript(destRoot);

    expect(second.status).toBe(0);
    expect(second.stdout).toContain(`already at ${MONACO_VERSION}`);
    expect(second.stdout).not.toContain("copying");
  });

  it("starts from a clean tree when the stamped version differs, dropping stale chunks", () => {
    const stale = path.join(destRoot, "vs", "stale-chunk.js");
    mkdirSync(path.dirname(stale), { recursive: true });
    writeFileSync(stale, "// left over from an older monaco-editor");
    writeFileSync(path.join(destRoot, ".version"), "0.0.0\n");

    const run = runScript(destRoot);

    expect(run.status).toBe(0);
    expect(run.stdout).toContain("copying");
    expect(existsSync(stale)).toBe(false);
    expect(existsSync(path.join(destRoot, "vs", "loader.js"))).toBe(true);
    expect(readFileSync(path.join(destRoot, ".version"), "utf8")).toBe(`${MONACO_VERSION}\n`);
  });
});
