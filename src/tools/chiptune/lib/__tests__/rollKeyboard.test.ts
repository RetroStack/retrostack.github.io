import { describeAction, describeNote, navigationOrder, rollKeyAction, type RollKeyContext } from "../rollKeyboard";
import { createNote } from "@/tools/chiptune/lib/model/defaults";
import type { Note } from "@/tools/chiptune/lib/types";

const TEMPO = { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 };

const note = (id: string, startRow: number, pitch: number, lengthRows = 4): Note => ({
  ...createNote({ startRow, pitch, lengthRows, instrumentId: "test" }),
  id,
});

const NOTES = [note("a", 0, 60), note("b", 4, 64), note("c", 8, 67)];

function context(overrides: Partial<RollKeyContext> = {}): RollKeyContext {
  return {
    notes: NOTES,
    focusedId: "b",
    snapRows: 4,
    patternRows: 16,
    defaultLengthRows: 4,
    readOnly: false,
    ...overrides,
  };
}

const press = (key: string, shiftKey = false) => ({ key, shiftKey });

describe("navigationOrder", () => {
  it("walks the pattern the way it plays", () => {
    const shuffled = [NOTES[2], NOTES[0], NOTES[1]];
    expect(navigationOrder(shuffled).map((entry) => entry.id)).toEqual(["a", "b", "c"]);
  });

  it("puts the higher note first when two start together", () => {
    // A chord reads top-down, which is how it is written and how it is drawn.
    const chord = [note("low", 0, 60), note("high", 0, 67)];
    expect(navigationOrder(chord).map((entry) => entry.id)).toEqual(["high", "low"]);
  });

  it("is stable for notes that are otherwise identical", () => {
    const twins = [note("z", 0, 60), note("y", 0, 60)];
    expect(navigationOrder(twins).map((entry) => entry.id)).toEqual(["y", "z"]);
  });
});

describe("navigation", () => {
  it("moves down the pattern", () => {
    expect(rollKeyAction(press("ArrowDown"), context())).toEqual({ kind: "focus", noteId: "c" });
  });

  it("moves up the pattern", () => {
    expect(rollKeyAction(press("ArrowUp"), context())).toEqual({ kind: "focus", noteId: "a" });
  });

  it("wraps rather than stopping at the ends", () => {
    expect(rollKeyAction(press("ArrowDown"), context({ focusedId: "c" }))).toEqual({ kind: "focus", noteId: "a" });
    expect(rollKeyAction(press("ArrowUp"), context({ focusedId: "a" }))).toEqual({ kind: "focus", noteId: "c" });
  });

  it("jumps to the ends", () => {
    expect(rollKeyAction(press("Home"), context())).toEqual({ kind: "focus", noteId: "a" });
    expect(rollKeyAction(press("End"), context())).toEqual({ kind: "focus", noteId: "c" });
  });

  it("starts at the first note when nothing is focused yet", () => {
    expect(rollKeyAction(press("ArrowDown"), context({ focusedId: null }))).toEqual({ kind: "focus", noteId: "a" });
  });

  it("still navigates a read-only pattern", () => {
    // Reading a built-in song with the keyboard has to work; only editing it
    // is refused.
    expect(rollKeyAction(press("ArrowDown"), context({ readOnly: true }))).toEqual({ kind: "focus", noteId: "c" });
  });

  it("does nothing in an empty pattern", () => {
    expect(rollKeyAction(press("ArrowDown"), context({ notes: [], focusedId: null }))).toBeNull();
  });
});

describe("moving a note", () => {
  it("moves later by one snap step", () => {
    expect(rollKeyAction(press("ArrowRight"), context())).toEqual({
      kind: "move",
      noteId: "b",
      startRow: 8,
      pitch: 64,
    });
  });

  it("moves earlier by one snap step", () => {
    expect(rollKeyAction(press("ArrowLeft"), context())).toEqual({
      kind: "move",
      noteId: "b",
      startRow: 0,
      pitch: 64,
    });
  });

  it("stops at the start of the pattern", () => {
    expect(rollKeyAction(press("ArrowLeft"), context({ focusedId: "a" }))).toBeNull();
  });

  it("never lets a note run past the loop boundary", () => {
    // Past it, the reducer would truncate the note without saying so.
    const long = [note("only", 12, 60, 4)];
    expect(rollKeyAction(press("ArrowRight"), context({ notes: long, focusedId: "only" }))).toBeNull();
  });

  it("follows the snap setting rather than a fixed step", () => {
    const action = rollKeyAction(press("ArrowRight"), context({ snapRows: 1 }));
    expect(action).toMatchObject({ kind: "move", startRow: 5 });
  });
});

describe("transposing", () => {
  it("raises a semitone with shift up", () => {
    expect(rollKeyAction(press("ArrowUp", true), context())).toEqual({
      kind: "move",
      noteId: "b",
      startRow: 4,
      pitch: 65,
    });
  });

  it("lowers a semitone with shift down", () => {
    expect(rollKeyAction(press("ArrowDown", true), context())).toMatchObject({ pitch: 63 });
  });

  it("stops at the ends of the MIDI range", () => {
    const top = [note("top", 0, 127)];
    const bottom = [note("bottom", 0, 0)];

    expect(rollKeyAction(press("ArrowUp", true), context({ notes: top, focusedId: "top" }))).toBeNull();
    expect(rollKeyAction(press("ArrowDown", true), context({ notes: bottom, focusedId: "bottom" }))).toBeNull();
  });
});

describe("resizing", () => {
  it("lengthens by one snap step", () => {
    expect(rollKeyAction(press("ArrowRight", true), context())).toEqual({
      kind: "resize",
      noteId: "b",
      lengthRows: 8,
    });
  });

  it("shortens by one snap step", () => {
    expect(rollKeyAction(press("ArrowLeft", true), context({ snapRows: 1 }))).toEqual({
      kind: "resize",
      noteId: "b",
      lengthRows: 3,
    });
  });

  it("never shrinks a note to nothing", () => {
    const tiny = [note("tiny", 0, 60, 1)];
    expect(rollKeyAction(press("ArrowLeft", true), context({ notes: tiny, focusedId: "tiny", snapRows: 1 }))).toBeNull();
  });

  it("stops at the loop boundary", () => {
    const full = [note("full", 0, 60, 16)];
    expect(rollKeyAction(press("ArrowRight", true), context({ notes: full, focusedId: "full" }))).toBeNull();
  });
});

describe("adding and removing", () => {
  it("adds after the focused note, at its pitch", () => {
    expect(rollKeyAction(press("Enter"), context())).toEqual({
      kind: "add",
      startRow: 8,
      pitch: 64,
      lengthRows: 4,
    });
  });

  it("starts an empty pattern at the beginning on middle C", () => {
    expect(rollKeyAction(press("Enter"), context({ notes: [], focusedId: null }))).toEqual({
      kind: "add",
      startRow: 0,
      pitch: 60,
      lengthRows: 4,
    });
  });

  it("shortens the new note rather than letting it overrun the pattern", () => {
    const late = [note("late", 12, 60, 2)];
    expect(rollKeyAction(press("Enter"), context({ notes: late, focusedId: "late" }))).toEqual({
      kind: "add",
      startRow: 14,
      pitch: 60,
      lengthRows: 2,
    });
  });

  it("adds nothing when there is no room left", () => {
    const full = [note("full", 0, 60, 16)];
    expect(rollKeyAction(press("Enter"), context({ notes: full, focusedId: "full" }))).toBeNull();
  });

  it("removes with either delete key", () => {
    expect(rollKeyAction(press("Delete"), context())).toEqual({ kind: "remove", noteId: "b" });
    expect(rollKeyAction(press("Backspace"), context())).toEqual({ kind: "remove", noteId: "b" });
  });
});

describe("read-only", () => {
  it.each(["ArrowLeft", "ArrowRight", "Enter", "Delete"])("refuses to %s", (key) => {
    expect(rollKeyAction(press(key), context({ readOnly: true }))).toBeNull();
  });

  it("refuses to transpose", () => {
    expect(rollKeyAction(press("ArrowUp", true), context({ readOnly: true }))).toBeNull();
  });
});

describe("unhandled keys", () => {
  it.each(["a", "Tab", "Escape", " ", "PageDown"])("leaves %s alone", (key) => {
    expect(rollKeyAction(press(key), context())).toBeNull();
  });
});

describe("describeNote", () => {
  it("says what the note is and where it is", () => {
    expect(describeNote(note("x", 0, 60, 4), TEMPO)).toBe("C-4, bar 1 beat 1, 1 beat");
  });

  it("counts bars and beats from one, matching the readout", () => {
    expect(describeNote(note("x", 20, 62, 8), TEMPO)).toBe("D-4, bar 2 beat 2, 2 beats");
  });

  it("falls back to rows for a note shorter than a beat", () => {
    expect(describeNote(note("x", 0, 60, 1), TEMPO)).toBe("C-4, bar 1 beat 1, 1 row");
  });

  it("says how hard a note is played, where that is not full", () => {
    expect(describeNote({ ...note("x", 0, 60, 4), velocity: 0.5 }, TEMPO)).toBe("C-4, bar 1 beat 1, 1 beat, velocity 50%");
  });

  it("says that a note slides into the next", () => {
    expect(describeNote({ ...note("x", 0, 60, 4), slideToNextSemitones: 7 }, TEMPO)).toBe("C-4, bar 1 beat 1, 1 beat, slides into the next note");
    expect(describeNote({ ...note("x", 0, 60, 4), velocity: 0.5, slideToNextSemitones: -2 }, TEMPO)).toBe(
      "C-4, bar 1 beat 1, 1 beat, velocity 50%, slides into the next note",
    );
  });

  it("does not read a whole number as a decimal", () => {
    expect(describeNote(note("x", 0, 60, 12), TEMPO)).toContain("3 beats");
  });
});

describe("describeAction", () => {
  it("reads the note out after moving to it", () => {
    expect(describeAction({ kind: "focus", noteId: "b" }, NOTES, TEMPO)).toBe("E-4, bar 1 beat 2, 1 beat");
  });

  it("names what was added", () => {
    expect(describeAction({ kind: "add", startRow: 16, pitch: 60, lengthRows: 4 }, NOTES, TEMPO)).toBe(
      "Added C-4 at bar 2",
    );
  });

  it("names what was removed, while it can still be looked up", () => {
    expect(describeAction({ kind: "remove", noteId: "a" }, NOTES, TEMPO)).toBe("Removed C-4");
  });

  it("stays quiet about a note that is already gone", () => {
    expect(describeAction({ kind: "focus", noteId: "gone" }, NOTES, TEMPO)).toBe("");
  });
});
