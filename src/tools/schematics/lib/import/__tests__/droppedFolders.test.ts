/**
 * A dropped folder's KiCad files.
 *
 * A folder dropped on the import page arrives as one unreadable file, and
 * the page said to choose it with the button. Its entries can be walked:
 * a directory's reader hands them over a few at a time until it has none.
 */
import { droppedFolderFiles, folderFile, MAX_FOLDER_ENTRIES } from "@/tools/schematics/lib/import/droppedFolders";
import { isProjectPath } from "@/tools/schematics/lib/import/readProjectFiles";
import { fakeFolder } from "@/tools/schematics/testing/folderEntries";

const relative = (file: File) => (file as File & { webkitRelativePath: string }).webkitRelativePath;
const text = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });

describe("droppedFolderFiles", () => {
  it("finds the KiCad files of a folder and the folders in it, each with its path from the folder dropped", async () => {
    const folder = fakeFolder("board", {
      "README.md": "# Board",
      "amp.kicad_pro": "{}",
      "amp.kicad_sch": "(kicad_sch)",
      gerbers: { "amp.gbr": "G04*" },
      sheets: { "power.kicad_sch": "(kicad_sch power)", deeper: { "io.kicad_sch": "(kicad_sch io)" } },
    });

    const files = await droppedFolderFiles([folder.entry], isProjectPath);

    expect(files.map(relative)).toEqual(["board/amp.kicad_pro", "board/amp.kicad_sch", "board/sheets/deeper/io.kicad_sch", "board/sheets/power.kicad_sch"]);
    expect(files.map((file) => file.name)).toEqual(["amp.kicad_pro", "amp.kicad_sch", "io.kicad_sch", "power.kicad_sch"]);
    expect(await text(files[3]!)).toBe("(kicad_sch power)");
  });

  it("asks a directory for its entries until it has none, and opens only the files that are wanted", async () => {
    const folder = fakeFolder("board", { "a.kicad_sch": "a", "b.txt": "b", "c.kicad_sch": "c", "d.png": "d", "e.kicad_pro": "{}" });

    const files = await droppedFolderFiles([folder.entry], isProjectPath);

    expect(files).toHaveLength(3);
    // Five entries, two at a time, and one more read that says there are no more.
    expect(folder.reads).toBe(4);
    expect(folder.opened.sort()).toEqual(["/board/a.kicad_sch", "/board/c.kicad_sch", "/board/e.kicad_pro"]);
  });

  it("does not go into a repository's own folders or a Mac's, where no project is and thousands of files are", async () => {
    const folder = fakeFolder("repo", {
      ".git": { objects: { "x.kicad_sch": "never" } },
      __MACOSX: { "._amp.kicad_sch": "never" },
      "._amp.kicad_sch": "never",
      "amp.kicad_sch": "(kicad_sch)",
    });

    expect((await droppedFolderFiles([folder.entry], isProjectPath)).map(relative)).toEqual(["repo/amp.kicad_sch"]);
  });

  it("takes several folders dropped together, each under its own name", async () => {
    const one = fakeFolder("one", { "a.kicad_pro": "{}" });
    const two = fakeFolder("two", { "b.kicad_pro": "{}" });

    expect((await droppedFolderFiles([two.entry, one.entry], isProjectPath)).map(relative)).toEqual(["one/a.kicad_pro", "two/b.kicad_pro"]);
  });

  it("gives up on a folder with more entries than it will look through, and says to drop the project's own", async () => {
    const many: Record<string, string> = {};
    for (let i = 0; i <= MAX_FOLDER_ENTRIES; i++) many[`f${i}.txt`] = "";
    const folder = fakeFolder("home", many);

    await expect(droppedFolderFiles([folder.entry], isProjectPath)).rejects.toThrow('"home" holds more than 20,000 files and folders. Drop the project\'s own folder.');
    expect(folder.opened).toEqual([]);
  });

  it("fails when the browser cannot read a folder, with the browser's reason", async () => {
    const folder = fakeFolder("board", {});
    (folder.entry as unknown as { createReader: () => unknown }).createReader = () => ({ readEntries: (_: unknown, reject: (error: Error) => void) => reject(new Error("NotReadableError")) });

    await expect(droppedFolderFiles([folder.entry], isProjectPath)).rejects.toThrow("NotReadableError");
  });
});

describe("folderFile", () => {
  it("is a file named by the last part of its path, which it carries as the folder picker's files do", async () => {
    const file = folderFile("board/sheets/power.kicad_sch", "(kicad_sch)");

    expect(file.name).toBe("power.kicad_sch");
    expect(relative(file)).toBe("board/sheets/power.kicad_sch");
    expect(await text(file)).toBe("(kicad_sch)");
  });
});

describe("isProjectPath", () => {
  it("is true of KiCad's files, and of a KiCad 5 project's, whose names say what the folder is", () => {
    for (const path of ["a.kicad_pro", "x/a.kicad_sch", "a.kicad_pcb", "a.kicad_wks", "old/amp.pro", "old/amp.sch"]) expect(isProjectPath(path)).toBe(true);
    for (const path of ["README.md", "a.gbr", "__MACOSX/a.kicad_sch", "x/._a.kicad_sch", "a.kicad_sch.bak"]) expect(isProjectPath(path)).toBe(false);
  });
});
