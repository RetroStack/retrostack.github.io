/**
 * The editor's compound edits, which its handlers and its agent tools share.
 */
import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import { addClipWithNewPattern, addDrumHit, choosePreset, duplicateClipPattern, duplicatePattern, setTrackFlag, toggleTrackFlag } from "@/tools/chiptune/lib/model/editorActions";
import { makeClip, makeNote, makePattern, makeSong, makeTrack, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import type { Instrument, Song } from "@/tools/chiptune/lib/types";

beforeEach(() => resetTestIds());

function songWithPattern(): { song: Song; patternId: string; trackId: string } {
  const pattern = makePattern({ lengthRows: 16, notes: [makeNote({ id: "a", instrumentId: "old" }), makeNote({ id: "b", startRow: 4, instrumentId: "old" })] });
  const track = makeTrack({ chip: "ay" });
  return { song: makeSong({ tracks: [track], patterns: { [pattern.id]: pattern } }), patternId: pattern.id, trackId: track.id };
}

describe("addClipWithNewPattern", () => {
  it("places a clip on a pattern of its own and says which", () => {
    const { song, trackId, patternId: existing } = songWithPattern();

    const placed = addClipWithNewPattern(song, trackId, 16);

    expect(placed.label).toBe("Added clip");
    expect(placed.patternId).not.toBe(existing);
    expect(placed.song.patterns[placed.patternId].notes).toEqual([]);
    const clip = placed.song.tracks[0].clips.find((entry) => entry.id === placed.clipId);
    expect(clip).toMatchObject({ startRow: 16, patternId: placed.patternId });
  });
});

describe("track flags", () => {
  it("mutes and unmutes, labelled for the history", () => {
    const { song, trackId } = songWithPattern();

    const muted = toggleTrackFlag(song, trackId, "muted");
    const unmuted = toggleTrackFlag(muted.song, trackId, "muted");

    expect([muted.label, muted.song.tracks[0].muted]).toEqual(["Muted track", true]);
    expect([unmuted.label, unmuted.song.tracks[0].muted]).toEqual(["Unmuted track", false]);
  });

  it("sets a flag to the value asked for, whatever it was", () => {
    const { song, trackId } = songWithPattern();

    const soloed = setTrackFlag(setTrackFlag(song, trackId, "soloed", true).song, trackId, "soloed", true);

    expect([soloed.label, soloed.song.tracks[0].soloed]).toEqual(["Soloed track", true]);
  });
});

describe("choosePreset", () => {
  const bell = findPreset("ay-bell") as Instrument;

  it("copies the preset in under a new id and points the pattern's notes at the copy", () => {
    const { song, patternId } = songWithPattern();

    const chosen = choosePreset(song, bell, patternId, "copy-1");

    expect(chosen).toMatchObject({ label: `Chose ${bell.name}`, instrumentId: "copy-1" });
    expect(chosen.song.instruments["copy-1"]).toEqual({ ...bell, id: "copy-1" });
    expect(chosen.song.patterns[patternId].notes.map((note) => note.instrumentId)).toEqual(["copy-1", "copy-1"]);
    // The shared preset is never edited in place.
    expect(findPreset("ay-bell")?.id).toBe("ay-bell");
  });

  it("only adds the instrument when no pattern is open", () => {
    const { song, patternId } = songWithPattern();

    const chosen = choosePreset(song, bell, null, "copy-1");

    expect(chosen.song.instruments["copy-1"]).toBeDefined();
    expect(chosen.song.patterns[patternId].notes.map((note) => note.instrumentId)).toEqual(["old", "old"]);
  });
});

describe("addDrumHit", () => {
  it("copies the lane's preset into the song the first time, then reuses it", () => {
    const { song, patternId } = songWithPattern();

    const first = addDrumHit(song, patternId, { startRow: 0, pitch: 36, lengthRows: 1 }, "ay-kick");
    const second = addDrumHit(first.song, patternId, { startRow: 8, pitch: 36, lengthRows: 1 }, "ay-kick");

    expect(first.song.instruments["ay-kick"]).toEqual(findPreset("ay-kick"));
    const kicks = second.song.patterns[patternId].notes.filter((note) => note.instrumentId === "ay-kick");
    expect(kicks.map((note) => note.startRow)).toEqual([0, 8]);
    expect(Object.keys(second.song.instruments)).toEqual(Object.keys(first.song.instruments));
  });
});

/*
 * Every clip makes a pattern, and a pattern two clips share is changed for
 * both when either is edited. Nothing made a copy of one, so a part could not
 * be given notes of its own without being written out again.
 */
describe("duplicating a pattern", () => {
  function shared() {
    const verse = makePattern({ id: "verse", name: "Verse", lengthRows: 8, editorMode: "drums", notes: [makeNote({ id: "a", pitch: 60 }), makeNote({ id: "b", startRow: 4, pitch: 64 })] });
    const track = makeTrack({ id: "t1", clips: [makeClip("verse", { id: "c1", startRow: 0 }), makeClip("verse", { id: "c2", startRow: 8 })] });
    return makeSong({ tracks: [track], patterns: { verse } });
  }

  it("makes a copy with the pattern's notes, length and view, under a name that says what it is", () => {
    const made = duplicatePattern(shared(), "verse");
    const copy = made.song.patterns[made.patternId!];

    expect(made.patternId).not.toBe("verse");
    expect(copy).toMatchObject({ name: "Verse Copy", lengthRows: 8, editorMode: "drums" });
    expect(copy.notes.map(({ startRow, pitch }) => [startRow, pitch])).toEqual([
      [0, 60],
      [4, 64],
    ]);
    expect(made.label).toBe("Duplicated pattern Verse");
  });

  it("gives the copy notes of its own: changing one does not change the other's", () => {
    const made = duplicatePattern(shared(), "verse");
    const ids = made.song.patterns[made.patternId!].notes.map((note) => note.id);

    expect(ids).toHaveLength(2);
    expect(ids).not.toContain("a");
    expect(ids).not.toContain("b");
    expect(made.song.patterns.verse.notes.map((note) => note.id)).toEqual(["a", "b"]);
  });

  it("leaves every clip on the pattern it had", () => {
    const made = duplicatePattern(shared(), "verse");

    expect(made.song.tracks[0].clips.map((clip) => clip.patternId)).toEqual(["verse", "verse"]);
  });

  it("makes nothing of a pattern that is not there", () => {
    const song = shared();
    const made = duplicatePattern(song, "nowhere");

    expect(made.patternId).toBeNull();
    expect(Object.keys(made.song.patterns)).toEqual(["verse"]);
  });

  it("gives a clip a copy of its own, in one step, and leaves the other clip on the first", () => {
    const made = duplicateClipPattern(shared(), "t1", "c2");

    expect(made.patternId).not.toBeNull();
    expect(made.song.tracks[0].clips.map((clip) => [clip.id, clip.patternId])).toEqual([
      ["c1", "verse"],
      ["c2", made.patternId],
    ]);
    expect(made.label).toBe("Duplicated pattern Verse");
  });

  it("makes nothing for a clip that is not there", () => {
    const made = duplicateClipPattern(shared(), "t1", "nowhere");

    expect(made.patternId).toBeNull();
    expect(Object.keys(made.song.patterns)).toEqual(["verse"]);
  });
});
