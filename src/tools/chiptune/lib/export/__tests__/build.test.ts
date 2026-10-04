import { buildMidiFile, buildVgmFiles } from "@/tools/chiptune/lib/export/build";
import { addTrack } from "@/tools/chiptune/lib/model/reducers";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";

/**
 * The export files, built without saving them. The page saves exactly these,
 * so what matters is the set of files and their names, and that the bytes are
 * the formats' own.
 */

const ascii = (bytes: Uint8Array, length: number) => String.fromCharCode(...bytes.slice(0, length));

describe("buildMidiFile", () => {
  it("names the file after the song and writes a Standard MIDI File", () => {
    const file = buildMidiFile(createSong("Neon Arcade"));
    expect(file.name).toBe("Neon-Arcade.mid");
    expect(file.mime).toBe("audio/midi");
    expect(ascii(file.bytes, 4)).toBe("MThd");
  });
});

describe("buildVgmFiles", () => {
  it("writes a VGM for the AY tracks and a CSV dump for each SID track", () => {
    const song = addTrack(addTrack(createSong("Mixed"), "ay").song, "sid").song;
    const { files, error } = buildVgmFiles(song);
    expect(error).toBeUndefined();
    expect(files.map((file) => file.name)).toEqual(["Mixed.vgm", expect.stringMatching(/^Mixed-.+-sid\.csv$/)]);
    expect(ascii(files[0].bytes, 4)).toBe("Vgm ");
  });

  it("leaves the VGM out of a song with only SID tracks, rather than writing silence", () => {
    const song = addTrack(createSong("Sid Only"), "sid").song;
    expect(buildVgmFiles(song).files.map((file) => file.name)).toEqual([expect.stringMatching(/-sid\.csv$/)]);
  });

  it("says why there is nothing to export for a song with no tracks", () => {
    expect(buildVgmFiles(createSong("Empty"))).toEqual({ files: [], error: "This song has no tracks to export." });
  });

  it("builds every built-in song's files", () => {
    for (const song of builtinSongs()) expect(buildVgmFiles(song).files.length).toBeGreaterThan(0);
  });
});
