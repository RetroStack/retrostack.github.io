import type { BundleSource, ProjectIndexEntry } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import type { ProjectBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { checkHostedProjectId, checkProjectId } from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";
import type { ProjectReader } from "@/tools/schematics/lib/viewer/loadProject";
import { embeddedReader, hostedReader } from "@/tools/schematics/lib/viewer/projectReader";

/**
 * A KiCad project as a `.kicad.json` file in the virtual file system.
 *
 * A built-in project's file links to the bundle the site hosts under /data/schematics/<id>/:
 * a few bytes that follow the site's copy of the design, notes and captures included. An
 * imported project's file embeds its bundle, each file of generated/ as the stable-JSON text
 * the importer writes, so a project imported in the browser and by the CLI are the same
 * bytes. An embedded project keeps no notes. Its import report is one of those files.
 */
export const PROJECT_DOCUMENT_KIND = "kicad-project";
export const PROJECT_DOCUMENT_FORMAT_VERSION = 1;

export type ProjectDocumentBundle =
  | { location: "hosted"; projectId: string }
  | { location: "embedded"; entry: ProjectIndexEntry; files: Record<string, string> };

export interface ProjectDocument {
  formatVersion: typeof PROJECT_DOCUMENT_FORMAT_VERSION;
  kind: typeof PROJECT_DOCUMENT_KIND;
  bundle: ProjectDocumentBundle;
}

/** A built-in project's file: a link to its hosted bundle. */
export function hostedProjectDocument(projectId: string): ProjectDocument {
  return { formatVersion: PROJECT_DOCUMENT_FORMAT_VERSION, kind: PROJECT_DOCUMENT_KIND, bundle: { location: "hosted", projectId: checkHostedProjectId(projectId) } };
}

/** An imported project's file: its bundle, file by file. */
export function embeddedProjectDocument(bundle: Pick<ProjectBundle, "entry" | "files">): ProjectDocument {
  return {
    formatVersion: PROJECT_DOCUMENT_FORMAT_VERSION,
    kind: PROJECT_DOCUMENT_KIND,
    bundle: { location: "embedded", entry: bundle.entry, files: Object.fromEntries(bundle.files) },
  };
}

type Data = Record<string, unknown>;
const isData = (value: unknown): value is Data => typeof value === "object" && value !== null && !Array.isArray(value);
const isOptionalString = (value: unknown) => value === undefined || typeof value === "string";

function checkSource(value: unknown): BundleSource {
  if (isData(value) && value.kind === "git" && typeof value.repository === "string" && typeof value.commit === "string" && typeof value.path === "string") {
    return { kind: "git", repository: value.repository, commit: value.commit, path: value.path };
  }
  if (isData(value) && value.kind === "directory" && typeof value.name === "string") return { kind: "directory", name: value.name };
  throw new Error("The project file does not say where the design came from.");
}

function checkEntry(value: unknown): ProjectIndexEntry {
  if (!isData(value) || typeof value.id !== "string" || typeof value.name !== "string" || !isOptionalString(value.title) || !isOptionalString(value.revision)) {
    throw new Error("The project file's summary is missing or damaged.");
  }
  const { stats } = value;
  if (!isData(stats) || !Object.values(stats).every((count) => typeof count === "number" && Number.isFinite(count))) {
    throw new Error("The project file's statistics are missing or damaged.");
  }
  return {
    id: checkProjectId(value.id),
    name: value.name,
    ...(value.title !== undefined && { title: value.title as string }),
    ...(value.revision !== undefined && { revision: value.revision as string }),
    source: checkSource(value.source),
    stats: stats as Record<string, number>,
  };
}

/** Checks what a `.kicad.json` file holds; such a file can come from anywhere. */
export function checkProjectDocument(data: unknown): ProjectDocument {
  if (!isData(data) || data.kind !== PROJECT_DOCUMENT_KIND) throw new Error("This is not a KiCad project file.");
  if (data.formatVersion !== PROJECT_DOCUMENT_FORMAT_VERSION) {
    throw new Error(`Unsupported KiCad project file version ${String(data.formatVersion)}; this viewer reads version ${PROJECT_DOCUMENT_FORMAT_VERSION}.`);
  }
  const { bundle } = data;
  if (isData(bundle) && bundle.location === "hosted") {
    if (typeof bundle.projectId !== "string") throw new Error("The project file links to no project.");
    return hostedProjectDocument(bundle.projectId);
  }
  if (isData(bundle) && bundle.location === "embedded") {
    const { files } = bundle;
    if (!isData(files) || !Object.values(files).every((text) => typeof text === "string")) throw new Error("The project file's bundle is damaged.");
    if (!Object.hasOwn(files, "project.json")) throw new Error("The project file's bundle has no project.json.");
    return { formatVersion: PROJECT_DOCUMENT_FORMAT_VERSION, kind: PROJECT_DOCUMENT_KIND, bundle: { location: "embedded", entry: checkEntry(bundle.entry), files: files as Record<string, string> } };
  }
  throw new Error("The project file neither links to a hosted project nor holds one.");
}

/** Where a project file's bundle is read from. */
export function readerForDocument(document: ProjectDocument, fetchImpl?: typeof fetch): ProjectReader {
  const { bundle } = document;
  return bundle.location === "hosted" ? hostedReader(bundle.projectId, fetchImpl) : embeddedReader(bundle.files);
}
