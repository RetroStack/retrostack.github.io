/**
 * Adding a song to the library, as the new-song, import and shared pages and
 * their agent tools do.
 */
import { SONG_TEMPLATES } from "@/tools/chiptune/lib/content/templates";
import { createSongFromTemplate, saveImportedSong } from "@/tools/chiptune/lib/library/songActions";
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
