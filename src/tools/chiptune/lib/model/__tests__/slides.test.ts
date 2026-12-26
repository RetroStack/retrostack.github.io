/**
 * What a note's slide lands on in its pattern, as the pattern's toolbar and
 * the roll's drawing see it.
 */
import { makeNote, makePattern, makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import type { Note } from "@/tools/chiptune/lib/types";
import { setSlideToNext } from "../editorActions";
import { selectionSlide, slideIntervals, slidesToNext } from "../slides";

const note = (id: string, startRow: number, pitch: number, more: Partial<Note> = {}): Note =>
  makeNote({ id, startRow, lengthRows: 4, pitch, instrumentId: "tone", voiceLock: 0, ...more });

/** A line on voice 0 (C, G, E) under a held note on voice 1. */
const LINE = [note("a", 0, 60), note("b", 4, 67), note("c", 8, 64), note("pad", 0, 48, { lengthRows: 12, voiceLock: 1 })];
const ids = (...given: string[]) => new Set(given);

describe("slidesToNext", () => {
  it("is the interval to the note that follows on the voice", () => {
    expect(Object.fromEntries(slidesToNext(LINE, ids("a", "b")))).toEqual({ a: 7, b: -3 });
  });

  it("comes round to the voice's first note from its last, as a pattern that repeats does", () => {
    expect(Object.fromEntries(slidesToNext(LINE, ids("c")))).toEqual({ c: -4 });
  });

  it("has nothing for a note alone on its voice, or one followed by its own pitch", () => {
    expect(slidesToNext(LINE, ids("pad")).size).toBe(0);
    expect(slidesToNext([note("a", 0, 60), note("b", 4, 60)], ids("a")).size).toBe(0);
  });
});

describe("slideIntervals", () => {
  it("is where each slide lands now, not the interval stored when it was made", () => {
    // Made as a fifth up; the note after it has since been moved to A.
    const moved = [note("a", 0, 60, { slideToNextSemitones: 7 }), note("b", 4, 69)];

    expect(Object.fromEntries(slideIntervals(moved))).toEqual({ a: 9 });
  });

  it("is the stored interval for a slide with nothing to land on, and nothing for a note without one", () => {
    expect(Object.fromEntries(slideIntervals([note("a", 0, 60, { slideToNextSemitones: -5 })]))).toEqual({ a: -5 });
    expect(slideIntervals(LINE).size).toBe(0);
  });
});

describe("selectionSlide", () => {
  const slid = LINE.map((entry) => (entry.id === "a" ? { ...entry, slideToNextSemitones: 7 } : entry));

  it("is nothing with no note selected", () => {
    expect(selectionSlide(LINE, ids())).toBeNull();
  });

  it("is on where every selected note slides", () => {
    expect(selectionSlide(slid, ids("a"))).toEqual({ on: true, possible: true });
    expect(selectionSlide(slid, ids("a", "b"))).toEqual({ on: false, possible: true });
  });

  it("says where no selected note has anything to slide into", () => {
    expect(selectionSlide(LINE, ids("pad"))).toEqual({ on: false, possible: false });
  });
});

describe("setSlideToNext", () => {
  const song = () => makeSong({ patterns: { p: makePattern({ id: "p", lengthRows: 16, notes: LINE }) } });
  const stored = (made: { song: ReturnType<typeof song> }) => Object.fromEntries(made.song.patterns.p.notes.map((entry) => [entry.id, entry.slideToNextSemitones]));

  it("gives each note the interval to the note it slides into, as one step", () => {
    const made = setSlideToNext(song(), "p", ["a", "b"], true);

    expect(stored(made)).toEqual({ a: 7, b: -3, c: undefined, pad: undefined });
    expect(made.label).toBe("Added slide");
    expect(made.slides).toEqual({ a: 7, b: -3 });
  });

  it("leaves a note that has nothing to slide into as it is", () => {
    const made = setSlideToNext(song(), "p", ["pad", "a"], true);

    expect(stored(made)).toEqual({ a: 7, b: undefined, c: undefined, pad: undefined });
    expect(made.slides).toEqual({ a: 7 });
  });

  it("takes the slides away again, and leaves no empty field behind", () => {
    const slid = setSlideToNext(song(), "p", ["a", "b"], true).song;

    const made = setSlideToNext(slid, "p", ["a"], false);

    expect(stored(made)).toEqual({ a: undefined, b: -3, c: undefined, pad: undefined });
    expect("slideToNextSemitones" in made.song.patterns.p.notes[0]).toBe(false);
    expect(made.label).toBe("Removed slide");
  });
});
