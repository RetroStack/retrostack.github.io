import { InflateLimitError, unzipCapped } from "@/core/lib/inflateCapped";
import type { ProjectFolder } from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";
import { checkProjectDocument, type ProjectDocument } from "@/tools/schematics/lib/storage/projectDocument";

/** One KiCad project found among the files: a .kicad_pro and the folder around it. */
export interface ProjectCandidate {
  /** The .kicad_pro's path among the files, which names this project to the import worker. */
  path: string;
  /** The .kicad_pro's name without extension. */
  name: string;
  /** Where the .kicad_pro sits, relative to the top of the zip or folder; "" at the top. */
  dir: string;
  folder: ProjectFolder;
}

/** What the user picked, read: KiCad projects to import, or a project file to keep as it is. */
export type ProjectSourceFiles =
  | { kind: "projects"; sourceName: string; texts: ReadonlyMap<string, string>; candidates: ProjectCandidate[] }
  | { kind: "document"; name: string; document: ProjectDocument };

/** The files the importer reads; nothing else in a zip or folder is decompressed or read. */
const KICAD_FILE = /\.(kicad_pro|kicad_sch|kicad_pcb|kicad_wks)$/i;

/** macOS adds resource forks to zips it makes; they share the real files' names. */
const isNoise = (path: string) => path.startsWith("__MACOSX/") || /(^|\/)\._/.test(path);

/**
 * Text as Node's readFileSync(file, "utf8") gives it, byte-order mark included, so a file's
 * hash in the bundle matches the importer's.
 */
const decode = (bytes: Uint8Array) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);

/** `path` joined onto `dir`, with "." and ".." resolved; undefined when it climbs out of the top. */
function resolvePath(dir: string, path: string): string | undefined {
  const parts: string[] = [];
  for (const part of [...dir.split("/"), ...path.split("/")]) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (parts.length === 0) return undefined;
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}

const dirOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")));
const baseOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Every .kicad_pro among the files, each with its folder as the importer sees one. */
export function projectCandidates(texts: ReadonlyMap<string, string>): ProjectCandidate[] {
  const paths = [...texts.keys()];
  return paths
    .filter((path) => path.toLowerCase().endsWith(".kicad_pro"))
    .sort((a, b) => a.localeCompare(b))
    .map((pro) => {
      const dir = dirOf(pro);
      return {
        path: pro,
        name: baseOf(pro).replace(/\.kicad_pro$/i, ""),
        dir,
        folder: {
          names: paths.filter((path) => dirOf(path) === dir).map(baseOf),
          read: (path: string) => {
            const full = resolvePath(dir, path);
            return full === undefined ? undefined : texts.get(full);
          },
        },
      };
    });
}

function projectsFrom(sourceName: string, texts: Map<string, string>): ProjectSourceFiles {
  const candidates = projectCandidates(texts);
  if (candidates.length === 0) throw new Error(`No KiCad project (.kicad_pro) in ${sourceName}.`);
  return { kind: "projects", sourceName, texts, candidates };
}

/**
 * What an archive's KiCad files may unpack to. A board with every zone filled
 * is tens of megabytes; these sit above any project and well below what a
 * few kilobytes of crafted zip would otherwise ask the page to hold.
 */
const ZIP_LIMITS = { maxEntryBytes: 64 * 1024 * 1024, maxTotalBytes: 128 * 1024 * 1024, maxEntries: 2000 };

async function readZip(file: File): Promise<ProjectSourceFiles> {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipCapped(new Uint8Array(await file.arrayBuffer()), { ...ZIP_LIMITS, filter: (name) => KICAD_FILE.test(name) && !isNoise(name) });
  } catch (error) {
    if (error instanceof InflateLimitError) throw new Error(`${file.name} is too large to import: ${error.message}.`);
    throw new Error(`${file.name} could not be read as a zip archive.`);
  }
  return projectsFrom(file.name, new Map(Object.entries(entries).map(([path, bytes]) => [path, decode(bytes)])));
}

async function readFolder(files: readonly File[]): Promise<ProjectSourceFiles> {
  const relative = (file: File) => (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
  const texts = new Map<string, string>();
  for (const file of files) {
    const path = relative(file);
    if (KICAD_FILE.test(path) && !isNoise(path)) texts.set(path, decode(new Uint8Array(await file.arrayBuffer())));
  }
  return projectsFrom(relative(files[0]!).split("/")[0] || "the folder", texts);
}

async function readDocument(file: File): Promise<ProjectSourceFiles> {
  let data: unknown;
  try {
    data = JSON.parse(decode(new Uint8Array(await file.arrayBuffer())));
  } catch {
    throw new Error(`${file.name} is not valid JSON.`);
  }
  return { kind: "document", name: file.name, document: checkProjectDocument(data) };
}

/**
 * Reads what the user picked for import: one .zip (a KiCad archive, or a repository as GitHub
 * downloads it), a folder's files, or one .kicad.json saved from this tool.
 */
export async function readProjectFiles(files: readonly File[]): Promise<ProjectSourceFiles> {
  if (files.length === 0) throw new Error("No files were chosen.");
  const [first] = files as [File];
  const isFolder = files.some((file) => (file as File & { webkitRelativePath?: string }).webkitRelativePath);
  if (isFolder) return readFolder(files);
  if (files.length > 1) throw new Error("Choose one .zip or .kicad.json file, or a folder.");
  if (/\.zip$/i.test(first.name)) return readZip(first);
  if (/\.kicad\.json$/i.test(first.name)) return readDocument(first);
  throw new Error(`${first.name} is not a .zip, a .kicad.json or a folder.`);
}
