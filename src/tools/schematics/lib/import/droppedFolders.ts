import { basenameOf } from "@/core/vfs/lib/path";

/**
 * A dropped folder's files, as the folder picker would have handed them over.
 *
 * A folder dropped on a page arrives as one file that cannot be read. Its
 * entries can be walked instead, which the drop gives while it is being
 * handled: a directory's reader hands its entries over a few at a time until
 * it has none, and a file entry gives its file when asked.
 */

/** How many files and folders a dropped folder is looked through for. A project has a few dozen; a home folder has no end. */
export const MAX_FOLDER_ENTRIES = 20_000;

/** Folders no project is in and thousands of files are: a repository's own, a Mac's resource forks. */
const SKIPPED_FOLDER = /^(\..*|__MACOSX)$/;

/** A file with its path in the folder on it, as the folder picker's files carry theirs. */
function withFolderPath(file: File, relativePath: string): File {
  Object.defineProperty(file, "webkitRelativePath", { value: relativePath });
  return file;
}

/** A folder's file from its text: its path in the folder on the file, as the folder picker hands one over. */
export function folderFile(relativePath: string, text: string): File {
  return withFolderPath(new File([text], basenameOf(`/${relativePath}`)), relativePath);
}

const entriesOf = (reader: FileSystemDirectoryReader) => new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
const fileOf = (entry: FileSystemFileEntry) => new Promise<File>((resolve, reject) => entry.file(resolve, reject));

/**
 * The files of dropped folders whose path `wanted` takes, each with its path from the folder
 * dropped, in the order of their paths. No other file is opened.
 */
export async function droppedFolderFiles(folders: readonly FileSystemDirectoryEntry[], wanted: (path: string) => boolean): Promise<File[]> {
  const files: File[] = [];
  const pending = [...folders];
  let seen = 0;
  for (let directory = pending.pop(); directory; directory = pending.pop()) {
    const reader = directory.createReader();
    for (let batch = await entriesOf(reader); batch.length > 0; batch = await entriesOf(reader)) {
      seen += batch.length;
      if (seen > MAX_FOLDER_ENTRIES) {
        throw new Error(`"${folders[0]!.name}" holds more than ${MAX_FOLDER_ENTRIES.toLocaleString("en-US")} files and folders. Drop the project's own folder.`);
      }
      for (const entry of batch) {
        // A leading slash stands for the drop itself: without it the path is the folder picker's.
        const path = entry.fullPath.replace(/^\//, "");
        if (entry.isDirectory) {
          if (!SKIPPED_FOLDER.test(entry.name)) pending.push(entry as FileSystemDirectoryEntry);
        } else if (wanted(path)) {
          files.push(withFolderPath(await fileOf(entry as FileSystemFileEntry), path));
        }
      }
    }
  }
  const pathOf = (file: File) => file.webkitRelativePath;
  return files.sort((a, b) => (pathOf(a) < pathOf(b) ? -1 : pathOf(a) > pathOf(b) ? 1 : 0));
}
