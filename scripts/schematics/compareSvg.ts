/**
 * Compares our painters with kicad-cli SVG exports, colour by colour.
 *
 *   npm run schematics:compare-svg -- schematic <project dir> <svg dir> [--kicad-version "KiCad E.D.A. 9.0.7"] [--min 95] [--misses]
 *   npm run schematics:compare-svg -- board <file.kicad_pcb> <board.svg> [--min 95] [--misses]
 *
 * Schematic SVGs come from `kicad-cli sch export svg` (one file per sheet, named
 * `<project>-<sheet path>.svg`). Board SVGs come from `kicad-cli pcb export svg`
 * with any layer selection; only colours present in the SVG are compared. Coverage
 * is measured both ways within 0.02 mm: "ours" is how much of our drawing KiCad
 * also draws, "kicad" is how much of KiCad's drawing we draw.
 *
 * Expected gaps follow KiCad's screen painter where it differs from the plotter:
 * - pin name and number offsets;
 * - junctions with no outline stroke;
 * - dashes that restart at each rectangle corner;
 * - the board painter's 0.16-pen text shift.
 * Labels and sheet pins on buses take the bus colour from resolved connectivity.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseBoard } from "@/tools/schematics/lib/kicad/board/parseBoard";
import { buildConnectionGraph } from "@/tools/schematics/lib/kicad/connectivity/connectionGraph";
import { buildNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import type { Rgba } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { parseKicadPro } from "@/tools/schematics/lib/kicad/project/parseKicadPro";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { buildSheetHierarchy } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { parseWks } from "@/tools/schematics/lib/kicad/wks/parseWks";
import { boardRoleColor } from "@/tools/schematics/lib/render/board/boardStyle";
import { paintBoard } from "@/tools/schematics/lib/render/board/paintBoard";
import { paintSchematicPage } from "@/tools/schematics/lib/render/schematic/paintSchematicPage";
import { roleColor, schematicStyle } from "@/tools/schematics/lib/render/schematic/schematicStyle";
import { SCHEMATIC_COLORS } from "@/tools/schematics/lib/render/theme/defaultTheme";
import { compareColors, estimateOffset, displayListPrimitives, parseSvgPrimitives, type ColorReport } from "./lib/svgCompare";

const TOLERANCE = 0.02;
const HOLE_COLOR = "#FFFFFF";

const hex = ([r, g, b]: Rgba) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0").toUpperCase()).join("")}`;

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

const showMisses = process.argv.includes("--misses");
const point = ([x, y]: [number, number]) => `(${x.toFixed(3)}, ${y.toFixed(3)})`;

function print(name: string, reports: ColorReport[]): number {
  let worst = 100;
  for (const r of reports) {
    const ours = (100 * r.ours.covered) / Math.max(1, r.ours.total);
    const kicad = (100 * r.kicad.covered) / Math.max(1, r.kicad.total);
    worst = Math.min(worst, ours, kicad);
    console.log(`${name.padEnd(40)} ${r.color}  ours ${ours.toFixed(2).padStart(6)} % of ${String(r.ours.total).padStart(7)}   kicad ${kicad.toFixed(2).padStart(6)} % of ${String(r.kicad.total).padStart(7)}`);
    if (showMisses && r.ours.misses.length > 0) console.log(`    only ours:  ${r.ours.misses.slice(0, 6).map(point).join(" ")}`);
    if (showMisses && r.kicad.misses.length > 0) console.log(`    only kicad: ${r.kicad.misses.slice(0, 6).map(point).join(" ")}`);
  }
  return worst;
}

function compareSchematic(projectDir: string, svgDir: string, kicadVersion: string): number {
  const proFile = readdirSync(projectDir).find((f) => f.endsWith(".kicad_pro"));
  if (!proFile) throw new Error(`No .kicad_pro in ${projectDir}`);
  const projectName = proFile.replace(/\.kicad_pro$/, "");
  const project = parseKicadPro(readFileSync(path.join(projectDir, proFile), "utf8"), projectName);
  const files = new Map<string, SchematicFile>();
  for (const file of readdirSync(projectDir).filter((f) => f.endsWith(".kicad_sch"))) {
    files.set(file, parseSchematic(readFileSync(path.join(projectDir, file), "utf8"), file));
  }
  const { instances } = buildSheetHierarchy(files, `${projectName}.kicad_sch`);
  const style = schematicStyle(project);
  const naming = { separator: project.subpartIdSeparator, firstId: project.subpartFirstId };
  const netlist = buildNetlist(buildConnectionGraph(files, instances, { naming }), instances);
  const sheet = parseWks(DEFAULT_DRAWING_SHEET);
  let worst = 100;
  for (const instance of instances) {
    const parts = instance.humanPath.split("/").filter(Boolean);
    const svgName = parts.length === 0 ? projectName : `${projectName}-${parts.join("-")}`;
    const file = files.get(instance.file)!;
    const page = paintSchematicPage(file, {
      style,
      sheetPath: instance.path,
      naming,
      isBus: (key) => netlist.items.get(instance.path)?.get(key)?.bus ?? false,
      drawingSheet: {
        sheet,
        firstPage: instance.depth === 0,
        variables: {
          titleBlock: file.titleBlock,
          paper: file.paper.name,
          pageNumber: instance.page,
          sheetCount: instances.length,
          sheetName: instance.name,
          sheetPath: instance.humanPath,
          fileName: instance.file,
          kicadVersion,
          project: project.textVariables,
        },
      },
    });
    const ours = displayListPrimitives(page.list, (batch) => {
      const color = batch.layer === "page_limits" ? undefined : roleColor(batch.role);
      return color && color[3] > 0 ? hex(color) : null;
    });
    const kicad = parseSvgPrimitives(readFileSync(path.join(svgDir, `${svgName}.svg`), "utf8"));
    // The canvas background is not a drawn item.
    kicad.delete(hex(SCHEMATIC_COLORS.background));
    worst = Math.min(worst, print(svgName, compareColors(ours, kicad, TOLERANCE)));
  }
  return worst;
}

/** Layers the plotter does not draw: labels, hole walls, hairline outlines and the page. */
const UNPLOTTED = /^(netname:|pad_netnames|pad_fr_netnames|pad_bk_netnames|via_netnames|via_holewalls|pad_holewalls|page_limits|drawingsheet)/;
const HOLES = new Set(["pad_platedholes", "via_holes", "npth_holes"]);

function compareBoard(boardFile: string, svgFile: string): number {
  const { list } = paintBoard(parseBoard(readFileSync(boardFile, "utf8")));
  const ours = displayListPrimitives(list, (batch) => {
    if (UNPLOTTED.test(batch.layer) || (batch.mode === "stroke" && batch.width === 0)) return null;
    if (HOLES.has(batch.layer)) return HOLE_COLOR;
    const color = boardRoleColor(batch.role);
    return color ? hex(color) : null;
  });
  const kicad = parseSvgPrimitives(readFileSync(svgFile, "utf8"));
  // Board-area exports shift the page; drill holes pin down the offset.
  const offset = estimateOffset(ours.get(HOLE_COLOR) ?? [], kicad.get(HOLE_COLOR) ?? []);
  console.log(`offset ${offset[0].toFixed(4)}, ${offset[1].toFixed(4)}`);
  const reports = compareColors(ours, kicad, TOLERANCE, offset, HOLE_COLOR).filter((r) => kicad.has(r.color));
  return print(path.basename(boardFile), reports);
}

const [mode, source, reference, ...rest] = process.argv.slice(2);
if (!mode || !source || !reference || (mode !== "schematic" && mode !== "board")) {
  console.error("usage: npm run schematics:compare-svg -- schematic <project dir> <svg dir> | board <file.kicad_pcb> <board.svg> [--min <percent>]");
  process.exit(2);
}
const worst = mode === "schematic" ? compareSchematic(source, reference, option(rest, "--kicad-version") ?? "KiCad E.D.A. 9.0.7") : compareBoard(source, reference);
const min = option(rest, "--min");
if (min !== undefined && worst < Number(min)) {
  console.error(`lowest coverage ${worst.toFixed(2)} % is below ${min} %`);
  process.exit(1);
}
