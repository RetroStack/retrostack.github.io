/**
 * Exports a project's netlist with kicad-cli and stores it as a normalised golden file
 * that connectivity tests compare against.
 *
 *   npm run schematics:golden -- <root .kicad_sch> <out.json>
 *
 * kicad-cli comes from $KICAD_CLI, the macOS app bundle, or the PATH.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { formatGoldenNetlist, parseKicadNetlist } from "./lib/kicadNetlist";
import { fail, runMain } from "../lib/cli";

const SCRIPT = "schematics:golden";

const MAC_CLI = "/Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli";

function kicadCli(): string {
  if (process.env.KICAD_CLI) return process.env.KICAD_CLI;
  return existsSync(MAC_CLI) ? MAC_CLI : "kicad-cli";
}

/** Runs kicad-cli; a missing program is said as that, with where it was looked for, and not as a raw ENOENT. */
function exportNetlist(schematic: string, netFile: string): void {
  const cli = kicadCli();
  try {
    execFileSync(cli, ["sch", "export", "netlist", "--format", "kicadsexpr", "-o", netFile, schematic], { stdio: ["ignore", "ignore", "inherit"] });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    throw new Error(`kicad-cli was not found (tried ${cli}). Install KiCad, or set KICAD_CLI to the path of its kicad-cli.`);
  }
}

function main() {
  const [schematic, output] = process.argv.slice(2);
  if (!schematic || !output) fail(SCRIPT, "usage: npm run schematics:golden -- <root .kicad_sch> <out.json>", 2);
  const dir = mkdtempSync(path.join(os.tmpdir(), "kicad-netlist-"));
  try {
    const netFile = path.join(dir, "netlist.net");
    exportNetlist(schematic, netFile);
    const netlist = parseKicadNetlist(readFileSync(netFile, "utf8"));
    writeFileSync(output, formatGoldenNetlist(netlist));
    console.log(`${netlist.nets.length} nets from ${netlist.tool} written to ${output}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

void runMain(SCRIPT, main);
