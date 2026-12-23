import type { Note } from "@/tools/chiptune/lib/types";
import { allocateVoices, concurrencyAt, noteEndRow, peakConcurrency } from "../voiceAllocator";
import { makeNote, resetTestIds } from "./fixtures";

beforeEach(resetTestIds);

/** A chord: several notes starting together, each one row long by default. */
function chord(pitches: number[], startRow = 0, lengthRows = 4): Note[] {
  return pitches.map((pitch, index) => makeNote({ id: `n${index}`, pitch, startRow, lengthRows }));
}

describe("noteEndRow", () => {
  it("is exclusive", () => {
    expect(noteEndRow(makeNote({ startRow: 4, lengthRows: 4 }))).toBe(8);
  });

  it("treats a non-positive length as one row, so a note is never inaudible", () => {
    expect(noteEndRow(makeNote({ startRow: 4, lengthRows: 0 }))).toBe(5);
    expect(noteEndRow(makeNote({ startRow: 4, lengthRows: -3 }))).toBe(5);
  });
});

describe("allocateVoices — fitting", () => {
  it("places a three-note chord on three voices", () => {
    const { assignment, dropped } = allocateVoices(chord([60, 64, 67]));

    expect(dropped).toEqual([]);
    expect(new Set(assignment.values())).toEqual(new Set([0, 1, 2]));
  });

  it("drops the fourth note of a four-note chord and reports it", () => {
    const { assignment, dropped } = allocateVoices(chord([60, 64, 67, 72]));

    expect(assignment.size).toBe(3);
    expect(dropped).toHaveLength(1);
    // The highest note loses, because allocation runs in pitch order.
    expect(assignment.has("n3")).toBe(false);
  });

  it("reuses a voice once its note has ended", () => {
    const notes = [
      makeNote({ id: "a", startRow: 0, lengthRows: 4 }),
      makeNote({ id: "b", startRow: 4, lengthRows: 4 }),
      makeNote({ id: "c", startRow: 8, lengthRows: 4 }),
    ];

    const { assignment, dropped } = allocateVoices(notes);

    expect(dropped).toEqual([]);
    // A monophonic line should stay on one voice rather than wandering.
    expect(assignment.get("a")).toBe(assignment.get("b"));
    expect(assignment.get("b")).toBe(assignment.get("c"));
  });

  it("treats a note ending exactly where the next starts as non-overlapping", () => {
    const notes = [
      makeNote({ id: "a", startRow: 0, lengthRows: 4 }),
      makeNote({ id: "b", startRow: 4, lengthRows: 4 }),
    ];

    expect(allocateVoices(notes, 1).dropped).toEqual([]);
  });

  it("prefers the most recently freed voice, continuing the line that was there", () => {
    const notes = [
      makeNote({ id: "a", startRow: 0, lengthRows: 2 }), // voice 0, free at 2
      makeNote({ id: "b", startRow: 1, lengthRows: 8 }), // voice 1, free at 9
      makeNote({ id: "c", startRow: 10 }),
    ];

    // Voice 1 was freed at row 9, voice 0 back at row 2, so the newer one wins.
    expect(allocateVoices(notes).assignment.get("c")).toBe(1);
  });

  it("leaves untouched voices free rather than spreading a line across the chip", () => {
    const line = [0, 4, 8, 12].map((startRow, index) =>
      makeNote({ id: `n${index}`, startRow, lengthRows: 4 }),
    );

    const voices = new Set(allocateVoices(line).assignment.values());

    // A SID needs a clear neighbour for ring-mod and hard sync, and the piano
    // roll colours notes by voice — a melody must not flicker between colours.
    expect(voices).toEqual(new Set([0]));
  });

  it("never steals from a still-sounding note", () => {
    const notes = [
      ...chord([60, 64, 67], 0, 16),
      makeNote({ id: "late", startRow: 8, lengthRows: 4 }),
    ];

    const { assignment, dropped } = allocateVoices(notes);

    expect(dropped).toEqual(["late"]);
    // The three sustaining notes are untouched.
    expect(assignment.size).toBe(3);
  });

  it("handles an empty pattern", () => {
    expect(allocateVoices([])).toEqual({ assignment: new Map(), dropped: [] });
  });

  it("drops everything when there are no voices at all", () => {
    const { assignment, dropped } = allocateVoices(chord([60, 64]), 0);

    expect(assignment.size).toBe(0);
    expect(dropped).toHaveLength(2);
  });

  it("respects a custom voice count", () => {
    expect(allocateVoices(chord([60, 64, 67]), 2).dropped).toHaveLength(1);
    expect(allocateVoices(chord([60, 64, 67]), 4).dropped).toEqual([]);
  });
});

describe("allocateVoices — voiceLock", () => {
  it("places a pinned note on its chosen voice", () => {
    const notes = [makeNote({ id: "pinned", voiceLock: 2 })];

    expect(allocateVoices(notes).assignment.get("pinned")).toBe(2);
  });

  it("keeps unpinned notes off a voice a pinned note already holds", () => {
    const notes = [
      makeNote({ id: "pinned", startRow: 0, lengthRows: 8, voiceLock: 0 }),
      makeNote({ id: "free1", startRow: 0, lengthRows: 8, pitch: 64 }),
      makeNote({ id: "free2", startRow: 0, lengthRows: 8, pitch: 67 }),
    ];

    const { assignment, dropped } = allocateVoices(notes);

    expect(dropped).toEqual([]);
    expect(assignment.get("pinned")).toBe(0);
    expect(assignment.get("free1")).not.toBe(0);
    expect(assignment.get("free2")).not.toBe(0);
  });

  it("drops the later of two pinned notes fighting over one voice", () => {
    const notes = [
      makeNote({ id: "first", startRow: 0, lengthRows: 8, voiceLock: 1 }),
      makeNote({ id: "second", startRow: 4, lengthRows: 8, voiceLock: 1 }),
    ];

    const { assignment, dropped } = allocateVoices(notes);

    expect(assignment.get("first")).toBe(1);
    expect(dropped).toEqual(["second"]);
  });

  it("ignores a lock pointing at a voice the chip does not have", () => {
    const notes = [makeNote({ id: "bad", voiceLock: 2 })];

    // With two voices, a lock on voice 2 is meaningless and falls back to free
    // allocation rather than dropping the note.
    const { assignment, dropped } = allocateVoices(notes, 2);

    expect(dropped).toEqual([]);
    expect(assignment.get("bad")).toBeLessThan(2);
  });
});

/*
 * Pinned notes are placed first, and a voice was then taken to be busy until
 * the end of the last note pinned to it, from the first row on. A track is
 * allocated whole, so one note pinned to a voice far into a song took that
 * voice away from every unpinned note before it: a three-note chord at the
 * start lost a note to a pin forty bars later.
 */
describe("allocateVoices — a pinned note and the unpinned notes around it", () => {
  it("leaves its voice to notes that are over before it starts", () => {
    const notes = [
      makeNote({ id: "pinned", startRow: 640, lengthRows: 4, voiceLock: 0 }),
      ...chord([60, 64, 67], 0, 4),
    ];

    const { assignment, dropped } = allocateVoices(notes);

    expect(dropped).toEqual([]);
    expect(new Set(chord([60, 64, 67], 0, 4).map((note) => assignment.get(note.id)))).toEqual(new Set([0, 1, 2]));
    expect(assignment.get("pinned")).toBe(0);
  });

  it("gives its voice back when it is over", () => {
    const notes = [
      makeNote({ id: "pinned", startRow: 0, lengthRows: 4, voiceLock: 0 }),
      ...chord([60, 64, 67], 8, 4),
    ];

    expect(allocateVoices(notes).dropped).toEqual([]);
  });

  it("keeps off its voice a note that would still be sounding when it starts", () => {
    const notes = [
      makeNote({ id: "pinned", startRow: 4, lengthRows: 4, voiceLock: 0 }),
      makeNote({ id: "long", startRow: 0, lengthRows: 8, pitch: 60 }),
    ];

    const { assignment, dropped } = allocateVoices(notes);

    expect(dropped).toEqual([]);
    expect(assignment.get("pinned")).toBe(0);
    expect(assignment.get("long")).not.toBe(0);
  });

  it("drops a note that fits no voice without running into a pinned one, and never the pinned one", () => {
    const notes = [
      makeNote({ id: "pin0", startRow: 4, lengthRows: 4, voiceLock: 0 }),
      makeNote({ id: "pin1", startRow: 4, lengthRows: 4, voiceLock: 1 }),
      makeNote({ id: "pin2", startRow: 4, lengthRows: 4, voiceLock: 2 }),
      makeNote({ id: "long", startRow: 0, lengthRows: 8, pitch: 60 }),
      makeNote({ id: "short", startRow: 0, lengthRows: 4, pitch: 64 }),
    ];

    const { assignment, dropped } = allocateVoices(notes);

    // The short note is over in time; the long one is not.
    expect(dropped).toEqual(["long"]);
    expect([assignment.get("pin0"), assignment.get("pin1"), assignment.get("pin2")]).toEqual([0, 1, 2]);
    expect(assignment.has("short")).toBe(true);
  });

  it("keeps a line on the voice a pinned note has just left, as it does after any note", () => {
    const notes = [
      makeNote({ id: "pinned", startRow: 0, lengthRows: 4, voiceLock: 2 }),
      makeNote({ id: "next", startRow: 4, lengthRows: 4, pitch: 62 }),
    ];

    expect(allocateVoices(notes).assignment.get("next")).toBe(2);
  });

  it("does this for a pin in every pass of a looped pattern", () => {
    // Four passes of a pattern of 16 rows: a pin on voice 0 at row 8, and a chord at row 0.
    const notes = [0, 16, 32, 48].flatMap((offset) => [
      makeNote({ id: `pin-${offset}`, startRow: offset + 8, lengthRows: 4, voiceLock: 0 }),
      ...chord([60, 64, 67], offset, 4).map((note) => ({ ...note, id: `${note.id}-${offset}` })),
    ]);

    expect(allocateVoices(notes).dropped).toEqual([]);
  });
});

describe("allocateVoices — determinism", () => {
  it("allocates identically regardless of input order", () => {
    const notes = chord([67, 60, 64], 0, 4);
    const shuffled = [notes[2], notes[0], notes[1]];

    expect(allocateVoices(shuffled).assignment).toEqual(allocateVoices(notes).assignment);
  });

  it("breaks ties by pitch then id, never by array position", () => {
    const a = makeNote({ id: "zzz", pitch: 60, startRow: 0, lengthRows: 8 });
    const b = makeNote({ id: "aaa", pitch: 60, startRow: 0, lengthRows: 8 });

    // Same row and pitch, so the id decides: "aaa" takes voice 0.
    expect(allocateVoices([a, b]).assignment.get("aaa")).toBe(0);
    expect(allocateVoices([b, a]).assignment.get("aaa")).toBe(0);
  });

  it("reports drops in pattern order, so the Issues panel reads downward", () => {
    const notes = [
      ...chord([60, 62, 64, 66], 0, 4), // one drop at row 0
      ...chord([70, 72, 74, 76], 8, 4), // one drop at row 8
    ].map((note, index) => ({ ...note, id: `n${index}` }));

    const { dropped } = allocateVoices(notes);

    expect(dropped).toHaveLength(2);
    const droppedRows = dropped.map((id) => notes.find((note) => note.id === id)!.startRow);
    expect(droppedRows).toEqual([0, 8]);
  });
});

describe("concurrencyAt and peakConcurrency", () => {
  it("counts notes sounding at a row, with an exclusive end", () => {
    const notes = chord([60, 64], 4, 4);

    expect(concurrencyAt(notes, 3)).toBe(0);
    expect(concurrencyAt(notes, 4)).toBe(2);
    expect(concurrencyAt(notes, 7)).toBe(2);
    expect(concurrencyAt(notes, 8)).toBe(0);
  });

  it("finds the busiest moment in a pattern", () => {
    const notes = [
      makeNote({ id: "a", startRow: 0, lengthRows: 16 }),
      makeNote({ id: "b", startRow: 4, lengthRows: 16 }),
      makeNote({ id: "c", startRow: 8, lengthRows: 16 }),
      makeNote({ id: "d", startRow: 12, lengthRows: 16 }),
    ];

    expect(peakConcurrency(notes)).toBe(4);
  });

  it("is zero for an empty pattern", () => {
    expect(peakConcurrency([])).toBe(0);
    expect(concurrencyAt([], 0)).toBe(0);
  });

  it("agrees with the allocator about whether a pattern fits", () => {
    const fits = chord([60, 64, 67], 0, 4);
    const overflows = chord([60, 64, 67, 72], 0, 4);

    expect(peakConcurrency(fits)).toBe(3);
    expect(allocateVoices(fits).dropped).toEqual([]);

    expect(peakConcurrency(overflows)).toBe(4);
    expect(allocateVoices(overflows).dropped).toHaveLength(1);
  });
});
