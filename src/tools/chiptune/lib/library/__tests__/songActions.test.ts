/**
 * Adding a song to the library, as the new-song, import and shared pages and
 * their agent tools do.
 */
import { SONG_TEMPLATES } from "@/tools/chiptune/lib/content/templates";
import { copyName, createSongFromTemplate, duplicateSong, saveImportedSong, saveSongCopy } from "@/tools/chiptune/lib/library/songActions";
import { toStored } from "@/tools/chiptune/views/__tests__/storageDouble";
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { ayTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { createStorageDouble } from "@/tools/chiptune/views/__tests__/storageDouble";

const [template] = SONG_TEMPLATES;

describe("createSongFromTemplate", () => {
  it("saves the template's song under the name and tempo asked for", async () => {
    const storage = createStorageDouble();

    const id = await createSongFromTemplate(template, "  Harbour Lights ", 150, storage);

    const saved = storage.songs.get(id);
    expect(saved?.metadata.name).toBe("Harbour Lights");
    expect(saved?.tempo.bpm).toBe(150);
    expect(saved?.tracks.length).toBe(template.build("x").tracks.length);
  });

  it("calls a song with no name Untitled Song", async () => {
    const storage = createStorageDouble();

    const id = await createSongFromTemplate(template, "   ", 120, storage);

    expect(storage.songs.get(id)?.metadata.name).toBe("Untitled Song");
  });

  it("keeps the tempo inside the range the song model allows", async () => {
    const storage = createStorageDouble();

    const id = await createSongFromTemplate(template, "Fast", 999, storage);

    expect(storage.songs.get(id)?.tempo.bpm).toBe(300);
  });
});

describe("saveImportedSong", () => {
  const incoming = makeSong({
    metadata: { id: "theirs", name: "Postcard", author: "A Friend", description: "For you", createdAt: 1, updatedAt: 1, isBuiltIn: true },
    tracks: [ayTrack()],
  });

  it("saves the song as the user's own: a new id, and never built-in", async () => {
    const storage = createStorageDouble();

    const id = await saveImportedSong(incoming, storage);

    const saved = storage.songs.get(id);
    expect(id).not.toBe("theirs");
    expect(saved?.metadata).toMatchObject({ name: "Postcard", author: "A Friend", description: "For you" });
    expect(saved?.metadata.isBuiltIn).toBeFalsy();
    expect(saved?.tracks).toEqual(incoming.tracks);
  });

  it("adds a second song when the same one is imported twice, rather than overwriting the first", async () => {
    const storage = createStorageDouble();

    const first = await saveImportedSong(incoming, storage);
    const second = await saveImportedSong(incoming, storage);

    expect(second).not.toBe(first);
    expect(storage.songs.size).toBe(2);
  });
});

/*
 * The library page and its agent tool each read the song and saved it again
 * under "<name> (Copy)", in their own words. The editor had no Duplicate.
 */
describe("duplicating a song", () => {
  const stored = () => {
    const song = makeSong({ tracks: [ayTrack()] });
    return toStored({ ...song, metadata: { ...song.metadata, id: "tune", name: "Harbour Lights", isBuiltIn: true } });
  };

  it("calls a copy by the song's name, with (Copy)", () => {
    expect(copyName("Harbour Lights")).toBe("Harbour Lights (Copy)");
  });

  it("saves a copy of the stored song under that name, as one of the user's own, and gives its id", async () => {
    const storage = createStorageDouble([stored()]);

    const id = await duplicateSong(storage, "tune");

    expect(id).toBe("tune-copy");
    expect(storage.songs.get("tune-copy")?.metadata).toMatchObject({ name: "Harbour Lights (Copy)", isBuiltIn: false });
    // The song it came from is as it was.
    expect(storage.songs.get("tune")?.metadata).toMatchObject({ name: "Harbour Lights", isBuiltIn: true });
  });

  it("takes the name it is given", async () => {
    const storage = createStorageDouble([stored()]);

    await duplicateSong(storage, "tune", "Harbour Remix");

    expect(storage.songs.get("tune-copy")?.metadata.name).toBe("Harbour Remix");
  });

  it("is null for a song that is gone, and saves nothing", async () => {
    const storage = createStorageDouble([stored()]);

    expect(await duplicateSong(storage, "gone")).toBeNull();
    expect(storage.songs.size).toBe(1);
  });

  it("saves the song it is handed and not the stored one, so an editor's unsaved changes go with the copy", async () => {
    const storage = createStorageDouble([stored()]);
    const edited = { ...stored(), tempo: { ...stored().tempo, bpm: 173 } };

    const id = await saveSongCopy(storage, edited);

    expect(storage.songs.get(id)).toMatchObject({ metadata: { name: "Harbour Lights (Copy)" }, tempo: { bpm: 173 } });
    expect(storage.songs.get("tune")?.tempo.bpm).toBe(stored().tempo.bpm);
  });
});
