import { InflateLimitError, unzipCapped } from "@/core/lib/inflateCapped";
import { droppedFolderFiles } from "@/tools/schematics/lib/import/droppedFolders";
import { projectCandidates, type ProjectCandidate } from "@/tools/schematics/lib/kicad/bundle/projectCandidates";
import { checkProjectDocument, type ProjectDocument } from "@/tools/schematics/lib/storage/projectDocument";

/** What the user picked, read: KiCad projects to import, or a project file to keep as it is. */
export type ProjectSourceFiles =
  | { kind: "projects"; sourceName: string; texts: ReadonlyMap<string, string>; candidates: ProjectCandidate[] }
  | { kind: "document"; name: string; document: ProjectDocument };

/** The files the importer reads; nothing else in a zip or folder is decompressed or read. */
const KICAD_FILE = /\.(kicad_pro|kicad_sch|kicad_pcb|kicad_wks)$/i;

/** A KiCad 5 project's own files, which the importer does not read: their names are all that is looked at. */
const KICAD5_FILE = /\.(pro|sch)$/i;

/** macOS adds resource forks to zips it makes; they share the real files' names. */
const isNoise = (path: string) => path.startsWith("__MACOSX/") || /(^|\/)\._/.test(path);

/** Whether a path in a zip or folder is one the import looks at: KiCad's files, and a KiCad 5 project's by name. */
export const isProjectPath = (path: string) => !isNoise(path) && (KICAD_FILE.test(path) || KICAD5_FILE.test(path));

/**
 * Text as Node's readFileSync(file, "utf8") gives it, byte-order mark included, so a file's
 * hash in the bundle matches the importer's.
 */
const decode = (bytes: Uint8Array) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);

/**
 * The projects among the files. `older` is the names of the KiCad 5 files seen beside them: with no
 * project of today, they say what the files are and what to do. Beside one, they are leftovers.
 */
function projectsFrom(sourceName: string, texts: Map<string, string>, older: readonly string[] = []): ProjectSourceFiles {
  const candidates = projectCandidates(texts);
  if (candidates.length === 0) {
    const project = older.find((name) => /\.pro$/i.test(name)) ?? older[0];
    if (project) throw new Error(`${sourceName} is a KiCad 5 project (${baseName(project)}). Open and save it in KiCad 6 or later, then import it.`);
    throw new Error(`No KiCad project (.kicad_pro) in ${sourceName}.`);
  }
  return { kind: "projects", sourceName, texts, candidates };
}

const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/**
 * What an archive's KiCad files may unpack to. A board with every zone filled
 * is tens of megabytes; these sit above any project and well below what a
 * few kilobytes of crafted zip would otherwise ask the page to hold.
 */
const ZIP_LIMITS = { maxEntryBytes: 64 * 1024 * 1024, maxTotalBytes: 128 * 1024 * 1024, maxEntries: 2000 };

async function readZip(file: File): Promise<ProjectSourceFiles> {
  let entries: Record<string, Uint8Array>;
  const older: string[] = [];
  try {
    entries = unzipCapped(new Uint8Array(await file.arrayBuffer()), {
      ...ZIP_LIMITS,
      filter: (name) => {
        if (isNoise(name)) return false;
        // Named, never decompressed.
        if (KICAD5_FILE.test(name)) older.push(name);
        return KICAD_FILE.test(name);
      },
    });
  } catch (error) {
    if (error instanceof InflateLimitError) throw new Error(`${file.name} is too large to import: ${error.message}.`);
    throw new Error(`${file.name} could not be read as a zip archive.`);
  }
  return projectsFrom(file.name, new Map(Object.entries(entries).map(([path, bytes]) => [path, decode(bytes)])), older);
}

async function readFolder(files: readonly File[]): Promise<ProjectSourceFiles> {
  const relative = (file: File) => (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
  const texts = new Map<string, string>();
  const older: string[] = [];
  for (const file of files) {
    const path = relative(file);
    if (isNoise(path)) continue;
    if (KICAD_FILE.test(path)) texts.set(path, decode(new Uint8Array(await file.arrayBuffer())));
    else if (KICAD5_FILE.test(path)) older.push(path);
  }
  return projectsFrom(relative(files[0]!).split("/")[0] || "the folder", texts, older);
}

const WHAT_IS_TAKEN = "Choose one .zip, one .kicad.json, a .kicad_sch (with the .kicad_pcb of the same name, if it has one), or a folder.";

/**
 * A schematic file by itself, with its board if it came along: a project of the schematic's name.
 * The project file a project needs is made up here, with no settings, and nowhere else: the
 * import says in its report that the settings are KiCad's defaults.
 */
async function readLooseFiles(files: readonly File[]): Promise<ProjectSourceFiles> {
  const schematics = files.filter((file) => /\.kicad_sch$/.test(file.name));
  const boards = files.filter((file) => /\.kicad_pcb$/.test(file.name));
  const [schematic] = schematics;
  if (!schematic) throw new Error(`${boards[0]!.name} is a board alone. Choose its schematic (.kicad_sch) with it.`);
  if (schematics.length > 1 || boards.length > 1 || schematics.length + boards.length !== files.length) throw new Error(WHAT_IS_TAKEN);
  const name = schematic.name.replace(/\.kicad_sch$/, "");
  const [board] = boards;
  if (board && board.name !== `${name}.kicad_pcb`) throw new Error(`${board.name} is not ${schematic.name}'s board: a board goes with the schematic of the same name.`);
  const texts = new Map([[schematic.name, decode(new Uint8Array(await schematic.arrayBuffer()))]]);
  if (board) texts.set(board.name, decode(new Uint8Array(await board.arrayBuffer())));
  texts.set(`${name}.kicad_pro`, "{}");
  return projectsFrom(schematic.name, texts);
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
 * Reads dropped folders: the project in them, as if they had been chosen with the folder
 * picker. A folder with nothing of KiCad's in it is said to hold no project, by its name.
 */
export async function readDroppedFolders(folders: readonly FileSystemDirectoryEntry[]): Promise<ProjectSourceFiles> {
  const files = await droppedFolderFiles(folders, isProjectPath);
  if (files.length === 0) throw new Error(`No KiCad project (.kicad_pro) in ${folders[0]?.name || "the folder"}.`);
  return readFolder(files);
}

/**
 * Reads what the user picked for import: one .zip (a KiCad archive, or a repository as GitHub
 * downloads it), a folder's files, one .kicad.json downloaded from this tool, or a schematic file by
 * itself, with its board if it has one.
 */
export async function readProjectFiles(files: readonly File[]): Promise<ProjectSourceFiles> {
  if (files.length === 0) throw new Error("No files were chosen.");
  const [first] = files as [File];
  const isFolder = files.some((file) => (file as File & { webkitRelativePath?: string }).webkitRelativePath);
  if (isFolder) return readFolder(files);
  if (files.some((file) => /\.kicad_(sch|pcb)$/.test(file.name))) return readLooseFiles(files);
  if (files.length > 1) throw new Error(WHAT_IS_TAKEN);
  if (/\.zip$/i.test(first.name)) return readZip(first);
  if (/\.kicad\.json$/i.test(first.name)) return readDocument(first);
  throw new Error(`${first.name} is not a .zip, a .kicad.json, a .kicad_sch or a folder.`);
}
