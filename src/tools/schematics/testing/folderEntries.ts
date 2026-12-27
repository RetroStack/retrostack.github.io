/**
 * A dropped folder as the browser hands it over, for tests: directory and
 * file entries that answer as `DataTransferItem.webkitGetAsEntry()`'s do. A
 * directory's reader gives its entries a few at a time and then none, as a
 * browser's does.
 */

export interface FolderTree {
  [name: string]: string | FolderTree;
}

export interface FakeFolder {
  entry: FileSystemDirectoryEntry;
  /** The paths whose file was asked for, in the order asked. */
  opened: string[];
  /** How many times a directory's reader was asked for more. */
  reads: number;
}

/** How many entries a reader gives at a time. */
const BATCH = 2;

export function fakeFolder(name: string, tree: FolderTree): FakeFolder {
  const folder: FakeFolder = { entry: undefined as never, opened: [], reads: 0 };
  const directory = (dirName: string, fullPath: string, children: FolderTree): FileSystemDirectoryEntry => {
    const entries = Object.entries(children).map(([childName, child]): FileSystemEntry => {
      const childPath = `${fullPath}/${childName}`;
      if (typeof child !== "string") return directory(childName, childPath, child);
      const file = {
        isFile: true,
        isDirectory: false,
        name: childName,
        fullPath: childPath,
        file: (resolve: (file: File) => void) => {
          folder.opened.push(childPath);
          resolve(new File([child], childName));
        },
      };
      return file as unknown as FileSystemEntry;
    });
    const entry = {
      isFile: false,
      isDirectory: true,
      name: dirName,
      fullPath,
      createReader: () => {
        let given = 0;
        return {
          readEntries: (resolve: (batch: FileSystemEntry[]) => void) => {
            folder.reads += 1;
            const batch = entries.slice(given, given + BATCH);
            given += batch.length;
            resolve(batch);
          },
        };
      },
    };
    return entry as unknown as FileSystemDirectoryEntry;
  };
  folder.entry = directory(name, `/${name}`, tree);
  return folder;
}

/** What a drop event carries for a dropped folder: an item that gives the folder's entry, and no files a page can read. */
export const droppedFolder = (folder: FakeFolder) => ({ items: [{ kind: "file", webkitGetAsEntry: () => folder.entry }], files: [new File([], folder.entry.name)] });
