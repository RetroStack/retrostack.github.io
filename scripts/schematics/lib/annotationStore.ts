import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ANNOTATIONS_FORMAT_VERSION, checkAnnotationsFile, formatAnchor, isAnnotationId, type Anchor, type Annotation, type AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";
import { createAnchorResolver } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { checkBundleFile, crossRefFromFile, netlistFromFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { HOSTED_DATA_DIR } from "@/tools/schematics/lib/pinnedProjects";

/** Where a project's annotations live; imports never write here. */
export const annotationsDir = (project: string) => path.join(HOSTED_DATA_DIR, project, "annotations");

function readAnnotations(project: string): AnnotationsFile {
  const file = path.join(annotationsDir(project), "index.json");
  if (!existsSync(file)) return { formatVersion: ANNOTATIONS_FORMAT_VERSION, kind: "annotations", items: [] };
  return checkAnnotationsFile(JSON.parse(readFileSync(file, "utf8")));
}

/**
 * Throws unless an annotation may be saved under this id: it has to be an id,
 * and free, unless the one that holds it is to be replaced. Returns the
 * annotation a replacement takes the place of.
 *
 * To be asked before anything is written. A picture used to be copied into
 * the project first, so a note refused for its id had already overwritten
 * the committed picture of the note that held it.
 */
export function assertCanSave(project: string, id: string, replace: boolean): Annotation | undefined {
  if (!isAnnotationId(id)) throw new Error(`The id ${JSON.stringify(id)} must be lowercase letters, digits and dashes; give one with --id`);
  const existing = readAnnotations(project).items.find((item) => item.id === id);
  if (existing && !replace) throw new Error(`Annotation "${id}" already exists; pass --replace to overwrite it`);
  return existing;
}

/** Adds an annotation to the project's index, or replaces the one with its id when asked to. */
export function saveAnnotation(project: string, annotation: Annotation, replace: boolean): void {
  assertCanSave(project, annotation.id, replace);
  const file = readAnnotations(project);
  const at = file.items.findIndex((item) => item.id === annotation.id);
  const items = at >= 0 ? file.items.with(at, annotation) : [...file.items, annotation];
  const updated = checkAnnotationsFile({ ...file, items });
  mkdirSync(annotationsDir(project), { recursive: true });
  writeFileSync(path.join(annotationsDir(project), "index.json"), `${JSON.stringify(updated, null, 2)}\n`);
}

/** A note as `schematics:note` takes it; `image` is the path of a picture to copy in. */
export interface NoteInput {
  id: string;
  title: string;
  text?: string;
  date?: string;
  anchors: Anchor[];
  image?: string;
  synthetic?: boolean;
}

/** A picture is opened in a tab of its own from the viewer, on the site's origin: only kinds that cannot carry a script. */
const PICTURE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"];

/**
 * The path of a picture as this store writes one: images/<id>.<kind>, and
 * nothing else. The path a stored annotation names comes from a file that is
 * only checked to hold text there, so it is not followed anywhere it could
 * lead: "../../…" in a hand-edited or contributed index would otherwise name
 * any file for removal.
 */
const OWN_PICTURE = /^images\/[a-z0-9][a-z0-9-]*\.(png|jpe?g|webp)$/;

/**
 * Saves a note, with its picture copied to annotations/images/<id>.<ext>.
 * Everything that can refuse the note is asked first, so a note that is
 * refused has written nothing. A picture the replaced note had, and the new
 * one does not name, is taken away with it.
 */
export function saveNote(project: string, note: NoteInput, replace: boolean): Annotation {
  const previous = assertCanSave(project, note.id, replace);
  const details = { title: note.title, ...(note.text && { text: note.text }), ...(note.date && { date: note.date }), anchors: note.anchors };
  let annotation: Annotation = { id: note.id, kind: "note", ...details };
  if (note.image !== undefined) {
    if (!existsSync(note.image)) throw new Error(`${note.image} not found`);
    const extension = path.extname(note.image).toLowerCase();
    if (!PICTURE_EXTENSIONS.includes(extension)) throw new Error(`${note.image} is not a picture this takes: .png, .jpg, .jpeg or .webp`);
    annotation = { id: note.id, kind: "image", ...details, image: `images/${note.id}${extension}`, provenance: note.synthetic ? "synthetic" : "measured" };
  }
  // The note by itself, as the file would hold it: refused here, nothing has been written.
  checkAnnotationsFile({ formatVersion: ANNOTATIONS_FORMAT_VERSION, kind: "annotations", items: [annotation] });

  if (annotation.kind === "image" && note.image !== undefined) {
    mkdirSync(path.join(annotationsDir(project), "images"), { recursive: true });
    copyFileSync(note.image, path.join(annotationsDir(project), annotation.image));
  }
  saveAnnotation(project, annotation, replace);
  const leftBehind = previous?.kind === "image" && (annotation.kind !== "image" || annotation.image !== previous.image) ? previous.image : undefined;
  if (leftBehind !== undefined && OWN_PICTURE.test(leftBehind)) {
    rmSync(path.join(annotationsDir(project), leftBehind), { force: true });
  }
  return annotation;
}

/** Throws, naming each one, when anchors do not fit the project's last import. */
export function checkAnchors(project: string, anchors: Anchor[]): void {
  const generated = path.join(HOSTED_DATA_DIR, project, "generated");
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
