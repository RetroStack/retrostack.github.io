import { stripExtension } from "@/core/vfs/lib/path";
import type { VfsNode } from "@/core/vfs/lib/types";
import type { LibraryItemBase } from "@/core/library/lib/types";
import type { BundleSource, ProjectIndexEntry, ProjectIndexFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { entryFromFacets, PROJECT_EXTENSION, PROJECTS_FOLDER } from "@/tools/schematics/lib/storage/projectFiles";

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
  return `/tools/schematics/view/?file=${encodeURIComponent(fileId)}`;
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
    hasBoard: (entry?.stats.footprints ?? 0) > 0,
    href: builtIn ? `/tools/schematics/${projectId}/` : importedProjectHref(node.id),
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

/** "1 part", "230 parts". */
export const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/** The size of a project as the card shows it; footprints only for a project with a board. */
export function projectStatsLine(item: Pick<ProjectListItem, "stats" | "hasBoard">): string | undefined {
  if (!item.stats) return undefined;
  const { sheets = 0, parts = 0, nets = 0, footprints = 0 } = item.stats;
  return [countOf(sheets, "sheet"), countOf(parts, "part"), countOf(nets, "net"), ...(item.hasBoard ? [countOf(footprints, "footprint")] : [])].join(" · ");
}
