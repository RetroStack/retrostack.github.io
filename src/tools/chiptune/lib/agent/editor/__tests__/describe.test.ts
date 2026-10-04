/**
 * The open song as an agent reads it.
 */
import { describePattern, describeSongStructure, parsePitch } from "@/tools/chiptune/lib/agent/editor/describe";
import { makeNote, makePattern, makeTrackSong, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";

beforeEach(() => resetTestIds());

describe("parsePitch", () => {
  it("reads the editor's note names, plain ones and MIDI numbers", () => {
    expect(["C-4", "C4", "c#4", "Db4", "A#3", "60"].map(parsePitch)).toEqual([60, 60, 61, 61, 58, 60]);
  });

  it("refuses anything else, saying what it takes", () => {
    expect(() => parsePitch("H4")).toThrow(/name such as C-4/);
    expect(() => parsePitch("128")).toThrow(/MIDI number 0-127/);
  });
});

describe("describeSongStructure", () => {
  it("gives each clip the span it really plays, as the arrangement shows it", () => {
    // Two clips of a 16-row pattern: the first repeats until the second starts.
    const { song, pattern } = makeTrackSong(16, [
      { id: "first", startRow: 0, loopMode: "untilNext" },
      { id: "second", startRow: 48, loopMode: "once", repeats: 1 },
    ]);

    const structure = describeSongStructure(song);

    expect(structure.tracks[0].clips).toEqual([
      expect.objectContaining({ id: "first", startRow: 0, at: "001:1:00", endRow: 48, loopMode: "untilNext" }),
      expect.objectContaining({ id: "second", startRow: 48, at: "004:1:00", endRow: 64, repeats: 1 }),
    ]);
    expect(structure.patterns).toEqual([expect.objectContaining({ id: pattern.id, playedBy: ["first", "second"], lengthRows: 16 })]);
    expect(structure).toMatchObject({ endRow: 64, bars: 4, duration: "0:08" });
  });

  it("names the key and the chords as the chord lane does", () => {
    const { song } = makeTrackSong(16, [], {
      key: { root: 9, scale: "naturalMinor" },
      chords: [{ id: "c1", startRow: 16, lengthRows: 16, root: 5, quality: "major7" }],
    });

    const structure = describeSongStructure(song);

    expect(structure.key).toMatchObject({ root: "A", scale: "naturalMinor" });
    expect(structure.key?.label).toMatch(/^A /);
    expect(structure.chords).toEqual([
      { id: "c1", startRow: 16, lengthRows: 16, at: "002:1:00", label: expect.stringMatching(/^F/), root: "F", quality: "major7" },
    ]);
  });
});

describe("describePattern", () => {
  const pattern = makePattern({
    id: "p1",
    lengthRows: 16,
    notes: [
      makeNote({ id: "late", startRow: 8, pitch: 64 }),
      makeNote({ id: "high", startRow: 0, pitch: 67 }),
      makeNote({ id: "low", startRow: 0, pitch: 60, slideToNextSemitones: 2 }),
    ],
  });
  const { song } = makeTrackSong(16, [], { patterns: { p1: pattern } });

  it("lists the notes by row and then pitch, with their names", () => {
    const described = describePattern(song, "p1");

    expect(described.notes.map((note) => [note.id, note.pitch])).toEqual([
      ["low", "C-4"],
      ["high", "G-4"],
      ["late", "E-4"],
    ]);
    expect(described.notes[0]).toMatchObject({ midi: 60, slideToNextSemitones: 2 });
    expect(described.nextOffset).toBeNull();
  });

  it("pages a long pattern", () => {
    expect(describePattern(song, "p1", { offset: 1, limit: 1 })).toMatchObject({ offset: 1, nextOffset: 2, notes: [{ id: "high" }] });
  });

  it("says so for a pattern the song does not have", () => {
    expect(() => describePattern(song, "nope")).toThrow(/No pattern "nope"/);
  });
});
