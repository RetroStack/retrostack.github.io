import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import type { GoldenNetlist } from "@/tools/schematics/lib/kicad/connectivity/goldenTypes";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { loadProject, type LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";

/** The mini fixture project's folder: a project file, two sheets and the netlist KiCad exported for them. */
export const MINI_DIR = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");

/** Reads a file of the mini fixture project. */
export const readMini = (file: string) => (existsSync(path.join(MINI_DIR, file)) ? readFileSync(path.join(MINI_DIR, file), "utf8") : undefined);

/** The names of the project's KiCad files: its project file and its sheets. */
export const miniKicadFiles = (): string[] => readdirSync(MINI_DIR).filter((name) => /\.kicad_(pro|sch)$/.test(name));

/** The project's KiCad files as the entries of a zip, each under `prefix/`. */
export const miniZipEntries = (prefix: string): Record<string, Uint8Array<ArrayBuffer>> =>
  Object.fromEntries(miniKicadFiles().map((name) => [`${prefix}/${name}`, new Uint8Array(readFileSync(path.join(MINI_DIR, name)))]));

/** The netlist `kicad-cli` exported for the project. */
export const readMiniGolden = (): GoldenNetlist => JSON.parse(readFileSync(path.join(MINI_DIR, "mini.golden.json"), "utf8")) as GoldenNetlist;

/** Imports the mini fixture project, with files replaced or added, and loads it as the viewer does. */
export async function loadMini(files: Record<string, string> = {}): Promise<LoadedProject> {
  const bundle = await buildBundle({
    id: "mini",
    name: "mini",
    source: { kind: "directory", name: "mini" },
    read: (file) => files[file] ?? readMini(file),
    defaultDrawingSheet: DEFAULT_DRAWING_SHEET,
  });
  return loadProject({ bundle: async (file) => JSON.parse(bundle.files.get(file)!) as unknown });
}
