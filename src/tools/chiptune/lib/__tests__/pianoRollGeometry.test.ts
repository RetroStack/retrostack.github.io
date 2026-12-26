import {
  bottomPitch,
  clampNoteToPattern,
  isBlackKey,
  isOnResizeHandle,
  noteAt,
  noteRect,
  pitchToY,
  rollHeight,
  rollWidth,
  rowToX,
  rollScrollTop,
  velocityAlpha,
  xToRow,
  yToPitch,
  type PianoRollScale,
} from "../pianoRollGeometry";
import type { Note } from "@/tools/chiptune/lib/types";

const SCALE: PianoRollScale = { pixelsPerRow: 8, keyHeight: 10, topPitch: 72, visiblePitches: 24 };

function note(overrides: Partial<Note> = {}): Note {
  return {
    id: "n1",
    startRow: 0,
    lengthRows: 4,
    pitch: 60,
    instrumentId: "i1",
    velocity: 1,
    ...overrides,
  };
}

describe("black keys", () => {
  it("marks the five black keys of each octave", () => {
    // C4 is 60; C#, D#, F#, G#, A# are the black ones.
    expect([61, 63, 66, 68, 70].every(isBlackKey)).toBe(true);
    expect([60, 62, 64, 65, 67, 69, 71].some(isBlackKey)).toBe(false);
  });

  it("repeats the pattern in every octave", () => {
    expect(isBlackKey(61)).toBe(isBlackKey(61 + 12));
    expect(isBlackKey(60)).toBe(isBlackKey(60 - 12));
  });
});

describe("pitch and y", () => {
  it("puts higher pitches higher up", () => {
    expect(pitchToY(72, SCALE)).toBe(0);
    expect(pitchToY(60, SCALE)).toBe(120);
    expect(pitchToY(71, SCALE)).toBeLessThan(pitchToY(60, SCALE));
  });

  it("round-trips through a click anywhere inside a key", () => {
    expect(yToPitch(0, SCALE)).toBe(72);
    expect(yToPitch(9, SCALE)).toBe(72);
    expect(yToPitch(10, SCALE)).toBe(71);
  });

  it("clamps to the MIDI range rather than inventing pitches", () => {
    expect(yToPitch(-1000, SCALE)).toBe(127);
    expect(yToPitch(10_000, SCALE)).toBe(0);
  });

  it("returns the top pitch rather than dividing by a zero key height", () => {
    expect(yToPitch(50, { ...SCALE, keyHeight: 0 })).toBe(72);
  });
});

describe("row and x", () => {
  it("round-trips", () => {
    expect(rowToX(4, SCALE)).toBe(32);
    expect(xToRow(32, SCALE)).toBe(4);
  });

  it("returns zero rather than infinity at zero zoom", () => {
    expect(xToRow(50, { ...SCALE, pixelsPerRow: 0 })).toBe(0);
  });
});

describe("extents", () => {
  it("sizes the roll from the pattern and the visible range", () => {
    expect(rollWidth(16, SCALE)).toBe(128);
    expect(rollHeight(SCALE)).toBe(240);
    expect(bottomPitch(SCALE)).toBe(49);
  });
});

describe("noteRect", () => {
  it("places a note across its rows at its pitch", () => {
    expect(noteRect(note({ startRow: 2, lengthRows: 4, pitch: 60 }), SCALE)).toEqual({
      x: 16,
      y: 120,
      width: 32,
      height: 10,
    });
  });

  it("keeps a very short note visible", () => {
    expect(noteRect(note({ lengthRows: 1 }), { ...SCALE, pixelsPerRow: 1 }).width).toBe(3);
  });

  it("treats a zero length as one row rather than drawing nothing", () => {
    expect(noteRect(note({ lengthRows: 0 }), SCALE).width).toBe(8);
  });
});

describe("noteAt", () => {
  const notes = [
    note({ id: "a", startRow: 0, lengthRows: 4, pitch: 60 }),
    note({ id: "b", startRow: 8, lengthRows: 4, pitch: 60 }),
    note({ id: "c", startRow: 0, lengthRows: 4, pitch: 64 }),
  ];

  it("finds the note covering a row at that pitch", () => {
    expect(noteAt(notes, 2, 60)?.id).toBe("a");
    expect(noteAt(notes, 9, 60)?.id).toBe("b");
    expect(noteAt(notes, 2, 64)?.id).toBe("c");
  });

  it("excludes the row a note ends on, so adjacent notes do not overlap", () => {
    expect(noteAt(notes, 4, 60)).toBeNull();
  });

  it("finds nothing on an empty row or a different pitch", () => {
    expect(noteAt(notes, 6, 60)).toBeNull();
    expect(noteAt(notes, 2, 61)).toBeNull();
  });

  it("returns the note drawn on top when two overlap", () => {
    const stacked = [note({ id: "under", startRow: 0, lengthRows: 8 }), note({ id: "over", startRow: 0, lengthRows: 8 })];
    expect(noteAt(stacked, 2, 60)?.id).toBe("over");
  });
});

describe("isOnResizeHandle", () => {
  it("grabs the right edge of a note", () => {
    const subject = note({ startRow: 0, lengthRows: 8 });
    expect(isOnResizeHandle(subject, 7.9, SCALE)).toBe(true);
    expect(isOnResizeHandle(subject, 2, SCALE)).toBe(false);
  });

  it("stops at the note's end rather than reaching past it", () => {
    expect(isOnResizeHandle(note({ startRow: 0, lengthRows: 8 }), 8, SCALE)).toBe(false);
  });

  it("stays grabbable when zoomed far out", () => {
    // At 1 px/row a fixed 0.35-row handle would be a third of a pixel wide.
    const tiny = { ...SCALE, pixelsPerRow: 1 };
    expect(isOnResizeHandle(note({ startRow: 0, lengthRows: 8 }), 4, tiny)).toBe(true);
  });

  it("never swallows a whole one-row note", () => {
    const single = note({ startRow: 4, lengthRows: 1 });
    expect(isOnResizeHandle(single, 4, { ...SCALE, pixelsPerRow: 1 })).toBe(true);
    expect(isOnResizeHandle(single, 3.5, { ...SCALE, pixelsPerRow: 1 })).toBe(false);
  });
});

describe("clampNoteToPattern", () => {
  it("leaves a note that already fits alone", () => {
    expect(clampNoteToPattern(4, 4, 16)).toEqual({ startRow: 4, lengthRows: 4 });
  });

  it("shortens a note that would run past the loop point", () => {
    // Left alone it would be cut at the boundary and retrigger next pass.
    expect(clampNoteToPattern(12, 8, 16)).toEqual({ startRow: 12, lengthRows: 4 });
  });

  it("pulls a note back inside the pattern", () => {
    expect(clampNoteToPattern(20, 4, 16)).toEqual({ startRow: 15, lengthRows: 1 });
    expect(clampNoteToPattern(-4, 4, 16)).toEqual({ startRow: 0, lengthRows: 4 });
  });

  it("never produces a zero-length note", () => {
    expect(clampNoteToPattern(0, 0, 16).lengthRows).toBe(1);
    expect(clampNoteToPattern(15, 0, 16)).toEqual({ startRow: 15, lengthRows: 1 });
  });

  it("survives a pattern with no rows", () => {
    expect(clampNoteToPattern(4, 4, 0)).toEqual({ startRow: 0, lengthRows: 1 });
  });
});

/**
 * `SCALE` draws 24 keys at 10px, so the roll is 240px tall. A 100px viewport
 * therefore has 140px of travel, which is the same shape as the real thing: five
 * octaves rendered into a pane about half as tall.
 */
describe("rollScrollTop", () => {
  const VIEWPORT = 100;

  it("centres a pattern's notes in the viewport", () => {
    // Pitch 60 spans y 120-130, so its middle is 125 and the view starts at 75.
    expect(rollScrollTop([60], SCALE, VIEWPORT)).toBe(75);
  });

  it("centres the span when the notes are spread out", () => {
    // 66 tops at y 60, 54 bottoms at y 190: middle 125, same answer.
    expect(rollScrollTop([66, 60, 54], SCALE, VIEWPORT)).toBe(75);
    expect(rollScrollTop([54, 66], SCALE, VIEWPORT)).toBe(75);
  });

  it("does not scroll past the top of the keyboard", () => {
    expect(rollScrollTop([72], SCALE, VIEWPORT)).toBe(0);
  });

  it("does not scroll past the bottom", () => {
    expect(rollScrollTop([49], SCALE, VIEWPORT)).toBe(240 - VIEWPORT);
  });

  it("leaves the scroll alone when there is nothing to aim at", () => {
    expect(rollScrollTop([], SCALE, VIEWPORT)).toBeNull();
  });

  it("leaves the scroll alone before the pane has been measured", () => {
    // A ref read on the first paint can legitimately be zero-height.
    expect(rollScrollTop([60], SCALE, 0)).toBeNull();
  });

  it("never returns a position the container could not scroll to", () => {
    for (const pitch of [0, 30, 49, 60, 72, 100, 127]) {
      const top = rollScrollTop([pitch], SCALE, VIEWPORT);
      if (top === null) continue;
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThanOrEqual(240 - VIEWPORT);
    }
  });
});

// Every note was drawn alike, so a quiet note and a loud one could not be told apart.
describe("velocityAlpha", () => {
  it("leaves a note at full velocity as solid as every note was", () => {
    expect(velocityAlpha(1)).toBe("cc");
  });

  it("draws a softer note fainter, and none so faint that it is not seen", () => {
    expect(velocityAlpha(0.5)).toBe("8d");
    expect(velocityAlpha(0)).toBe("4d");
  });

  it("holds a velocity outside nothing and full to them", () => {
    expect(velocityAlpha(-3)).toBe("4d");
    expect(velocityAlpha(9)).toBe("cc");
  });
});
