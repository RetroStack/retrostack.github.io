/** @jest-environment node */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { buildConnectionGraph } from "@/tools/schematics/lib/kicad/connectivity/connectionGraph";
import { buildNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import type { SchematicFile } from "@/tools/schematics/lib/kicad/schematic/SchematicTypes";
import { buildSheetHierarchy } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import { announceSkippedSuite } from "@/core/lib/testing/skippedSuite";
import { goldenDifferences, readGolden } from "./goldenNetlist";

const projects: { id: string; commit: string; folder: string }[] = JSON.parse(readFileSync(path.join(process.cwd(), "scripts/schematics/projects.json"), "utf8")).projects;
const withGolden = projects.filter((project) => existsSync(path.join(process.cwd(), "test-fixtures/schematics/kicad/goldens", `${project.id}.json`)));
const sourceDir = (project: { id: string; commit: string; folder: string }) => path.join(process.cwd(), ".cache/schematics/projects", project.id, project.commit, project.folder);
/** The pinned sources are gitignored, so a fresh clone and CI have none; their projects skip, saying so. */
const present = withGolden.filter((project) => existsSync(sourceDir(project)));
const missing = withGolden.filter((project) => !existsSync(sourceDir(project)));
/** Parsing a whole mainboard takes a few seconds while the rest of the suite runs alongside. */
const PARSE_TIMEOUT_MS = 60_000;
const TITLE = "finds KiCad's nets in $id, with identical pins, pin functions and types, and KiCad's names";

describe("connectivity against KiCad 9.0.7", () => {
  it("says which projects' sources are on disk", () => {
    expect(withGolden.length).toBeGreaterThan(0); // every pinned project comes with a golden netlist
    if (missing.length > 0) {
      announceSkippedSuite(
        `The golden connectivity checks for ${missing.length} of ${withGolden.length} KiCad projects`,
        `no sources for ${missing.map((project) => project.id).join(", ")}. Run "npm run schematics:fetch" to download them.`,
      );
    }
  });

  // Jest refuses an empty table, so each half is declared only when it has projects.
  if (present.length > 0) {
    it.each(present)(
      TITLE,
      (project) => {
        const dir = sourceDir(project);
        const root = readdirSync(dir).find((f) => f.endsWith(".kicad_pro"))!.replace(/\.kicad_pro$/, ".kicad_sch");
        const files = new Map<string, SchematicFile>();
        for (const file of readdirSync(dir).filter((f) => f.endsWith(".kicad_sch"))) files.set(file, parseSchematic(readFileSync(path.join(dir, file), "utf8"), file));
        const { instances } = buildSheetHierarchy(files, root);
        const { nets } = buildNetlist(buildConnectionGraph(files, instances), instances);
        expect(goldenDifferences(nets, readGolden(project.id))).toEqual([]);
      },
      PARSE_TIMEOUT_MS,
    );
  }
  if (missing.length > 0) it.skip.each(missing)(TITLE, () => undefined);
});
