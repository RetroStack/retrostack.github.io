import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { loadProject, type LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";

const DIR = path.join(process.cwd(), "test-fixtures/schematics/kicad/mini");

/** Reads a file of the mini fixture project. */
export const readMini = (file: string) => (existsSync(path.join(DIR, file)) ? readFileSync(path.join(DIR, file), "utf8") : undefined);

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
