import {
  dropRedundantWrites,
  logSongRegisters,
  MAX_LOG_TICKS,
  SongTooLongToLog,
  type SongRegisterLog,
} from "../registerLog";
import { SongRenderer } from "@/tools/chiptune/lib/audio/renderer";
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { createSong } from "@/tools/chiptune/lib/model/defaults";
import { addTrack, setLengthBars, updateTrack } from "@/tools/chiptune/lib/model/reducers";

/** Total writes across a log: the size the tests compare before and after. */
const countWrites = (log: SongRegisterLog): number => log.frames.reduce((total, frame) => total + frame.length, 0);

const blip = builtinSongs().find((song) => song.metadata.name === "Blip Test")!;
const lullaby = builtinSongs().find((song) => song.metadata.name === "SID Lullaby")!;
const neon = builtinSongs().find((song) => song.metadata.name === "Neon Arcade")!;

// The flagship's log runs to tens of thousands of writes. Built once and shared,
// and the sweeps below collect violations and assert once rather than calling
// `expect` per write — an assertion per write turns a fast check into a slow one.
const neonLog = logSongRegisters(neon);

describe("logSongRegisters", () => {
  it("produces one frame per engine tick", () => {
    const renderer = new SongRenderer(blip, { sampleRate: 44100 });
    const log = logSongRegisters(blip);

    expect(log.frames).toHaveLength(renderer.totalTicks);
    expect(log.frameRate).toBe(renderer.frameRate);
  });

  it("writes registers, because a silent log means the driver never ran", () => {
    expect(countWrites(logSongRegisters(blip))).toBeGreaterThan(0);
  });

  it("stays inside each chip's register file", () => {
    const outside = neonLog.frames.flat().filter((write) => {
      const chip = neonLog.tracks[write.trackIndex].chip;
      return write.register < 0 || write.register >= (chip === "ay" ? 16 : 25);
    });

    expect(outside).toEqual([]);
  });

  it("only ever writes bytes", () => {
    const notBytes = neonLog.frames.flat().filter((write) => write.value < 0 || write.value > 0xff);

    expect(notBytes).toEqual([]);
  });

  it("attributes every write to a track that exists", () => {
    const orphans = neonLog.frames.flat().filter((write) => neonLog.tracks[write.trackIndex] === undefined);

    expect(orphans).toEqual([]);
  });

  it("records the clock and variant a player needs to reproduce the pitch", () => {
    for (const track of neonLog.tracks) {
      expect(track.clockHz).toBeGreaterThan(0);
      expect(track.variant).toBeTruthy();
    }
  });

  it("is deterministic, so the same song logs to the same stream twice", () => {
    expect(logSongRegisters(lullaby)).toEqual(logSongRegisters(lullaby));
  });

  it("logs the same stream the renderer plays", () => {
    // The whole reason the log is taken from the renderer: a second
    // implementation would drift, and a VGM that disagrees with the preview is
    // worse than none. Rendering with a tap must give the identical stream.
    const rendered: string[] = [];
    const renderer = new SongRenderer(blip, {
      sampleRate: 8000,
      quality: "fast",
      onRegisterWrite: (trackIndex, register, value) => rendered.push(`${trackIndex}:${register}=${value}`),
    });
    // Two seconds is plenty to cover several notes without rendering the tail.
    renderer.render(16000);

    const logged = logSongRegisters(blip)
      .frames.flat()
      .map((write) => `${write.trackIndex}:${write.register}=${write.value}`);

    expect(logged.slice(0, rendered.length)).toEqual(rendered);
  });

  it("logs a song with no tracks as empty frames rather than failing", () => {
    const log = logSongRegisters(createSong("Empty"));

    expect(log.tracks).toEqual([]);
    expect(countWrites(log)).toBe(0);
  });

  it("logs a muted track too, since muting is a mixing decision", () => {
    // A register log has no volume of its own: dropping a muted track would
    // silently change the arrangement rather than its level.
    let song = createSong("Muted");
    song = addTrack(song, "ay").song;
    song = updateTrack(song, song.tracks[0].id, { muted: true }).song;

    expect(logSongRegisters(song).tracks).toHaveLength(1);
  });

  it("refuses a song too long to hold in memory, with a sentence rather than a crash", () => {
    let song = createSong("Epic");
    song = addTrack(song, "ay").song;
    song = setLengthBars(song, 40_000).song;

    expect(() => logSongRegisters(song)).toThrow(SongTooLongToLog);
    expect(() => logSongRegisters(song)).toThrow(/Export it as WAV/);
  });

  // 60,500 ticks rounded to "20 minutes long, past the 20-minute limit".
  it("says how long the song is and what the limit is, so that the two differ", () => {
    expect(new SongTooLongToLog(60_500).message).toBe("This song is 20:10 long, past the 20:00 limit for a register log. Export it as WAV instead.");
    expect(new SongTooLongToLog(60_001).message).toContain("This song is 20:01 long");
  });

  it("allows a song right up to the limit", () => {
    const renderer = new SongRenderer(neon, { sampleRate: 44100 });
    expect(renderer.totalTicks).toBeLessThan(MAX_LOG_TICKS);
  });
});

describe("dropRedundantWrites", () => {
  it("removes writes that set a register to the value it already holds", () => {
    expect(countWrites(dropRedundantWrites(neonLog))).toBeLessThan(countWrites(neonLog));
  });

  it("keeps the frame count, since the waits between frames carry the timing", () => {
    expect(dropRedundantWrites(neonLog).frames).toHaveLength(neonLog.frames.length);
  });

  it("leaves the register file in the same state at every point", () => {
    // The correctness condition: replaying the trimmed log must land every
    // register on the same value as the full one, frame by frame.
    const log = logSongRegisters(lullaby);
    const trimmed = dropRedundantWrites(log);

    const full = new Map<string, number>();
    const thin = new Map<string, number>();

    for (let frame = 0; frame < log.frames.length; frame += 1) {
      for (const write of log.frames[frame]) full.set(`${write.trackIndex}:${write.register}`, write.value);
      for (const write of trimmed.frames[frame]) thin.set(`${write.trackIndex}:${write.register}`, write.value);
      expect(thin).toEqual(full);
    }
  });

  it("keeps a retrigger, which is a different control byte rather than a repeat", () => {
    const log = logSongRegisters(lullaby);
    const trimmed = dropRedundantWrites(log);

    // SID control registers are 4, 11 and 18. A song with repeated notes must
    // still write them more than once, or every note after the first is gateless.
    const controlWrites = trimmed.frames
      .flat()
      .filter((write) => [4, 11, 18].includes(write.register)).length;

    expect(controlWrites).toBeGreaterThan(1);
  });

  it("is idempotent", () => {
    const once = dropRedundantWrites(logSongRegisters(blip));
    expect(dropRedundantWrites(once)).toEqual(once);
  });
});

/*
 * The log clocks no chip and makes no sound, but it is taken from a renderer,
 * and the renderer could not be built for a chip slower than its output: an
 * AY under about 353 kHz, which a song file may give. So a song that only
 * wanted its registers written out threw as well.
 */
describe("logSongRegisters — a chip clocked slower than a renderer's output", () => {
  const slow = { ...blip, tracks: blip.tracks.map((track) => ({ ...track, chipConfig: { ...track.chipConfig, clockHz: 250_000 } })) };

  it("logs the song, where the renderer under it threw", () => {
    const log = logSongRegisters(slow as typeof blip);

    expect(log.frames).toHaveLength(logSongRegisters(blip).frames.length);
    expect(countWrites(log)).toBeGreaterThan(0);
    expect(log.tracks[0].clockHz).toBe(250_000);
  });
});
