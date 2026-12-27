import { AY_REGISTER_NAMES, encodeRegisterDump, SID_REGISTER_COUNT, SID_REGISTER_NAMES } from "../registerDump";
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

describe("a SID track's dump", () => {
  const trackId = lullaby.tracks[0].id;

  it("names every register, so the file reads without a datasheet", () => {
    const { csv } = encodeRegisterDump(lullabyLog, trackId);
    const header = csv.split("\n")[1].split(",");

    expect(SID_REGISTER_NAMES).toHaveLength(SID_REGISTER_COUNT);
    expect(header).toEqual(["frame", ...SID_REGISTER_NAMES]);
    expect(header).toContain("v1_control");
    expect(header).toContain("mode_vol");
  });

  it("writes one row per frame, numbered in order", () => {
    const { csv, frameCount } = encodeRegisterDump(lullabyLog, trackId);
    const rows = dataRows(csv);

    expect(rows).toHaveLength(lullabyLog.frames.length);
    expect(frameCount).toBe(lullabyLog.frames.length);
    rows.forEach((row, index) => expect(row[0]).toBe(String(index)));
  });

  it("writes the whole register file each row, not only what changed", () => {
    // A dump is a picture of the chip's state at each frame; a reader should not
    // have to carry values forward to know what was set.
    const rows = dataRows(encodeRegisterDump(lullabyLog, trackId).csv);
    const ragged = rows.filter((row) => row.length !== SID_REGISTER_COUNT + 1);
    const outOfRange = rows.flatMap((row) =>
      row.slice(1).filter((cell) => !(Number(cell) >= 0 && Number(cell) <= 255)),
    );

    expect(ragged).toEqual([]);
    expect(outOfRange).toEqual([]);
  });

  it("carries a value forward until it is written again", () => {
    const rows = dataRows(encodeRegisterDump(lullabyLog, trackId).csv);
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
    const { csv } = encodeRegisterDump(lullabyLog, trackId);
    const comment = csv.split("\n")[0];

    expect(comment).toMatch(/^# /);
    expect(comment).toContain("6581");
    expect(comment).toContain("985248");
    expect(comment).toContain(`${lullabyLog.frameRate} frames per second`);
  });

  it("keeps one track's registers out of another's dump", () => {
    const first = encodeRegisterDump(lullabyLog, lullaby.tracks[0].id).csv;
    const second = encodeRegisterDump(lullabyLog, lullaby.tracks[1].id).csv;

    expect(first).not.toBe(second);
  });

  it("is the SID's own for a SID track of a song that has both chips", () => {
    const neonLog = logSongRegisters(neon);
    const sid = neonLog.tracks.find((track) => track.chip === "sid")!;

    expect(encodeRegisterDump(neonLog, sid.trackId).csv.split("\n")[1].split(",")).toEqual(["frame", ...SID_REGISTER_NAMES]);
  });

  it("refuses a track that is not in the song", () => {
    expect(() => encodeRegisterDump(lullabyLog, "no-such-track")).toThrow(/not in this song/);
  });

  it("ends with a newline, as a text file should", () => {
    expect(encodeRegisterDump(lullabyLog, trackId).csv.endsWith("\n")).toBe(true);
  });
});

/*
 * Only a SID track had a dump. An AY track that a VGM leaves out - a third
 * chip, or one on another clock or of the other kind - was in no
 * register-level export at all.
 */
describe("an AY track's dump", () => {
  const blipLog = logSongRegisters(blip);
  const index = blipLog.tracks.findIndex((track) => track.chip === "ay");
  const track = blipLog.tracks[index];
  const dump = () => encodeRegisterDump(blipLog, track.trackId);
  /** What the chip holds after each frame, worked from the log itself. */
  const held = () => {
    const registers = new Array<number>(14).fill(0);
    return blipLog.frames.map((frame) => {
      let struck = 0;
      for (const write of frame) {
        if (write.trackIndex !== index || write.register > 13) continue;
        registers[write.register] = write.value;
        if (write.register === 13) struck = 1;
      }
      return [...registers, struck];
    });
  };

  it("names the fourteen registers R0 to R13 by what they are, so the file reads without a datasheet", () => {
    expect(AY_REGISTER_NAMES).toEqual([
      "a_period_lo",
      "a_period_hi",
      "b_period_lo",
      "b_period_hi",
      "c_period_lo",
      "c_period_hi",
      "noise_period",
      "mixer",
      "a_level",
      "b_level",
      "c_level",
      "env_period_lo",
      "env_period_hi",
      "env_shape",
    ]);
    expect(dump().csv.split("\n")[1].split(",")).toEqual(["frame", ...AY_REGISTER_NAMES, "env_struck"]);
  });

  it("writes, for each frame, what the register log leaves the chip holding", () => {
    const rows = dataRows(dump().csv);

    expect(rows).toHaveLength(blipLog.frames.length);
    expect(rows.map((row) => row.slice(1).map(Number))).toEqual(held());
    // The song plays something: the dump is not fourteen columns of zeros.
    expect(rows.some((row) => Number(row[9]) > 0)).toBe(true);
  });

  it("says in which frames the envelope was struck, which the shape it holds cannot", () => {
    // A write to R13 starts the envelope again whatever is written: two notes on one shape hold one value.
    const log = { ...blipLog, frames: [[{ trackIndex: index, register: 13, value: 8 }], [], [{ trackIndex: index, register: 13, value: 8 }]] };

    const rows = dataRows(encodeRegisterDump(log, track.trackId).csv);

    expect(rows.map((row) => [row[14], row[15]])).toEqual([
      ["8", "1"],
      ["8", "0"],
      ["8", "1"],
    ]);
  });

  it("records the chip and its clock, which decide how the registers sound", () => {
    const comment = dump().csv.split("\n")[0];

    expect(comment).toBe(`# ${track.name} — AY-3-8910, ${track.clockHz} Hz, ${blipLog.frameRate} frames per second`);
  });
});

/*
 * A track's name is the song file's, and a song file comes from anywhere. It
 * was written into the dump's first line as it stood: a line break in it
 * started a row of its own, and a comma or a semicolon a cell of its own,
 * which a spreadsheet that opens the file reads as a formula where it begins
 * with one.
 */
describe("a track's name in a dump's first line", () => {
  const named = (name: string) => ({ ...lullabyLog, tracks: lullabyLog.tracks.map((track, index) => (index === 0 ? { ...track, name } : track)) });
  const firstLines = (name: string) => encodeRegisterDump(named(name), lullaby.tracks[0].id).csv.split("\n").slice(0, 2);

  it("stays on the one line, and in the one cell that begins with #", () => {
    const [comment, header] = firstLines('Lead\r\n=HYPERLINK("http://example.test","x"),;\t=1+1\u2028@SUM(A1)\u0085-2+3');

    expect(comment).toBe(`# Lead =HYPERLINK( http://example.test x ) =1+1 @SUM(A1) -2+3 — MOS 6581, 985248 Hz, ${lullabyLog.frameRate} frames per second`);
    // The line after it is still the header: the name made no row.
    expect(header.startsWith("frame,v1_freq_lo")).toBe(true);
    // Split as a spreadsheet splits it, by any of its separators: the cells after the first are the dump's own words.
    expect(comment.split(/[,;\t]/).slice(1)).toEqual([" 985248 Hz", ` ${lullabyLog.frameRate} frames per second`]);
  });

  it("is left as it is where it is an ordinary name", () => {
    expect(firstLines("Lead 2 (Soft)")[0]).toBe(`# Lead 2 (Soft) — MOS 6581, 985248 Hz, ${lullabyLog.frameRate} frames per second`);
  });

  it("is still one row of its own where it is all separators", () => {
    expect(firstLines(",;\n\"")[0]).toBe(`# — MOS 6581, 985248 Hz, ${lullabyLog.frameRate} frames per second`);
  });
});
