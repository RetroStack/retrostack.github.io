/**
 * Writing a pattern's notes for an agent: text, single notes and drum steps.
 */
import { drumSteps, describePattern } from "@/tools/chiptune/lib/agent/editor/describe";
import { editNotes, setDrumSteps, writeNotes } from "@/tools/chiptune/lib/agent/editor/notes";
import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import { makeClip, makeNote, makePattern, makeSong, makeTrack, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import type { Instrument, Song } from "@/tools/chiptune/lib/types";

beforeEach(() => resetTestIds());

const lead = { ...(findPreset("ay-square-lead") as Instrument), id: "lead" };

/** An AY track playing a 16-row pattern with two notes on it. */
function song(): Song {
  const pattern = makePattern({
    id: "p",
    lengthRows: 16,
    notes: [makeNote({ id: "n1", startRow: 0, pitch: 60, instrumentId: "lead" }), makeNote({ id: "n2", startRow: 4, pitch: 64, instrumentId: "lead" })],
  });
  const track = makeTrack({ chip: "ay", clips: [makeClip("p", { startRow: 0 })] });
  return makeSong({ tracks: [track], patterns: { p: pattern }, instruments: { lead } });
}

const notesOf = (edited: Song) =>
  edited.patterns.p.notes.map((note) => [note.startRow, note.lengthRows, note.pitch, note.instrumentId]).sort((a, b) => Number(a[0]) - Number(b[0]) || Number(a[2]) - Number(b[2]));

describe("writeNotes", () => {
  it("replaces the pattern's notes with what the text says, chords, holds and cuts included", () => {
    const written = writeNotes(song(), "p", [{ text: "C-4 . - . [C-4 E-4] . . ." }], { replace: true, instrumentId: "lead" });

    expect(notesOf(written.song)).toEqual([
      [0, 2, 60, "lead"],
      [4, 4, 60, "lead"],
      [4, 4, 64, "lead"],
    ]);
    expect(written.label).toBe("Wrote 3 notes");
    expect(written.added).toHaveLength(3);
    expect(new Set(written.added).size).toBe(3);
  });

  it("adds to the notes already there, from a row, transposed", () => {
    const written = writeNotes(song(), "p", [{ text: "C-4 D-4", transpose: 12 }], { replace: false, startRow: 8, instrumentId: "lead" });

    expect(notesOf(written.song)).toEqual([
      [0, 1, 60, "lead"],
      [4, 1, 64, "lead"],
      [8, 1, 72, "lead"],
      [9, 1, 74, "lead"],
    ]);
    expect(written.label).toBe("Added 2 notes");
  });

  it("stops a note that runs past the loop point there, and refuses one that starts past it", () => {
    const trimmed = writeNotes(song(), "p", [{ text: "C-4 . . ." }], { replace: true, startRow: 14, instrumentId: "lead" });
    expect(notesOf(trimmed.song)).toEqual([[14, 2, 60, "lead"]]);

    expect(() => writeNotes(song(), "p", [{ text: ". C-4" }], { replace: true, startRow: 15, instrumentId: "lead" })).toThrow(
      /row 16, past the pattern's 16 rows/,
    );
  });

  it("names the voice and the token it cannot read", () => {
    expect(() => writeNotes(song(), "p", [{ text: "C-4" }, { text: "C-4 X-9" }], { replace: true, instrumentId: "lead" })).toThrow(
      /voices\[1\]: Unrecognised note "X-9" at row 1/,
    );
  });

  it("copies a preset in under its own id, and refuses one for the other chip", () => {
    const written = writeNotes(song(), "p", [{ text: "C-2", instrumentId: "ay-kick" }], { replace: false, instrumentId: "lead" });
    expect(written.song.instruments["ay-kick"]).toEqual(findPreset("ay-kick"));

    expect(() => writeNotes(song(), "p", [{ text: "C-2", instrumentId: "sid-kick" }], { replace: false, instrumentId: "lead" })).toThrow(
      /is a SID instrument, but this pattern plays on an AY track/,
    );
  });

  it("needs an instrument to write with", () => {
    expect(() => writeNotes(song(), "p", [{ text: "C-4" }], { replace: true, instrumentId: null })).toThrow(/give instrumentId/);
  });
});

describe("editNotes", () => {
  const defaults = { instrumentId: "lead", lengthRows: 4 };

  it("adds, moves, resizes and removes in one history entry", () => {
    const edited = editNotes(
      song(),
      "p",
      {
        add: [{ startRow: 8, pitch: "G-4" }],
        update: [{ id: "n2", pitch: "F-4" }],
        remove: ["n1"],
      },
      defaults,
    );

    expect(notesOf(edited.song)).toEqual([
      [4, 1, 65, "lead"],
      [8, 4, 67, "lead"],
    ]);
    expect(edited.label).toBe("Edited 3 notes");
    expect(edited.added).toHaveLength(1);
  });

  it("labels a single change as the roll does", () => {
    expect(editNotes(song(), "p", { add: [{ startRow: 2, pitch: "D-4" }] }, defaults).label).toBe("Added note D-4");
    expect(editNotes(song(), "p", { update: [{ id: "n1", startRow: 2 }] }, defaults).label).toBe("Moved note");
    expect(editNotes(song(), "p", { update: [{ id: "n1", lengthRows: 3 }] }, defaults).label).toBe("Resized note");
    expect(editNotes(song(), "p", { remove: ["n1", "n2"] }, defaults).label).toBe("Deleted 2 notes");
  });

  it("checks everything before changing anything", () => {
    expect(() => editNotes(song(), "p", { remove: ["gone"] }, defaults)).toThrow(/No note "gone"/);
    expect(() => editNotes(song(), "p", { update: [{ id: "n1", startRow: 1 }], remove: ["n1"] }, defaults)).toThrow(/both moved and removed/);
    expect(() => editNotes(song(), "p", { add: [{ startRow: 16, pitch: "C-4" }] }, defaults)).toThrow(/row 16, past the pattern's 16 rows/);
    expect(() => editNotes(song(), "p", { add: [{ startRow: 0, pitch: "Q" }] }, defaults)).toThrow(/is not a pitch/);
    expect(() => editNotes(song(), "p", {}, defaults)).toThrow(/Nothing to change/);
  });
});

describe("drum steps", () => {
  /** A drum pattern on a SID track: one kick on the first step. */
  function drums(): Song {
    const kick = findPreset("sid-kick") as Instrument;
    const pattern = makePattern({ id: "p", lengthRows: 16, editorMode: "drums", notes: [makeNote({ id: "k", startRow: 0, pitch: 36, instrumentId: kick.id })] });
    const track = makeTrack({ chip: "sid", clips: [makeClip("p", { startRow: 0 })] });
    return makeSong({ tracks: [track], patterns: { p: pattern }, instruments: { [kick.id]: kick } });
  }

  it("reads the grid as a string per lane", () => {
    expect(drumSteps(drums().patterns.p, 4)).toEqual({
      "hat-open": "................",
      hat: "................",
      snare: "................",
      kick: "x...............",
    });
  });

  it("sets whole lanes as clicking the cells does, with the presets for the track's chip", () => {
    const edited = setDrumSteps(drums(), "p", { kick: "....x", snare: "..x" });

    expect(drumSteps(edited.song.patterns.p, 4)).toMatchObject({ kick: "....x...........", snare: "..x.............", hat: "................" });
    expect(edited.song.instruments["sid-snare"]).toEqual(findPreset("sid-snare"));
    expect(edited.label).toBe("Changed drum steps");
  });

  it("refuses a lane, a step or a length the grid does not have", () => {
    expect(() => setDrumSteps(drums(), "p", { cowbell: "x" })).toThrow(/No drum lane "cowbell"/);
    expect(() => setDrumSteps(drums(), "p", { kick: "x-x" })).toThrow(/x for a hit and \. for none/);
    expect(() => setDrumSteps(drums(), "p", { kick: "x".repeat(17) })).toThrow(/17 steps; this pattern has 16/);
    expect(() => setDrumSteps(drums(), "p", { kick: undefined })).toThrow(/Give at least one lane/);
  });

  it("shows the grid and the voices in the pattern read", () => {
    const described = describePattern(drums(), "p");
    expect(described).toMatchObject({ drums: { kick: "x..............." }, notesOffGrid: 0, dropped: [] });
    expect(described.notes[0]).toMatchObject({ id: "k", voice: 0 });
  });
});
