import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ANNOTATIONS_FORMAT_VERSION, checkAnnotationsFile, formatAnchor, type Anchor, type Annotation, type AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";
import { createAnchorResolver } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { checkBundleFile, crossRefFromFile, netlistFromFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";

export const PROJECTS_DIR = path.join("public", "data", "schematics");

/** Where a project's annotations live; imports never write here. */
export const annotationsDir = (project: string) => path.join(PROJECTS_DIR, project, "annotations");

function readAnnotations(project: string): AnnotationsFile {
  const file = path.join(annotationsDir(project), "index.json");
  if (!existsSync(file)) return { formatVersion: ANNOTATIONS_FORMAT_VERSION, kind: "annotations", items: [] };
  return checkAnnotationsFile(JSON.parse(readFileSync(file, "utf8")));
}

/** Adds an annotation to the project's index, or replaces the one with its id when asked to. */
export function saveAnnotation(project: string, annotation: Annotation, replace: boolean): void {
  const file = readAnnotations(project);
  const at = file.items.findIndex((item) => item.id === annotation.id);
  if (at >= 0 && !replace) throw new Error(`Annotation "${annotation.id}" already exists; pass --replace to overwrite it`);
  const items = at >= 0 ? file.items.with(at, annotation) : [...file.items, annotation];
  const updated = checkAnnotationsFile({ ...file, items });
  mkdirSync(annotationsDir(project), { recursive: true });
  writeFileSync(path.join(annotationsDir(project), "index.json"), `${JSON.stringify(updated, null, 2)}\n`);
}

/** Throws, naming each one, when anchors do not fit the project's last import. */
export function checkAnchors(project: string, anchors: Anchor[]): void {
  const generated = path.join(PROJECTS_DIR, project, "generated");
  if (!existsSync(path.join(generated, "netlist.json"))) throw new Error(`Project "${project}" has not been imported yet (no ${generated})`);
  const read = (name: string): unknown => JSON.parse(readFileSync(path.join(generated, name), "utf8"));
  const has = (name: string) => existsSync(path.join(generated, name));
  const resolve = createAnchorResolver({
    netlist: netlistFromFile(checkBundleFile(read("netlist.json"), "netlist")),
    board: has("board.json") ? checkBundleFile(read("board.json"), "board") : undefined,
    crossRef: has("crossref.json") ? crossRefFromFile(checkBundleFile(read("crossref.json"), "crossref")) : undefined,
  });
  const problems = anchors.flatMap((anchor) => {
    const resolution = resolve(anchor);
    return resolution.ok ? [] : [`${formatAnchor(anchor)}: ${resolution.reason}`];
  });
  if (problems.length > 0) throw new Error(`These anchors do not fit the design:\n  ${problems.join("\n  ")}`);
}
