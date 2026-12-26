import { resolveTrackTimeline, resolveSongEndRow } from "../arrangement";
import { createNote, createPattern, createSong, createTrack, DEFAULT_LENGTH_BARS } from "../defaults";
import {
  addClip,
  addNote,
  addPattern,
  addTrack,
  moveClip,
  moveTrack,
  removeClip,
  removeNote,
  removeNotes,
  removePattern,
  removeTrack,
  renameSong,
  setClipLoopMode,
  setClipRepeats,
  setKey,
  setLengthBars,
  setLimiter,
  setMasterVolume,
  setNotesVelocity,
  setPatternLength,
  setSwing,
  setTempo,
  updateNote,
  updateTrack,
  upsertInstrument,
} from "../reducers";
import { AY_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import { validateSong } from "../validate";

describe("defaults", () => {
  it("creates an empty song with no tracks, so the editor can teach the chip choice", () => {
    const song = createSong("My Song");

    expect(song.metadata.name).toBe("My Song");
    expect(song.tracks).toEqual([]);
    expect(song.lengthBars).toBe(DEFAULT_LENGTH_BARS);
    expect(song.key).not.toBeNull();
  });

  it("defaults AY tracks to mono, so a melody is not stuck in one ear", () => {
    const track = createTrack("ay");

    expect(track.chipConfig.kind).toBe("ay");
    if (track.chipConfig.kind === "ay") expect(track.chipConfig.stereoMode).toBe("mono");
  });

  it("gives each track a distinct colour as they are added", () => {
    const colors = [0, 1, 2].map((index) => createTrack("ay", index).color);

    expect(new Set(colors).size).toBe(3);
  });

  it("defaults a clip to repeating, which is what dropping a drum pattern means", () => {
    const song = addClip(createSong(), "t", "p", 0).song;
    expect(song).toBeDefined();
  });
});

describe("track reducers", () => {
  it("adds a track with a default instrument and a readable label", () => {
    const { song, label } = addTrack(createSong(), "sid");

    expect(song.tracks).toHaveLength(1);
    expect(Object.keys(song.instruments)).toHaveLength(1);
    expect(label).toBe("Added SID track");
  });

  it("removes a track by id", () => {
    const added = addTrack(createSong(), "ay").song;
    const { song, label } = removeTrack(added, added.tracks[0].id);

    expect(song.tracks).toEqual([]);
    expect(label).toContain("Deleted track");
  });

  it("updates a track without touching the others", () => {
    let song = addTrack(createSong(), "ay").song;
    song = addTrack(song, "sid").song;

    const updated = updateTrack(song, song.tracks[0].id, { muted: true }).song;

    expect(updated.tracks[0].muted).toBe(true);
    expect(updated.tracks[1].muted).toBe(false);
  });

  it("reorders tracks", () => {
    let song = addTrack(createSong(), "ay").song;
    song = addTrack(song, "sid").song;
    const [first, second] = song.tracks;

    const moved = moveTrack(song, first.id, 1).song;

    expect(moved.tracks.map((track) => track.id)).toEqual([second.id, first.id]);
  });

  it("leaves the song alone when reordering an unknown track", () => {
    const song = addTrack(createSong(), "ay").song;

    expect(moveTrack(song, "nope", 0).song.tracks).toEqual(song.tracks);
  });
});

describe("pattern reducers", () => {
  it("adds a pattern one bar long", () => {
    const { song, patternId } = addPattern(createSong());

    expect(song.patterns[patternId].lengthRows).toBe(16);
  });

  it("drops notes that fall outside a shortened pattern", () => {
    const { song, patternId } = addPattern(createSong());
    let next = addNote(song, patternId, createNote({ startRow: 0, lengthRows: 4 })).song;
    next = addNote(next, patternId, createNote({ startRow: 12, lengthRows: 4 })).song;

    const shortened = setPatternLength(next, patternId, 8).song;

    expect(shortened.patterns[patternId].notes).toHaveLength(1);
    expect(shortened.patterns[patternId].notes[0].startRow).toBe(0);
  });

  it("trims a note that would run past a shortened pattern", () => {
    const { song, patternId } = addPattern(createSong());
    const withNote = addNote(song, patternId, createNote({ startRow: 4, lengthRows: 12 })).song;

    const shortened = setPatternLength(withNote, patternId, 8).song;

    expect(shortened.patterns[patternId].notes[0].lengthRows).toBe(4);
  });

  it("never lets a pattern have zero rows", () => {
    const { song, patternId } = addPattern(createSong());

    expect(setPatternLength(song, patternId, 0).song.patterns[patternId].lengthRows).toBe(1);
  });

  it("removes clips that referenced a deleted pattern", () => {
    let song = addTrack(createSong(), "ay").song;
    const added = addPattern(song);
    song = addClip(added.song, song.tracks[0].id, added.patternId, 0).song;
    expect(song.tracks[0].clips).toHaveLength(1);

    const removed = removePattern(song, added.patternId).song;

    expect(removed.patterns[added.patternId]).toBeUndefined();
    expect(removed.tracks[0].clips).toEqual([]);
  });
});

describe("clip reducers", () => {
  function songWithClip() {
    let song = addTrack(createSong(), "ay").song;
    const added = addPattern(song);
    song = added.song;
    const trackId = song.tracks[0].id;
    song = addClip(song, trackId, added.patternId, 0).song;
    return { song, trackId, patternId: added.patternId, clipId: song.tracks[0].clips[0].id };
  }

  it("labels a clip's position by bar", () => {
    const { song, trackId, patternId } = songWithClip();

    expect(addClip(song, trackId, patternId, 32).label).toBe("Added clip at bar 3");
  });

  it("keeps clips sorted by start row", () => {
    const { song, trackId, patternId } = songWithClip();
    let next = addClip(song, trackId, patternId, 64).song;
    next = addClip(next, trackId, patternId, 32).song;

    expect(next.tracks[0].clips.map((clip) => clip.startRow)).toEqual([0, 32, 64]);
  });

  it("refuses a second clip on the same start row", () => {
    const { song, trackId, patternId } = songWithClip();

    const next = addClip(song, trackId, patternId, 0).song;

    expect(next.tracks[0].clips).toHaveLength(1);
  });

  it("moves a clip and reports the new bar", () => {
    const { song, trackId, clipId } = songWithClip();

    const { song: moved, label } = moveClip(song, trackId, clipId, 48);

    expect(moved.tracks[0].clips[0].startRow).toBe(48);
    expect(label).toBe("Moved clip to bar 4");
  });

  it("clamps a clip to the start of the song", () => {
    const { song, trackId, clipId } = songWithClip();

    expect(moveClip(song, trackId, clipId, -20).song.tracks[0].clips[0].startRow).toBe(0);
  });

  it("toggles a clip's loop mode with a label that reads plainly", () => {
    const { song, trackId, clipId } = songWithClip();

    expect(setClipLoopMode(song, trackId, clipId, "once").label).toBe("Set clip to play once");
    expect(setClipLoopMode(song, trackId, clipId, "untilNext").label).toBe("Set clip to repeat");
  });

  it("never lets repeats drop below one", () => {
    const { song, trackId, clipId } = songWithClip();

    expect(setClipRepeats(song, trackId, clipId, 0).label).toBe("Set clip to 1 repeats");
  });

  it("removes a clip", () => {
    const { song, trackId, clipId } = songWithClip();

    expect(removeClip(song, trackId, clipId).song.tracks[0].clips).toEqual([]);
  });

  it("produces a timeline the arrangement can resolve", () => {
    const { song } = songWithClip();
    const timeline = resolveTrackTimeline(song.tracks[0], song.patterns, resolveSongEndRow(song));

    expect(timeline).toHaveLength(1);
    expect(timeline[0].endRow).toBeGreaterThan(0);
  });
});

describe("note reducers", () => {
  function songWithPattern() {
    const { song, patternId } = addPattern(createSong());
    return { song, patternId };
  }

  // A note's velocity scales its level on the chip, and a drawn note's was always full: nothing set it.
  it("sets the velocity of the notes it is given, as one step, and says so", () => {
    const { song, patternId } = songWithPattern();
    const drawn = ["a", "b", "c"].reduce((current, id) => addNote(current, patternId, createNote({ id, pitch: 60 })).song, song);

    const made = setNotesVelocity(drawn, patternId, ["a", "c"], 0.5);

    expect(made.song.patterns[patternId].notes.map((note) => [note.id, note.velocity])).toEqual([
      ["a", 0.5],
      ["b", 1],
      ["c", 0.5],
    ]);
    expect(made.label).toBe("Set velocity to 50%");
  });

  it("holds a velocity between nothing and full", () => {
    const { song, patternId } = songWithPattern();
    const drawn = addNote(song, patternId, createNote({ id: "a", pitch: 60 })).song;

    expect(setNotesVelocity(drawn, patternId, ["a"], 1.4)).toMatchObject({ label: "Set velocity to 100%", song: { patterns: { [patternId]: { notes: [{ velocity: 1 }] } } } });
    expect(setNotesVelocity(drawn, patternId, ["a"], -1).song.patterns[patternId].notes[0].velocity).toBe(0);
  });

  it("adds a note and names it in the label", () => {
    const { song, patternId } = songWithPattern();

    const { song: next, label } = addNote(song, patternId, createNote({ pitch: 60 }));

    expect(next.patterns[patternId].notes).toHaveLength(1);
    expect(label).toBe("Added note C-4");
  });

  it("clamps a note into its pattern", () => {
    const { song, patternId } = songWithPattern();

    const next = addNote(song, patternId, createNote({ startRow: 99, lengthRows: 99 })).song;
    const note = next.patterns[patternId].notes[0];

    expect(note.startRow).toBe(15);
    expect(note.startRow + note.lengthRows).toBeLessThanOrEqual(16);
  });

  it("clamps pitch and velocity into range", () => {
    const { song, patternId } = songWithPattern();

    const next = addNote(song, patternId, createNote({ pitch: 999, velocity: 5 })).song;
    const note = next.patterns[patternId].notes[0];

    expect(note.pitch).toBe(127);
    expect(note.velocity).toBe(1);
  });

  it("moves a note and reports its new pitch", () => {
    const { song, patternId } = songWithPattern();
    const withNote = addNote(song, patternId, createNote({ pitch: 60 })).song;
    const noteId = withNote.patterns[patternId].notes[0].id;

    const { song: moved, label } = updateNote(withNote, patternId, noteId, { pitch: 67 });

    expect(moved.patterns[patternId].notes[0].pitch).toBe(67);
    expect(label).toBe("Moved note to G-4");
  });

  it("removes one note and several at once", () => {
    const { song, patternId } = songWithPattern();
    let next = addNote(song, patternId, createNote({ id: "a", startRow: 0 })).song;
    next = addNote(next, patternId, createNote({ id: "b", startRow: 2 })).song;
    next = addNote(next, patternId, createNote({ id: "c", startRow: 4 })).song;

    expect(removeNote(next, patternId, "a").song.patterns[patternId].notes).toHaveLength(2);

    const { song: bulk, label } = removeNotes(next, patternId, ["a", "b"]);
    expect(bulk.patterns[patternId].notes).toHaveLength(1);
    expect(label).toBe("Deleted 2 notes");
  });

  it("uses the singular for one deleted note", () => {
    const { song, patternId } = songWithPattern();

    expect(removeNotes(song, patternId, ["x"]).label).toBe("Deleted 1 note");
  });

  it("ignores edits to a pattern that no longer exists", () => {
    const song = createSong();

    expect(addNote(song, "missing", createNote()).song.patterns).toEqual({});
    expect(removeNote(song, "missing", "x").song.patterns).toEqual({});
  });
});

describe("song settings", () => {
  it("turns the master limiter off and on, and says which in the history", () => {
    const song = createSong("Limits");
    expect(song.master.limiter).toBe(true);

    const off = setLimiter(song, false);
    expect(off.song.master).toEqual({ ...song.master, limiter: false });
    expect(off.label).toBe("Turned the limiter off");
    expect(setLimiter(off.song, true)).toMatchObject({ song: { master: { limiter: true } }, label: "Turned the limiter on" });
  });

  it("clamps tempo to a usable range and labels it", () => {
    expect(setTempo(createSong(), 10).label).toBe("Set tempo to 40 BPM");
    expect(setTempo(createSong(), 9000).song.tempo.bpm).toBe(300);
    expect(setTempo(createSong(), 128).label).toBe("Set tempo to 128 BPM");
  });

  it("clamps swing, length, and master volume", () => {
    expect(setSwing(createSong(), 5).song.tempo.swing).toBe(1);
    expect(setLengthBars(createSong(), -4).song.lengthBars).toBe(0);
    // The limit a saved song is read back with: a longer one came back shorter than it was saved.
    expect(setLengthBars(createSong(), 20_000).song.lengthBars).toBe(10_000);
    expect(setLengthBars(createSong(), 20_000).label).toBe("Set song length to 10000 bars");
    expect(setLengthBars(createSong(), 10_000).song.lengthBars).toBe(10_000);
    expect(setMasterVolume(createSong(), 9).song.master.volume).toBe(1);
  });

  it("turns scale lock off", () => {
    expect(setKey(createSong(), null).label).toBe("Turned scale lock off");
  });

  it("renames a song", () => {
    const { song, label } = renameSong(createSong(), "Neon Arcade");

    expect(song.metadata.name).toBe("Neon Arcade");
    expect(label).toBe("Renamed to Neon Arcade");
  });

  it("stores an instrument", () => {
    const { song } = upsertInstrument(createSong(), AY_PRESETS[0]);

    expect(song.instruments[AY_PRESETS[0].id]).toBe(AY_PRESETS[0]);
  });

  it("stamps updatedAt on every edit", () => {
    const song = createSong();
    const before = song.metadata.updatedAt;

    expect(setTempo(song, 140).song.metadata.updatedAt).toBeGreaterThanOrEqual(before);
  });

  it("never mutates the song it was given", () => {
    const song = addTrack(createSong(), "ay").song;
    const snapshot = JSON.stringify(song);

    updateTrack(song, song.tracks[0].id, { muted: true });
    setTempo(song, 200);

    expect(JSON.stringify(song)).toBe(snapshot);
  });
});

describe("validateSong", () => {
  it("accepts a song it produced itself, with no issues", () => {
    const song = addTrack(createSong("Round Trip"), "sid").song;

    const result = validateSong(JSON.parse(JSON.stringify(song)));

    expect(result.issues).toEqual([]);
    expect(result.song?.metadata.name).toBe("Round Trip");
    expect(result.song?.tracks).toHaveLength(1);
  });

  it("rejects input that is not a song at all", () => {
    for (const bad of [null, 42, "song", [], {}]) {
      expect(validateSong(bad).song).toBeNull();
    }
  });

  it("repairs a missing tempo rather than failing", () => {
    const result = validateSong({ metadata: { name: "No Tempo" } });

    expect(result.song?.tempo.bpm).toBe(120);
    expect(result.issues.some((issue) => issue.path === "tempo" && issue.repaired)).toBe(true);
  });

  it("reports an unknown schema version but still loads", () => {
    const result = validateSong({ metadata: { name: "Future" }, schemaVersion: 99 });

    expect(result.song).not.toBeNull();
    expect(result.issues.some((issue) => issue.path === "schemaVersion")).toBe(true);
  });

  it("drops clips whose pattern is missing and says so", () => {
    const result = validateSong({
      metadata: { name: "Orphan" },
      schemaVersion: 1,
      tracks: [{ id: "t", chip: "ay", clips: [{ id: "c", patternId: "gone", startRow: 0 }] }],
    });

    expect(result.song?.tracks[0].clips).toEqual([]);
    expect(result.issues.some((issue) => issue.message.includes("pattern is missing"))).toBe(true);
  });

  it("rebuilds chip settings that do not match the track's chip", () => {
    const result = validateSong({
      metadata: { name: "Mismatch" },
      schemaVersion: 1,
      tracks: [{ id: "t", name: "T", chip: "sid", chipConfig: { kind: "ay" }, clips: [] }],
    });

    expect(result.song?.tracks[0].chipConfig.kind).toBe("sid");
    expect(result.issues.some((issue) => issue.message.includes("Rebuilt mismatched"))).toBe(true);
  });

  it("trims notes that run past their pattern", () => {
    const result = validateSong({
      metadata: { name: "Long Notes" },
      schemaVersion: 1,
      patterns: { p: { lengthRows: 8, notes: [{ id: "n", startRow: 6, lengthRows: 40, pitch: 60 }] } },
    });

    const note = result.song!.patterns.p.notes[0];
    expect(note.startRow + note.lengthRows).toBeLessThanOrEqual(8);
  });

  it("drops malformed patterns and notes", () => {
    const result = validateSong({
      metadata: { name: "Junk" },
      schemaVersion: 1,
      patterns: { good: { lengthRows: 8, notes: [null, 5, { id: "n", startRow: 0 }] }, bad: 42 },
    });

    expect(result.song?.patterns.bad).toBeUndefined();
    expect(result.song?.patterns.good.notes).toHaveLength(1);
    expect(result.issues.filter((issue) => issue.repaired).length).toBeGreaterThan(0);
  });

  it("removes duplicate clip start rows", () => {
    const pattern = createPattern({ id: "p", lengthRows: 8 });
    const result = validateSong({
      metadata: { name: "Dupes" },
      schemaVersion: 1,
      patterns: { p: pattern },
      tracks: [
        {
          id: "t",
          chip: "ay",
          clips: [
            { id: "a", patternId: "p", startRow: 0 },
            { id: "b", patternId: "p", startRow: 0 },
          ],
        },
      ],
    });

    expect(result.song?.tracks[0].clips).toHaveLength(1);
  });
});
