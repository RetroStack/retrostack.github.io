import { payloadToBytes } from "@/core/vfs/lib/blob";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { isVfsError } from "@/core/vfs/lib/errors";
import { defaultFolderFor } from "@/core/vfs/lib/fileTypes";
import { freeFileName, joinPath, toValidName } from "@/core/vfs/lib/path";
import type { VfsFacets, VfsNode } from "@/core/vfs/lib/types";
import { licenseText, projectDisplayTitle, type ProjectIndexEntry, type ProjectIndexFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import type { ProjectBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { checkProjectDocument, embeddedProjectDocument, hostedProjectDocument, type ProjectDocument } from "@/tools/schematics/lib/storage/projectDocument";

/** The file type every KiCad project is stored under, and the tool that writes them. */
export const PROJECT_TYPE_ID = "kicad-project";
export const PROJECT_TOOL_ID = "schematics";
export const PROJECT_EXTENSION = "kicad.json";
export const PROJECTS_FOLDER = defaultFolderFor(PROJECT_TYPE_ID);

/** A hosted project's file is a link that never changes, so it is never re-seeded. */
const HOSTED_PROJECT_VERSION = 1;

/** Characters a file name cannot hold: the separators and control characters. */
export function projectFileName(entry: Pick<ProjectIndexEntry, "title" | "name">): string {
  return `${toValidName(projectDisplayTitle(entry), "KiCad project")}.${PROJECT_EXTENSION}`;
}

const LISTED_STATS = ["sheets", "parts", "nets", "footprints"] as const;

/**
 * What an imported project is listed by, kept as facets so the library never reads a payload of
 * several megabytes to draw a card. Thirteen at most of the sixteen a file may carry.
 */
export function importFacets(entry: ProjectIndexEntry): VfsFacets {
  const facets: Record<string, string | number> = { projectId: entry.id, name: entry.name, sourceKind: entry.source.kind };
  if (entry.title) facets.title = entry.title;
  if (entry.revision) facets.revision = entry.revision;
  if (entry.source.kind === "git") {
    const license = licenseText(entry.source.license);
    Object.assign(facets, { sourceName: entry.source.repository, commit: entry.source.commit, sourcePath: entry.source.path, ...(license && { license }) });
  } else facets.sourceName = entry.source.name;
  for (const stat of LISTED_STATS) facets[stat] = entry.stats[stat] ?? 0;
  return facets;
}

/** An imported project's summary, back from its facets. */
export function entryFromFacets(facets: VfsFacets): ProjectIndexEntry {
  const text = (key: string) => (typeof facets[key] === "string" ? (facets[key] as string) : undefined);
  const count = (key: string) => (typeof facets[key] === "number" ? (facets[key] as number) : 0);
  const license = licenseText(facets.license);
  const source: ProjectIndexEntry["source"] =
    facets.sourceKind === "git"
      ? { kind: "git", repository: text("sourceName") ?? "", commit: text("commit") ?? "", path: text("sourcePath") ?? "", ...(license && { license }) }
      : { kind: "directory", name: text("sourceName") ?? "" };
  return {
    id: text("projectId") ?? "",
    name: text("name") ?? "",
    ...(text("title") && { title: text("title") }),
    ...(text("revision") && { revision: text("revision") }),
    source,
    stats: Object.fromEntries(LISTED_STATS.map((stat) => [stat, count(stat)])),
  };
}

export interface SeedHostedProjectsResult {
  /** Projects given a file this time. */
  seeded: string[];
  /** Projects whose place a file the user saved already takes; they stay unseeded. */
  blocked: string[];
}

/**
 * Gives each hosted project a read-only file in the projects folder, named after its title.
 * One at a time, because the file system refuses a whole batch when one path is taken by a
 * user's file. A project that already has a file keeps it, wherever it has since moved.
 */
export async function seedHostedProjects(fs: FileSystem, index: ProjectIndexFile): Promise<SeedHostedProjectsResult> {
  const result: SeedHostedProjectsResult = { seeded: [], blocked: [] };
  const present = new Set(fs.search({ typeIds: [PROJECT_TYPE_ID] }).nodes.map((node) => node.builtinKey).filter(Boolean));
  for (const entry of index.projects) {
    if (present.has(entry.id)) continue;
    try {
      await fs.seedBuiltin(joinPath(PROJECTS_FOLDER, projectFileName(entry)), { encoding: "json", data: hostedProjectDocument(entry.id) }, {
        typeId: PROJECT_TYPE_ID,
        toolId: PROJECT_TOOL_ID,
        builtinKey: entry.id,
        builtinVersion: HOSTED_PROJECT_VERSION,
      });
      result.seeded.push(entry.id);
    } catch (error) {
      if (!isVfsError(error, "EXISTS")) throw error;
      result.blocked.push(entry.id);
    }
  }
  return result;
}

/**
 * Saves an imported project as a new file in the projects folder, under a name no file there
 * has yet. Resolves once the file is stored: a mainboard's bundle is several megabytes, past
 * what the write journal keeps, so until then a closing tab would lose it.
 */
export async function saveImportedProject(fs: FileSystem, bundle: Pick<ProjectBundle, "entry" | "files">): Promise<VfsNode> {
  await fs.ensureFolder(PROJECTS_FOLDER);
  const name = freeFileName(projectFileName(bundle.entry), PROJECT_EXTENSION, (candidate) => fs.exists(joinPath(PROJECTS_FOLDER, candidate)));
  return fs.writeFile(joinPath(PROJECTS_FOLDER, name), { encoding: "json", data: embeddedProjectDocument(bundle) }, {
    createOnly: true,
    typeId: PROJECT_TYPE_ID,
    toolId: PROJECT_TOOL_ID,
    facets: importFacets(bundle.entry),
  });
}

/** Reads a project file by its node id, and checks what it holds. */
export async function readProjectFile(fs: FileSystem, fileId: string): Promise<{ node: VfsNode; document: ProjectDocument }> {
  const file = await fs.readFileById(fileId);
  if (file.payload.encoding !== "json") throw new Error(`"${file.node.name}" is not a KiCad project file.`);
  return { node: file.node, document: checkProjectDocument(file.payload.data) };
}

/** What a project's file is saved as. */
export const PROJECT_FILE_MEDIA_TYPE = "application/json";

/** A project's file as a download holds it. */
export interface ProjectFileText {
  /** The file's name, with its extension. */
  name: string;
  text: string;
}

/**
 * A project's file by its node id, as Files' own download writes it out: the
 * import page takes it back, in this browser or another.
 */
export async function projectFileText(fs: FileSystem, fileId: string): Promise<ProjectFileText> {
  const file = await fs.readFileById(fileId);
  return { name: file.node.name, text: new TextDecoder().decode(payloadToBytes(file.payload)) };
}
