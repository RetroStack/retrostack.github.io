import { openHrefFor } from "@/core/vfs/lib/fileTypes";
import { stripExtension } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";
import type { LibraryItemBase } from "@/core/library/lib/types";
import { entryHasBoard, projectDisplayTitle, type BundleSource, type ProjectIndexEntry, type ProjectIndexFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { sourceLink } from "@/tools/schematics/lib/sourceLink";
import { entryFromFacets, PROJECT_EXTENSION, PROJECT_TYPE_ID, PROJECTS_FOLDER } from "@/tools/schematics/lib/storage/projectFiles";
import { formatCount } from "@/core/lib/utils/formatting";

/** The KiCad Viewer's library page. A link to a page below it ends in a slash, as the static export serves it. */
export const SCHEMATICS_PATH = "/tools/schematics";

export const SCHEMATICS_IMPORT_PATH = `${SCHEMATICS_PATH}/import/`;

/** Where a hosted project opens: at its own address. */
export function hostedProjectHref(projectId: string): string {
  return `${SCHEMATICS_PATH}/${projectId}/`;
}

/** One project in the library: a .kicad.json file, described by what it holds. */
export interface ProjectListItem extends LibraryItemBase {
  /** The file's path, for rename and delete. */
  path: string;
  origin: "built-in" | "imported";
  projectId: string;
  /** The KiCad project's own name. */
  projectName: string;
  title?: string;
  revision?: string;
  source?: BundleSource;
  /** Sheets, parts, nets and footprints; absent for a built-in while the hosted index is unknown. */
  stats?: Record<string, number>;
  hasBoard: boolean;
  /** Where the project opens: a hosted one at its own address, an imported one by its file. */
  href: string;
}

/** Where an imported project opens: by its file, as Files opens it. */
export function importedProjectHref(fileId: string): string {
  // The project file type has a route that opens it, so Files always has an address; the library stands in for the type's sake.
  return openHrefFor({ id: fileId, typeId: PROJECT_TYPE_ID }) ?? `${SCHEMATICS_PATH}/`;
}

/** A hosted project by its id. */
export function findHostedProject(index: ProjectIndexFile, projectId: string): ProjectIndexEntry | undefined {
  return index.projects.find((project) => project.id === projectId);
}

/** What a page outside the viewer shows of a hosted project. */
export interface HostedProjectSummary {
  id: string;
  title: string;
  revision?: string;
  /** Its size, as the library's card gives it. */
  statsLine: string;
  /** Where it was imported from. */
  source: { label: string; href?: string };
}

/** The hosted projects by id, each as a page outside the viewer lists it. */
export function hostedProjectSummaries(index: ProjectIndexFile): Map<string, HostedProjectSummary> {
  return new Map(
    index.projects.map((project) => [
      project.id,
      {
        id: project.id,
        title: projectDisplayTitle(project),
        ...(project.revision && { revision: project.revision }),
        statsLine: projectStatsLine({ stats: project.stats, hasBoard: entryHasBoard(project) }) ?? "",
        source: sourceLink(project.source),
      },
    ]),
  );
}

/** A card for one project file, described by `entry` when it is known. */
function itemFor(node: VfsNode, entry: ProjectIndexEntry | undefined): ProjectListItem {
  const builtIn = node.origin === "builtin";
  const projectId = builtIn ? node.builtinKey : (entry?.id ?? "");
  return {
    id: node.id,
    name: stripExtension(node.name, PROJECT_EXTENSION),
    path: node.path,
    isPinned: node.isPinned,
    isBuiltIn: builtIn,
    ...(node.locked && { isLocked: true }),
    createdAt: node.createdAt,
    updatedAt: node.updatedAt,
    tags: [...node.tags],
    origin: builtIn ? "built-in" : "imported",
    projectId,
    projectName: entry?.name ?? projectId,
    ...(entry?.title && { title: entry.title }),
    ...(entry?.revision && { revision: entry.revision }),
    ...(entry && { source: entry.source, stats: entry.stats }),
    hasBoard: entryHasBoard(entry),
    href: builtIn ? hostedProjectHref(projectId) : importedProjectHref(node.id),
  };
}

/**
 * The library's projects, from the project files in the file system.
 *
 * A built-in is described by the hosted index, which is derived at build time and never stored
 * in its file. One built-in project is listed once, even when two files carry it (a folder
 * renamed after seeding, then seeded again): the one in the projects folder, else the first.
 * Once the index has loaded, a built-in it no longer lists is hidden. Without the index they
 * are all listed, just without their details.
 */
export function projectItems(nodes: readonly VfsNode[], index: ProjectIndexFile | undefined): ProjectListItem[] {
  const hosted = new Map(index?.projects.map((entry) => [entry.id, entry]));
  const builtIns = new Map<string, VfsNode>();
  const items: ProjectListItem[] = [];
  for (const node of nodes) {
    if (node.kind !== "file") continue;
    if (node.origin !== "builtin") {
      items.push(itemFor(node, entryFromFacets(node.facets)));
      continue;
    }
    if (index && !hosted.has(node.builtinKey)) continue;
    const kept = builtIns.get(node.builtinKey);
    const inFolder = (candidate: VfsNode) => candidate.path.startsWith(`${PROJECTS_FOLDER}/`);
    if (!kept || (!inFolder(kept) && inFolder(node))) builtIns.set(node.builtinKey, node);
  }
  for (const [key, node] of builtIns) items.push(itemFor(node, hosted.get(key)));
  return items;
}

/** The notice for a hosted list that could not be read, on the page and in the agent's listing: `problem` is the cause. */
export function hostedProblemText(problem: string): string {
  return `The hosted projects could not be listed (${problem}). Projects you imported are still here.`;
}

/** What the library says of importing, on its button and in its empty state: every kind of file the import page takes. */
export const IMPORT_HINT = "Import a KiCad project from a .zip, a folder or a .kicad.json";

/** The size of a project as the card shows it; footprints only for a project with a board. */
export function projectStatsLine(item: Pick<ProjectListItem, "stats" | "hasBoard">): string | undefined {
  if (!item.stats) return undefined;
  const { sheets = 0, parts = 0, nets = 0, footprints = 0 } = item.stats;
  return [formatCount(sheets, "sheet"), formatCount(parts, "part"), formatCount(nets, "net"), ...(item.hasBoard ? [formatCount(footprints, "footprint")] : [])].join(" · ");
}
