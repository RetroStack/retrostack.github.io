/**
 * Songs as files.
 *
 * The store is driven through a file system held in memory, and what it wrote
 * is read back from the file system as Files would read it: a song is only a
 * file if the payload, the name and the type are the file's own. A song file
 * that Files took in is somebody else's JSON, and is read as the Import page
 * would read it.
 */

import { createMemoryFileSystem } from "@/core/vfs/lib/instance";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { payloadToBytes } from "@/core/vfs/lib/blob";
import { decodeSongFile, encodeSongFile } from "@/tools/chiptune/lib/export/songFile";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { addTrack } from "@/tools/chiptune/lib/model/reducers";
import { fromSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { CHIPTUNE_SONGS_FOLDER } from "@/tools/chiptune/lib/storage/keys";
import type { Song } from "@/tools/chiptune/lib/types";
import { createVfsSongStore, type VfsSongStore } from "../vfsSongs";

let fs: FileSystem;
let store: VfsSongStore;
let clock: number;

beforeEach(async () => {
  clock = 5_000;
  fs = await createMemoryFileSystem({ now: () => (clock += 1) });
  store = createVfsSongStore(fs);
});

function song(name: string, overrides: Partial<Song["metadata"]> = {}, chips: Array<"ay" | "sid"> = ["ay"]): Song {
  let value = createSong(name);
  for (const chip of chips) value = addTrack(value, chip).song;
  return { ...value, metadata: { ...value.metadata, id: `id-${name}`, createdAt: 1_000, updatedAt: 2_000, ...overrides } };
}

const at = (name: string) => `${CHIPTUNE_SONGS_FOLDER}/${name}`;
/** A song file as Files takes one in: the parsed JSON, of the type, written by no tool. */
const upload = (path: string, data: unknown) => fs.writeFile(path, { encoding: "json", data }, { createOnly: true, createParents: true, typeId: "song" });

describe("saving a song", () => {
  it("writes a song file into the Songs folder, under the song's own id", async () => {
    await store.save(song("Intro"));

    expect(fs.stat(at("Intro.rsong.json"))).toMatchObject({ id: "id-Intro", kind: "file", typeId: "song", toolId: "chiptune", ext: "rsong.json" });
  });

  it("stores what a .rsong.json file holds, so the file downloads from Files as a song Import reads", async () => {
    const saved = song("Intro", { description: "The opening", author: "Me" }, ["ay", "sid"]);
    await store.save(saved);

    const downloaded = new TextDecoder().decode(payloadToBytes((await fs.readFile(at("Intro.rsong.json"))).payload));
    const { song: read, issues } = decodeSongFile(downloaded);

    expect(issues).toEqual([]);
    // The music whole, and what the song says of itself. (Import fills in the flags a file leaves out.)
    expect({ ...read, metadata: null }).toEqual({ ...saved, metadata: null });
    expect(read.metadata).toMatchObject({ name: "Intro", description: "The opening", author: "Me", createdAt: 1_000, updatedAt: 2_000 });
    // And it is the export's own envelope, not a shape of the store's.
    expect(JSON.parse(downloaded)).toEqual(JSON.parse(encodeSongFile(saved)));
  });

  it("keeps the pin and the tags on the file, where Files shows and changes them, and not in the song file", async () => {
    await store.save(song("Intro", { isPinned: true, tags: ["demo", "ay"] }));

    expect(fs.stat(at("Intro.rsong.json"))).toMatchObject({ isPinned: true, tags: ["demo", "ay"] });
    const stored = (await fs.readFile(at("Intro.rsong.json"))).payload.data as { song: Song };
    expect(stored.song.metadata).not.toHaveProperty("isPinned");
    expect(stored.song.metadata).not.toHaveProperty("tags");
    expect((await store.load("id-Intro"))!.metadata).toMatchObject({ isPinned: true, tags: ["demo", "ay"] });
  });

  it("stores a copy: what the editor changes afterwards is not in the file until it is saved", async () => {
    const edited = song("Intro");
    await store.save(edited);

    edited.tracks[0]!.name = "changed after the save";

    expect((await store.load("id-Intro"))!.tracks[0]!.name).not.toBe("changed after the save");
  });

  it("gives two songs of one name a file each", async () => {
    await store.save(song("Intro", { id: "first" }));
    await store.save(song("Intro", { id: "second" }));

    const names = fs.list(CHIPTUNE_SONGS_FOLDER).nodes.map((node) => node.name).sort();
    expect(names).toHaveLength(2);
    expect(names[0]).toBe("Intro (2).rsong.json");
    expect(names[1]).toBe("Intro.rsong.json");
    expect((await store.all()).map((entry) => entry.metadata.name)).toEqual(["Intro", "Intro"]);
  });

  it("makes a name a file cannot have into one it can, and keeps the song's name as it was typed", async () => {
    await store.save(song("AC/DC live", { id: "odd" }));

    const node = fs.statById("odd")!;
    expect(node.name).toBe("AC-DC live.rsong.json");
    expect((await store.load("odd"))!.metadata.name).toBe("AC/DC live");
  });
});

describe("saving a song again", () => {
  it("writes it back to wherever its file is now, under the name the file has", async () => {
    await store.save(song("Intro"));
    await fs.createFolder("/Songs/Album", { createParents: true });
    await fs.move(at("Intro.rsong.json"), "/Songs/Album");

    await store.save(song("Intro", { description: "second take", updatedAt: 3_000 }));

    expect(fs.stat(at("Intro.rsong.json"))).toBeNull();
    expect(fs.stat("/Songs/Album/Intro.rsong.json")).toMatchObject({ id: "id-Intro" });
    expect((await store.load("id-Intro"))!.metadata).toMatchObject({ description: "second take", updatedAt: 3_000 });
    expect(await store.all()).toHaveLength(1);
  });

  it("renames the file when the song is renamed", async () => {
    await store.save(song("Intro"));

    await store.save({ ...song("Intro"), metadata: { ...song("Intro").metadata, name: "Overture" } });

    expect(fs.statById("id-Intro")!.name).toBe("Overture.rsong.json");
    expect((await store.load("id-Intro"))!.metadata.name).toBe("Overture");
  });

  it("takes the file's name for the song's once the file is renamed in Files, and keeps it on the next save", async () => {
    await store.save(song("Intro"));
    await fs.rename(at("Intro.rsong.json"), "Opening theme.rsong.json");

    const renamed = (await store.load("id-Intro"))!;
    expect(renamed.metadata.name).toBe("Opening theme");

    // Saved as the editor saves what it loaded: under the name it was given.
    await store.save(fromSerializedSong(renamed));
    expect(fs.statById("id-Intro")!.name).toBe("Opening theme.rsong.json");
    expect((await store.load("id-Intro"))!.metadata.name).toBe("Opening theme");
  });
});

describe("pinning", () => {
  it("pins and unpins the file without writing the song again, and says which it is now", async () => {
    await store.save(song("Intro"));
    const before = await store.load("id-Intro");

    expect(await store.togglePinned("id-Intro")).toBe(true);
    expect(fs.statById("id-Intro")!.isPinned).toBe(true);
    // The song is as it was saved: a pin is no edit, and does not move it up a list sorted by change.
    expect((await store.load("id-Intro"))!.metadata.updatedAt).toBe(before!.metadata.updatedAt);

    expect(await store.togglePinned("id-Intro")).toBe(false);
    expect((await store.load("id-Intro"))!.metadata.isPinned).toBeUndefined();
  });

  it("says there is nothing to pin for an id no file has", async () => {
    expect(await store.togglePinned("nobody")).toBeNull();
  });
});

describe("loading a song", () => {
  it("reads back the song that was saved, with the index field the library filters by", async () => {
    const saved = song("Duet", {}, ["sid", "ay"]);
    await store.save(saved);

    const loaded = (await store.load("id-Duet"))!;

    expect(fromSerializedSong(loaded)).toEqual(saved);
    expect(loaded.chipsKey).toBe("ay+sid");
  });

  it("keeps a built-in a built-in, since only this tool's seeding writes one", async () => {
    await store.save(song("Demo", { isBuiltIn: true }));

    expect((await store.load("id-Demo"))!.metadata.isBuiltIn).toBe(true);
  });

  it("is null for an id no file has, for a folder, and for a file that holds no song", async () => {
    await fs.createFolder("/Songs/Album", { createParents: true });
    const bytes = await fs.writeFile("/Songs/noise.bin", { encoding: "bytes", data: new Uint8Array([1, 2, 3]) }, { createParents: true });
    const other = await upload("/Songs/settings.rsong.json", { theme: "dark" });

    expect(await store.load("nobody")).toBeNull();
    expect(await store.load(fs.stat("/Songs/Album")!.id)).toBeNull();
    expect(await store.load(bytes.id)).toBeNull();
    expect(await store.load(other.id)).toBeNull();
  });
});

/*
 * A song file that Files took in. Nothing of it was written by this tool, so
 * it is read as the Import page reads a file: repaired where it can be, and
 * no song where it cannot.
 */
describe("a song file that was not saved here", () => {
  it("is in the library under the file's name and id, with the file's dates", async () => {
    const exported = JSON.parse(encodeSongFile(song("Inner name", { id: "the-exporter's-id", createdAt: 1, updatedAt: 2 }))) as unknown;
    const node = await upload(at("holiday tune.rsong.json"), exported);

    const [listed] = await store.all();

    expect(listed!.metadata).toMatchObject({ id: node.id, name: "holiday tune", createdAt: node.createdAt, updatedAt: node.updatedAt });
    expect(listed!.tracks).toHaveLength(1);
    // Read twice, it is the same song at the same dates: the validator's "now" is not what it is given.
    expect((await store.load(node.id))!.metadata).toEqual(listed!.metadata);
  });

  it("is read without the envelope too, as Import reads a bare song", async () => {
    const node = await upload(at("bare.rsong.json"), JSON.parse(JSON.stringify(song("Bare"))));

    expect((await store.load(node.id))!.metadata.name).toBe("bare");
  });

  it("cannot declare itself a built-in, pinned or tagged: those are the file's to say", async () => {
    const claimed = JSON.parse(encodeSongFile(song("Demo", { isBuiltIn: true, isPinned: true, tags: ["official"] }))) as unknown;
    const node = await upload(at("demo.rsong.json"), claimed);

    const loaded = (await store.load(node.id))!;

    expect(loaded.metadata.isBuiltIn).toBe(false);
    expect(loaded.metadata).not.toHaveProperty("isPinned");
    expect(loaded.metadata).not.toHaveProperty("tags");
  });

  it("is repaired as Import repairs it, where the old store's records were taken as they were", async () => {
    const broken = JSON.parse(JSON.stringify(song("Broken"))) as { tracks: unknown; master: unknown };
    broken.tracks = "not a list";
    broken.master = null;
    const node = await upload(at("broken.rsong.json"), broken);

    const loaded = (await store.load(node.id))!;

    expect(Array.isArray(loaded.tracks)).toBe(true);
    expect(loaded.master).toMatchObject({ volume: expect.any(Number) });
  });

  it("is left out of the library where it is no song, and the songs beside it are listed", async () => {
    await store.save(song("Real"));
    await upload(at("list.rsong.json"), [1, 2, 3]);
    await upload(at("nothing.rsong.json"), null);
    await upload(at("words.rsong.json"), "just a string");
    await upload(at("no-metadata.rsong.json"), { tracks: [] });

    expect((await store.all()).map((entry) => entry.metadata.name)).toEqual(["Real"]);
  });

  it("becomes this tool's own file once it is saved here, in the place and under the name it has", async () => {
    const node = await upload("/Imports/holiday tune.rsong.json", JSON.parse(encodeSongFile(song("Inner name"))));
    const loaded = (await store.load(node.id))!;

    await store.save(fromSerializedSong(loaded));

    expect(fs.statById(node.id)).toMatchObject({ path: "/Imports/holiday tune.rsong.json", toolId: "chiptune", typeId: "song" });
    expect((await store.load(node.id))!.metadata.name).toBe("holiday tune");
  });
});

describe("the library", () => {
  it("is every song in the file store, whichever folder it is in", async () => {
    await store.save(song("One"));
    await store.save(song("Two"));
    await fs.createFolder("/Elsewhere");
    await fs.move(at("Two.rsong.json"), "/Elsewhere");

    expect((await store.all()).map((entry) => entry.metadata.name).sort()).toEqual(["One", "Two"]);
  });

  it("is empty before anything is saved", async () => {
    expect(await store.all()).toEqual([]);
  });
});

describe("removing a song", () => {
  it("removes its file, and is quiet about an id no file has", async () => {
    await store.save(song("Intro"));

    await store.remove("id-Intro");
    await store.remove("nobody");

    expect(fs.statById("id-Intro")).toBeNull();
    expect(await store.all()).toEqual([]);
  });
});
