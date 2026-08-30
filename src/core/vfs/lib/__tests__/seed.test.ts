import { createMemoryStorage } from "@/core/lib/storage/interfaces";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { FileSystem } from "../FileSystem";
import { MemoryBackend } from "../MemoryBackend";
import { VfsJournal } from "../journal";
import { SEEDED_FOLDERS } from "../fileTypes";
import { VFS_STORAGE_KEY_SEEDED } from "../keys";
import { resetSeed, seedFolders } from "../seed";

describe("seedFolders", () => {
  let fs: FileSystem;
  let storage: IKeyValueStorage;

  beforeEach(async () => {
    let clock = 1_000;
    fs = new FileSystem(new MemoryBackend(), {
      journal: new VfsJournal(createMemoryStorage()),
      now: () => (clock += 1),
    });
    await fs.initialize();
    storage = createMemoryStorage();
  });

  it("creates a folder for every file type", async () => {
    const created = await seedFolders(fs, storage);

    expect(created).toEqual([...SEEDED_FOLDERS]);
    for (const folder of SEEDED_FOLDERS) {
      expect(fs.stat(folder)?.kind).toBe("folder");
    }
  });

  it("leaves the folders writable and unlocked - they are the user's", async () => {
    await seedFolders(fs, storage);

    const songs = fs.stat("/Songs");
    expect(songs?.readOnly).toBe(false);
    expect(songs?.locked).toBe(false);
    await expect(
      fs.writeFile("/Songs/mine.rsong.json", { encoding: "json", data: {} }),
    ).resolves.toBeDefined();
  });

  it("does nothing on a second run", async () => {
    await seedFolders(fs, storage);
    expect(await seedFolders(fs, storage)).toEqual([]);
  });

  it("does not bring back a folder the user deleted", async () => {
    // Gating on a flag rather than on the folders being present is what makes
    // this work: someone who does not write chiptunes should not find /Songs
    // back on every reload.
    await seedFolders(fs, storage);
    await fs.remove("/Songs");

    await seedFolders(fs, storage);

    expect(fs.exists("/Songs")).toBe(false);
  });

  it("seeds again once the flag is cleared", async () => {
    await seedFolders(fs, storage);
    await fs.remove("/Songs");
    resetSeed(storage);

    await seedFolders(fs, storage);

    expect(fs.exists("/Songs")).toBe(true);
  });

  it("records that it ran", async () => {
    await seedFolders(fs, storage);
    expect(storage.getItem(VFS_STORAGE_KEY_SEEDED)).toBe("true");
  });

  it("keeps going when one name is already taken by a file", async () => {
    await fs.writeFile("/Songs", { encoding: "text", data: "not a folder" });

    const created = await seedFolders(fs, storage);

    expect(created).not.toContain("/Songs");
    expect(fs.stat("/Character ROMs")?.kind).toBe("folder");
  });

  it("still seeds when the flag cannot be recorded", async () => {
    // A blocked localStorage must not cost the user their folders; the worst
    // case is that ensureFolder runs again and finds them already there.
    jest.spyOn(storage, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });

    await seedFolders(fs, storage);

    expect(fs.stat("/Songs")?.kind).toBe("folder");
  });

  it("creates only the folders it is given", async () => {
    const created = await seedFolders(fs, storage, ["/Just One"]);

    expect(created).toEqual(["/Just One"]);
    expect(fs.exists("/Songs")).toBe(false);
  });
});
