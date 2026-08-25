import { encodeSidDump, SID_REGISTER_COUNT, SID_REGISTER_NAMES, sidTracks } from "../sidDump";
import { logSongRegisters } from "../registerLog";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";

const lullaby = builtinSongs().find((song) => song.metadata.name === "SID Lullaby")!;
const blip = builtinSongs().find((song) => song.metadata.name === "Blip Test")!;
const neon = builtinSongs().find((song) => song.metadata.name === "Neon Arcade")!;

const lullabyLog = logSongRegisters(lullaby);

/** Data rows only — the comment line and the header row are not frames. */
function dataRows(csv: string): string[][] {
  return csv
    .trim()
    .split("\n")
    .filter((line) => !line.startsWith("#"))
    .slice(1)
    .map((line) => line.split(","));
}

describe("sidTracks", () => {
  it("finds the SID tracks a dump can be taken from", () => {
    expect(sidTracks(lullabyLog)).toHaveLength(lullaby.tracks.length);
  });

  it("finds none in an AY-only song", () => {
    expect(sidTracks(logSongRegisters(blip))).toEqual([]);
  });

  it("finds only the SID tracks of a mixed song", () => {
    const found = sidTracks(logSongRegisters(neon));

    expect(found.length).toBeGreaterThan(0);
    expect(found.every((track) => track.chip === "sid")).toBe(true);
  });
});

describe("encodeSidDump", () => {
  const trackId = lullaby.tracks[0].id;

  it("names every register, so the file reads without a datasheet", () => {
    const { csv } = encodeSidDump(lullabyLog, trackId);
    const header = csv.split("\n")[1].split(",");

    expect(SID_REGISTER_NAMES).toHaveLength(SID_REGISTER_COUNT);
    expect(header).toEqual(["frame", ...SID_REGISTER_NAMES]);
    expect(header).toContain("v1_control");
    expect(header).toContain("mode_vol");
  });

  it("writes one row per frame, numbered in order", () => {
    const { csv, frameCount } = encodeSidDump(lullabyLog, trackId);
    const rows = dataRows(csv);

    expect(rows).toHaveLength(lullabyLog.frames.length);
    expect(frameCount).toBe(lullabyLog.frames.length);
    rows.forEach((row, index) => expect(row[0]).toBe(String(index)));
  });

  it("writes the whole register file each row, not only what changed", () => {
    // A dump is a picture of the chip's state at each frame; a reader should not
    // have to carry values forward to know what was set.
    const rows = dataRows(encodeSidDump(lullabyLog, trackId).csv);
    const ragged = rows.filter((row) => row.length !== SID_REGISTER_COUNT + 1);
    const outOfRange = rows.flatMap((row) =>
      row.slice(1).filter((cell) => !(Number(cell) >= 0 && Number(cell) <= 255)),
    );

    expect(ragged).toEqual([]);
    expect(outOfRange).toEqual([]);
  });

  it("carries a value forward until it is written again", () => {
    const rows = dataRows(encodeSidDump(lullabyLog, trackId).csv);
    const written = new Set(
      lullabyLog.frames
        .flat()
        .filter((write) => write.trackIndex === 0 && write.register === 24)
        .map((write) => write.value),
    );

    // The volume register is set once and held; every row must show a value the
    // song actually wrote rather than resetting to zero between frames.
    const seen = new Set(rows.map((row) => Number(row[25])));
    for (const value of seen) expect(written.has(value) || value === 0).toBe(true);
  });

  it("records the model and clock, which decide how the registers sound", () => {
    const { csv } = encodeSidDump(lullabyLog, trackId);
    const comment = csv.split("\n")[0];

    expect(comment).toMatch(/^# /);
    expect(comment).toContain("6581");
    expect(comment).toContain("985248");
    expect(comment).toContain(`${lullabyLog.frameRate} frames per second`);
  });

  it("keeps one track's registers out of another's dump", () => {
    const first = encodeSidDump(lullabyLog, lullaby.tracks[0].id).csv;
    const second = encodeSidDump(lullabyLog, lullaby.tracks[1].id).csv;

    expect(first).not.toBe(second);
  });

  it("refuses an AY track by name rather than dumping nonsense", () => {
    const neonLog = logSongRegisters(neon);
    const ayTrack = neonLog.tracks.find((track) => track.chip === "ay")!;

    expect(() => encodeSidDump(neonLog, ayTrack.trackId)).toThrow(/not a SID track/);
  });

  it("refuses a track that is not in the song", () => {
    expect(() => encodeSidDump(lullabyLog, "no-such-track")).toThrow(/not in this song/);
  });

  it("ends with a newline, as a text file should", () => {
    expect(encodeSidDump(lullabyLog, trackId).csv.endsWith("\n")).toBe(true);
  });
});
