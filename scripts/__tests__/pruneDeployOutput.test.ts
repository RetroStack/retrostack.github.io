/**
 * @jest-environment node
 *
 * The deploy must never publish user-supplied ROMs or Finder droppings. The
 * script runs between the build and `gh-pages`, so it is tested as it runs: as
 * a process, against an export directory.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(process.cwd(), "scripts", "prune-deploy-output.mjs");

function prune(outDir: string): { status: number | null; output: string } {
  const result = spawnSync(process.execPath, [SCRIPT, outDir], { encoding: "utf8" });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe("prune-deploy-output", () => {
  let out: string;

  beforeEach(() => {
    out = mkdtempSync(join(tmpdir(), "retrostack-export-"));
    writeFileSync(join(out, "index.html"), "<!doctype html>");
    writeFileSync(join(out, ".nojekyll"), "");
  });

  afterEach(() => {
    rmSync(out, { recursive: true, force: true });
  });

  it("removes the ROMs the export copied from public/roms, and says so", () => {
    mkdirSync(join(out, "roms"));
    writeFileSync(join(out, "roms", "trs80-level2-basic.rom"), "not for publishing");

    const { status, output } = prune(out);

    expect(status).toBe(0);
    expect(existsSync(join(out, "roms"))).toBe(false);
    expect(output).toMatch(/roms\/ \(1 entry\)/);
  });

  it("removes .DS_Store at any depth", () => {
    mkdirSync(join(out, "images", "tips"), { recursive: true });
    writeFileSync(join(out, ".DS_Store"), "");
    writeFileSync(join(out, "images", "tips", ".DS_Store"), "");

    const { status } = prune(out);

    expect(status).toBe(0);
    expect(existsSync(join(out, ".DS_Store"))).toBe(false);
    expect(existsSync(join(out, "images", "tips", ".DS_Store"))).toBe(false);
  });

  it("leaves the site and .nojekyll alone", () => {
    const { status, output } = prune(out);

    expect(status).toBe(0);
    expect(output).toMatch(/Nothing to remove/);
    expect(existsSync(join(out, "index.html"))).toBe(true);
    expect(existsSync(join(out, ".nojekyll"))).toBe(true);
  });

  it("fails when there is no export to publish", () => {
    const { status, output } = prune(join(out, "missing"));

    expect(status).toBe(1);
    expect(output).toMatch(/npm run build/);
  });
});
