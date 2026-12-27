/**
 * A value the validator changes is a repair, and a repair is reported.
 *
 * `validate.ts` opens with "Repairs are reported, never silent". A missing
 * section was reported; a bad value in a section that was there was put right
 * without a word, so a file whose tempo was "fast" imported with "nothing
 * needed repairing".
 */
import { builtinSongs } from "@/tools/chiptune/lib/content/builtinSongs";
import { SONG_TEMPLATES } from "@/tools/chiptune/lib/content/templates";
import { validateSong } from "../validate";

/** A place in the file, as a dotted path: "tempo.bpm", "tracks.0.volume". */
type Changes = Record<string, unknown>;

/** Follow a dotted path to the object that holds its last key. */
function holder(song: object, path: string): { in: Record<string, unknown>; key: string } {
  const keys = path.split(".");
  const key = keys.pop()!;
  return { in: keys.reduce((at, step) => at[step] as Record<string, unknown>, song as Record<string, unknown>), key };
}

/**
 * A song as a file gives it: one AY track with a clip on a pattern of one
 * note. `set` puts anything at all in a field, as a file can; `without`
 * takes fields out.
 */
function file(set: Changes = {}, without: string[] = []): unknown {
  const song = {
    schemaVersion: 1,
    metadata: { id: "probe", name: "Probe", createdAt: 1, updatedAt: 1 },
    tempo: { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
    lengthBars: 0,
    master: { volume: 0.9, limiter: true },
    patterns: {
      p: { id: "p", name: "Verse", lengthRows: 16, editorMode: "piano", color: "#00f5ff", notes: [{ id: "n", startRow: 0, lengthRows: 4, pitch: 60, instrumentId: "i", velocity: 1 }] },
    },
    tracks: [
      {
        id: "t",
        name: "Lead",
        chip: "ay",
        chipConfig: { kind: "ay", variant: "ay-3-8910", clockHz: 1773400, stereoMode: "mono" },
        clips: [{ id: "c", patternId: "p", startRow: 0, loopMode: "once", repeats: 1, transposeSemitones: 0 }],
        volume: 0.8,
        pan: 0,
        muted: false,
        soloed: false,
        color: "#ff2a6d",
      },
    ],
  };
  for (const [path, value] of Object.entries(set)) {
    const at = holder(song, path);
    at.in[at.key] = value;
  }
  for (const path of without) {
    const at = holder(song, path);
    delete at.in[at.key];
  }
  return song;
}

/** The repairs made to a file, as `path: message`. */
const repairs = (set: Changes, without: string[] = []) => {
  const { song, issues } = validateSong(file(set, without));
  expect(issues.every((issue) => issue.repaired)).toBe(true);
  return { song: song!, said: issues.map((issue) => `${issue.path}: ${issue.message}`) };
};

describe("a song that needs nothing", () => {
  it("has nothing said of it", () => {
    expect(validateSong(file()).issues).toEqual([]);
  });

  it("has nothing said of a value that is not there, which takes its default", () => {
    const { song, said } = repairs({}, ["tempo.swing", "lengthBars", "master", "patterns.p.notes.0.velocity", "tracks.0.pan", "tracks.0.clips.0.repeats"]);

    expect(said).toEqual([]);
    expect(song.patterns.p.notes[0].velocity).toBe(1);
  });

  it.each([...builtinSongs().map((song) => [song.metadata.name, song] as const), ...SONG_TEMPLATES.map((template) => [template.name, template.build(template.name)] as const)])(
    "is every song the studio makes itself: %s",
    (_name, song) => {
      // Through JSON, as a file or a share link carries it.
      expect(validateSong(JSON.parse(JSON.stringify(song))).issues).toEqual([]);
    },
  );
});

describe("the song's own settings", () => {
  it("says of a tempo that is not a number what it used", () => {
    const { song, said } = repairs({ "tempo.bpm": "120" });

    expect(said).toEqual(['tempo.bpm: Was "120", not a number; used 120.']);
    expect(song.tempo.bpm).toBe(120);
  });

  it("says of a number out of range what it was held to, and of one that is not whole what it was rounded to", () => {
    const { song, said } = repairs({ "tempo.bpm": 900, "tempo.rowsPerBeat": 4.5, "tempo.beatsPerBar": 0, "tempo.swing": 2, lengthBars: -4, "master.volume": 3 });

    expect(said).toEqual([
      "tempo.bpm: Was 900, out of range; used 300.",
      "tempo.rowsPerBeat: Was 4.5, not a whole number; used 5.",
      "tempo.beatsPerBar: Was 0, out of range; used 1.",
      "tempo.swing: Was 2, out of range; used 1.",
      "lengthBars: Was -4, out of range; used 0.",
      "master.volume: Was 3, out of range; used 1.",
    ]);
    expect(song.tempo).toEqual({ bpm: 300, rowsPerBeat: 5, beatsPerBar: 1, swing: 1 });
  });

  it("says of a switch that is neither on nor off what it took it for", () => {
    expect(repairs({ "master.limiter": "no" }).said).toEqual(['master.limiter: Was "no", not true or false; used true.']);
  });

  it("says of details that are not text that they were left out, and of tags that are not text how many", () => {
    const { song, said } = repairs({
      "metadata.description": 12,
      "metadata.author": ["Ada"],
      "metadata.tags": ["night", 7, null],
      "metadata.createdAt": "yesterday",
    });

    expect(said).toEqual([
      expect.stringMatching(/^metadata\.createdAt: Was "yesterday", not a number; used \d+\.$/),
      "metadata.description: Was 12, not text; left out.",
      "metadata.author: Was a list, not text; left out.",
      "metadata.tags: Dropped 2 tags that were not text.",
    ]);
    expect(song.metadata.tags).toEqual(["night"]);
  });

  it("takes a detail given as null for one that is not there", () => {
    expect(repairs({ "metadata.description": null }).said).toEqual([]);
  });

  it("cuts short what it quotes from the file", () => {
    const { said } = repairs({ "tempo.bpm": "x".repeat(5000) });

    expect(said).toHaveLength(1);
    expect(said[0].length).toBeLessThan(140);
  });
});

describe("a pattern", () => {
  it("says of its own fields what it used", () => {
    const { said } = repairs({ "patterns.p.lengthRows": 0, "patterns.p.name": 5, "patterns.p.editorMode": "grid" });

    expect(said).toEqual([
      "patterns.p.lengthRows: Was 0, out of range; used 1.",
      'patterns.p.name: Was 5, not text; used "Pattern".',
      'patterns.p.editorMode: Was "grid", not one of piano, drums; used piano.',
      // The pattern is a row long now, and its note of four rows no longer fits.
      "patterns.p.notes: Brought 1 note back into range.",
    ]);
  });

  it("says how many notes it brought back into range, once, however many values each had wrong", () => {
    const { song, said } = repairs({
      "patterns.p.notes": [
        { id: "a", startRow: 0, lengthRows: 4, pitch: 60, instrumentId: "i", velocity: 1 },
        { id: "b", startRow: 99, lengthRows: 4, pitch: 200, instrumentId: "i", velocity: 7 },
        { id: "c", startRow: 4, lengthRows: 4, pitch: 60.4, instrumentId: "i", velocity: 1 },
        // Runs past the end of the pattern, where it is cut.
        { id: "d", startRow: 12, lengthRows: 8, pitch: 60, instrumentId: "i", velocity: 1 },
        { id: "e", startRow: 8, lengthRows: 4, pitch: 60, instrumentId: "i", velocity: 1, voiceLock: 5, slideToNextSemitones: 500 },
      ],
    });

    expect(said).toEqual(["patterns.p.notes: Brought 4 notes back into range."]);
    expect(song.patterns.p.notes.map((note) => [note.id, note.startRow, note.lengthRows, note.pitch, note.velocity])).toEqual([
      ["a", 0, 4, 60, 1],
      ["b", 15, 1, 127, 1],
      ["c", 4, 4, 60, 1],
      ["d", 12, 4, 60, 1],
      ["e", 8, 4, 60, 1],
    ]);
    expect(song.patterns.p.notes[4]).not.toHaveProperty("voiceLock");
    expect(song.patterns.p.notes[4].slideToNextSemitones).toBe(127);
  });
});

describe("a track", () => {
  it("says of its own fields what it used", () => {
    const { said } = repairs({ "tracks.0.volume": 2, "tracks.0.pan": "left", "tracks.0.muted": "yes", "tracks.0.name": 9 });

    expect(said).toEqual([
      'tracks[0].name: Was 9, not text; used "Track 1".',
      "tracks[0].volume: Was 2, out of range; used 1.",
      'tracks[0].pan: Was "left", not a number; used 0.',
      'tracks[0].muted: Was "yes", not true or false; used false.',
    ]);
  });

  it("says of a chip it does not know which it took it for", () => {
    const { song, said } = repairs({ "tracks.0.chip": "opl3" });

    expect(said).toEqual(['tracks[0].chip: Was "opl3", not one of ay, sid; used ay.']);
    expect(song.tracks[0].chip).toBe("ay");
  });

  it("says of its chip's settings what it used, each by its name", () => {
    const { said } = repairs({ "tracks.0.chipConfig": { kind: "ay", variant: "ym-2149", clockHz: 5, stereoMode: "wide" } });

    expect(said).toEqual([
      'tracks[0].chipConfig.variant: Was "ym-2149", not one of ay-3-8910, ym2149; used ay-3-8910.',
      "tracks[0].chipConfig.clockHz: Was 5, out of range; used 100000.",
      'tracks[0].chipConfig.stereoMode: Was "wide", not one of mono, abc, acb; used mono.',
    ]);
  });

  it("says the same of a SID's, its filter's among them", () => {
    const { said } = repairs({
      "tracks.0.chip": "sid",
      "tracks.0.chipConfig": {
        kind: "sid",
        model: "6582",
        clockHz: 985248,
        filterCharacter: "6581-average",
        filter: { cutoff: 9999, resonance: 5.5, lowpass: "on", bandpass: false, highpass: false },
        volume: 15,
      },
    });

    expect(said).toEqual([
      'tracks[0].chipConfig.model: Was "6582", not one of 6581, 8580; used 6581.',
      "tracks[0].chipConfig.filter.cutoff: Was 9999, out of range; used 2047.",
      "tracks[0].chipConfig.filter.resonance: Was 5.5, not a whole number; used 6.",
      'tracks[0].chipConfig.filter.lowpass: Was "on", not true or false; used true.',
    ]);
  });

  it("says how many clips it brought back into range, and how many it dropped for starting where another does", () => {
    const { song, said } = repairs({
      "tracks.0.clips": [
        { id: "a", patternId: "p", startRow: 0, loopMode: "once", repeats: 1, transposeSemitones: 0 },
        { id: "b", patternId: "p", startRow: 16, loopMode: "forever", repeats: 0, transposeSemitones: 99 },
        { id: "c", patternId: "p", startRow: 16, loopMode: "once", repeats: 1, transposeSemitones: 0 },
      ],
    });

    expect(said).toEqual(["tracks[0].clips: Brought 1 clip back into range.", "tracks[0].clips: Dropped 1 clip that starts on the row of another."]);
    expect(song.tracks[0].clips.map((clip) => [clip.id, clip.loopMode, clip.repeats, clip.transposeSemitones])).toEqual([
      ["a", "once", 1, 0],
      ["b", "untilNext", 1, 48],
    ]);
  });
});
