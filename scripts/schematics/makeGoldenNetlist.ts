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

const MAC_CLI = "/Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli";

function kicadCli(): string {
  if (process.env.KICAD_CLI) return process.env.KICAD_CLI;
  return existsSync(MAC_CLI) ? MAC_CLI : "kicad-cli";
}

const [schematic, output] = process.argv.slice(2);
if (!schematic || !output) {
  console.error("usage: npm run schematics:golden -- <root .kicad_sch> <out.json>");
  process.exit(2);
}
const dir = mkdtempSync(path.join(os.tmpdir(), "kicad-netlist-"));
try {
  const netFile = path.join(dir, "netlist.net");
  execFileSync(kicadCli(), ["sch", "export", "netlist", "--format", "kicadsexpr", "-o", netFile, schematic], { stdio: ["ignore", "ignore", "inherit"] });
  const netlist = parseKicadNetlist(readFileSync(netFile, "utf8"));
  writeFileSync(output, formatGoldenNetlist(netlist));
  console.log(`${netlist.nets.length} nets from ${netlist.tool} written to ${output}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
