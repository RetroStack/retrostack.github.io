/**
 * Everything in Files, as one archive.
 *
 * Files gave out one file at a time, and no folder at all. The dialog that
 * offers to reset a damaged store tells the user to download what they need
 * first, which for a library of any size was not something they could do.
 */

import { unzipSync } from "fflate";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import { zipOfFolder } from "../archive";

let fs: FileSystem;

beforeEach(async () => {
  fs = await createMemoryFileSystem();
  await fs.writeFile("/Character ROMs/pet.chr", { encoding: "bytes", data: new Uint8Array([0, 1, 254, 255]) }, { createParents: true, typeId: "character-rom" });
  await fs.writeFile("/Songs/Drafts/intro.rsong.json", { encoding: "json", data: { bpm: 120, tracks: [] } }, { createParents: true, typeId: "song" });
  await fs.writeFile("/Songs/notes.txt", { encoding: "text", data: "Remember the bridge: Brücke." });
  await fs.writeFile("/loose.bin", { encoding: "bytes", data: new Uint8Array([7]) });
  await fs.createFolder("/Empty");
});

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe("an archive of everything in Files", () => {
  it("holds every file under its folders, each with the bytes a download of it alone would have", async () => {
    const { bytes, files } = await zipOfFolder(fs);

    const entries = unzipSync(bytes);
    expect(files).toBe(4);
    expect(Object.keys(entries).filter((name) => !name.endsWith("/")).sort()).toEqual([
      "Character ROMs/pet.chr",
      "Songs/Drafts/intro.rsong.json",
      "Songs/notes.txt",
      "loose.bin",
    ]);
    // Bytes as bytes: written as text, a ROM comes out corrupt with nothing to say so.
    expect([...entries["Character ROMs/pet.chr"]!]).toEqual([0, 1, 254, 255]);
    expect(text(entries["Songs/notes.txt"]!)).toBe("Remember the bridge: Brücke.");
    // JSON as the single download writes it, so the file reads the same either way.
    expect(text(entries["Songs/Drafts/intro.rsong.json"]!)).toBe(JSON.stringify({ bpm: 120, tracks: [] }, null, 2));
  });

  it("keeps a folder with nothing in it, so the archive has the library's shape", async () => {
    const entries = unzipSync((await zipOfFolder(fs)).bytes);

    expect(Object.keys(entries)).toContain("Empty/");
    expect(entries["Empty/"]).toHaveLength(0);
  });

  it("is of one folder when asked, under that folder's name", async () => {
    const { bytes, files } = await zipOfFolder(fs, "/Songs");

    expect(files).toBe(2);
    expect(Object.keys(unzipSync(bytes)).filter((name) => !name.endsWith("/")).sort()).toEqual(["Songs/Drafts/intro.rsong.json", "Songs/notes.txt"]);
  });

  it("includes built-in files: they are in Files, and a reset takes them with the rest", async () => {
    await fs.seedBuiltin("/Character ROMs/c64.chr", { encoding: "bytes", data: new Uint8Array([9]) }, { typeId: "character-rom", builtinKey: "c64", builtinVersion: 1 });

    const entries = unzipSync((await zipOfFolder(fs)).bytes);

    expect([...entries["Character ROMs/c64.chr"]!]).toEqual([9]);
  });

  it("is an archive with nothing in it for a store with no files", async () => {
    const empty = await createMemoryFileSystem();

    const { bytes, files } = await zipOfFolder(empty);

    expect(files).toBe(0);
    expect(Object.keys(unzipSync(bytes))).toEqual([]);
  });

  it("says a folder that is not there is not there", async () => {
    await expect(zipOfFolder(fs, "/Nowhere")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(zipOfFolder(fs, "/loose.bin")).rejects.toMatchObject({ code: "NOT_A_FOLDER" });
  });
});
