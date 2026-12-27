import { buildMidiFile, buildVgmFiles } from "@/tools/chiptune/lib/export/build";
import { encodeRegisterDump } from "@/tools/chiptune/lib/export/registerDump";
import { logSongRegisters } from "@/tools/chiptune/lib/export/registerLog";
import { toPartFileNames } from "@/tools/chiptune/lib/export/renderJob";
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

  /*
   * Only a SID track had a dump. An AY track the VGM leaves out, a third AY
   * chip or one on a clock of its own, was missing from every register-level
   * export.
   */
  it("writes a dump for a third AY track, which a VGM has no room for, holding what the register log says", () => {
    let song = createSong("Trio");
    for (let count = 0; count < 3; count++) song = addTrack(song, "ay").song;
    song = { ...song, tracks: song.tracks.map((track, index) => ({ ...track, name: ["Lead", "Bass", "Arp"][index] })) };

    const { files } = buildVgmFiles(song);

    expect(files.map((file) => file.name)).toEqual(["Trio.vgm", "Trio-Arp-ay.csv"]);
    expect(files[1].mime).toBe("text/csv");
    // The third track's registers, frame by frame, as the log has them.
    const log = logSongRegisters(song);
    expect(new TextDecoder().decode(files[1].bytes)).toBe(encodeRegisterDump(log, song.tracks[2].id).csv);
    expect(new TextDecoder().decode(files[1].bytes).trim().split("\n")).toHaveLength(log.frames.length + 2);
  });

  it("writes a dump for an AY track on a clock of its own, and tells the two chips' dumps apart by name", () => {
    let song = addTrack(addTrack(addTrack(createSong("Mixed"), "ay").song, "ay").song, "sid").song;
    song = {
      ...song,
      tracks: song.tracks.map((track, index) => ({
        ...track,
        name: "Lead",
        ...(index === 1 && track.chipConfig.kind === "ay" ? { chipConfig: { ...track.chipConfig, clockHz: 2_000_000 } } : {}),
      })),
    };

    expect(buildVgmFiles(song).files.map((file) => file.name)).toEqual(["Mixed.vgm", "Mixed-Lead-ay.csv", "Mixed-Lead-sid.csv"]);
  });

  it("builds every built-in song's files", () => {
    for (const song of builtinSongs()) expect(buildVgmFiles(song).files.length).toBeGreaterThan(0);
  });
});

/*
 * One file per track: stems, and a register dump for each SID track. The name
 * was "<song>-<track>" cut to 64 characters as a whole, so a song name of 64
 * or more left no room for the track and every file got the same name. Two
 * tracks called the same collided too. The browser then saved "name (1).wav",
 * and an agent was handed several files under one name.
 */
describe("the names of an export's per-track files", () => {
  const LONG = "The Seventy Character Song Name That Leaves No Room For Anything Else";

  it("still tells the tracks apart under a song name longer than a file name may be", () => {
    const names = toPartFileNames(LONG, ["Lead", "Bass", "Drums"], "wav");

    expect(new Set(names).size).toBe(3);
    expect(names[0]).toMatch(/-Lead\.wav$/);
    expect(names[1]).toMatch(/-Bass\.wav$/);
    expect(names[2]).toMatch(/-Drums\.wav$/);
    // The song is still what each name starts with, and none outgrows the limit.
    for (const name of names) {
      expect(name.startsWith("The-Seventy-Character-Song-Name")).toBe(true);
      expect(name.length).toBeLessThanOrEqual(64 + ".wav".length);
    }
  });

  it("numbers tracks that share a name, whatever their case", () => {
    expect(toPartFileNames("Duet", ["Lead", "lead", "Lead"], "wav")).toEqual(["Duet-Lead.wav", "Duet-lead-2.wav", "Duet-Lead-3.wav"]);
  });

  it("keeps a dump's marker at the end of a long track name", () => {
    const names = toPartFileNames(LONG, ["A Track Name That Goes On And On", "Another One That Does"], "csv", "-sid");

    expect(new Set(names).size).toBe(2);
    for (const name of names) expect(name).toMatch(/-sid\.csv$/);
  });

  it("names ordinary files as it always did", () => {
    expect(toPartFileNames("Neon Arcade", ["Lead", "Bass Line"], "wav")).toEqual(["Neon-Arcade-Lead.wav", "Neon-Arcade-Bass-Line.wav"]);
    expect(toPartFileNames("Mixed", ["SID 1"], "csv", "-sid")).toEqual(["Mixed-SID-1-sid.csv"]);
  });

  it("gives each SID track of a long-named song a dump of its own", () => {
    let song = createSong(LONG);
    song = addTrack(addTrack(song, "sid").song, "sid").song;

    const names = buildVgmFiles(song).files.map((file) => file.name);

    expect(names).toHaveLength(2);
    expect(new Set(names).size).toBe(2);
  });

  it("gives two SID tracks of the same name a dump each", () => {
    let song = addTrack(addTrack(createSong("Twins"), "sid").song, "sid").song;
    song = { ...song, tracks: song.tracks.map((track) => ({ ...track, name: "Lead" })) };

    expect(buildVgmFiles(song).files.map((file) => file.name)).toEqual(["Twins-Lead-sid.csv", "Twins-Lead-sid-2.csv"]);
  });
});
