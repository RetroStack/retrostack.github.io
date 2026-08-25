import {
  cellKey,
  DRUM_LANES,
  DRUM_NOTE_ROWS,
  drumGridCells,
  isBarStep,
  isBeatStep,
  laneById,
  laneOfPitch,
  notesOutsideGrid,
  rowToStep,
  stepCount,
  stepRows,
  stepToRow,
} from "../drumGrid";
import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import { createNote, createPattern } from "@/tools/chiptune/lib/model/defaults";
import type { Note, Pattern } from "@/tools/chiptune/lib/types";

const hit = (startRow: number, pitch: number): Note =>
  createNote({ startRow, pitch, lengthRows: DRUM_NOTE_ROWS, instrumentId: "test" });

function pattern(notes: Note[], lengthRows = 16): Pattern {
  return { ...createPattern(), lengthRows, editorMode: "drums", notes };
}

describe("drum lanes", () => {
  it("names a preset that exists, for both chips", () => {
    // A lane pointing at a preset id that was renamed would silently fall back
    // to the chip's default instrument, and a kick would play as a lead.
    for (const lane of DRUM_LANES) {
      expect(findPreset(lane.presets.ay)?.chip).toBe("ay");
      expect(findPreset(lane.presets.sid)?.chip).toBe("sid");
    }
  });

  it("uses a drum preset for every lane", () => {
    for (const lane of DRUM_LANES) {
      expect(findPreset(lane.presets.ay)?.category).toBe("drum");
      expect(findPreset(lane.presets.sid)?.category).toBe("drum");
    }
  });

  it("gives each lane its own pitch, so two lanes cannot collide", () => {
    const pitches = DRUM_LANES.map((lane) => lane.pitch);
    expect(new Set(pitches).size).toBe(DRUM_LANES.length);
  });

  it("sits on General MIDI percussion notes, so a MIDI export lands right", () => {
    expect(DRUM_LANES.map((lane) => lane.pitch).sort((a, b) => a - b)).toEqual([36, 38, 42, 46]);
  });

  it("finds a lane by pitch and by id", () => {
    expect(laneOfPitch(36)?.id).toBe("kick");
    expect(laneById("snare")?.pitch).toBe(38);
  });

  it("returns null rather than a wrong lane for anything else", () => {
    expect(laneOfPitch(60)).toBeNull();
    expect(laneById("cowbell")).toBeNull();
  });

  it("holds no more lanes than a chip could sound at once, plus one", () => {
    // Both chips have three voices; a fifth simultaneous drum could not play.
    expect(DRUM_LANES.length).toBeLessThanOrEqual(4);
  });
});

describe("step geometry", () => {
  it("makes one step a sixteenth note at the usual resolution", () => {
    expect(stepRows(4)).toBe(1);
  });

  it("spans more rows per step when the pattern is finer", () => {
    expect(stepRows(8)).toBe(2);
    expect(stepRows(16)).toBe(4);
  });

  it("never collapses a step to zero rows", () => {
    expect(stepRows(1)).toBe(1);
    expect(stepRows(0)).toBe(1);
  });

  it("round-trips a step through its row", () => {
    for (const rowsPerBeat of [4, 8, 16]) {
      for (const step of [0, 1, 7, 15]) {
        expect(rowToStep(stepToRow(step, rowsPerBeat), rowsPerBeat)).toBe(step);
      }
    }
  });

  it("counts a bar of sixteenths in a sixteen-row pattern", () => {
    expect(stepCount(pattern([], 16), 4)).toBe(16);
  });

  it("counts the same steps when the pattern is written twice as fine", () => {
    expect(stepCount(pattern([], 32), 8)).toBe(16);
  });

  it("shows at least one step, even for a degenerate pattern", () => {
    expect(stepCount(pattern([], 0), 4)).toBe(1);
  });

  it("accents beats and bars where a drum machine does", () => {
    expect([0, 4, 8, 12].every(isBeatStep)).toBe(true);
    expect([1, 2, 3, 5].some(isBeatStep)).toBe(false);
    expect(isBarStep(0, 4)).toBe(true);
    expect(isBarStep(16, 4)).toBe(true);
    expect(isBarStep(8, 4)).toBe(false);
  });
});

describe("drumGridCells", () => {
  it("fills the cell a hit belongs to", () => {
    const cells = drumGridCells(pattern([hit(0, 36), hit(4, 38)]), 4);

    expect(cells.get(cellKey("kick", 0))).toBeDefined();
    expect(cells.get(cellKey("snare", 4))).toBeDefined();
  });

  it("leaves every other cell empty", () => {
    const cells = drumGridCells(pattern([hit(0, 36)]), 4);

    expect(cells.size).toBe(1);
    expect(cells.get(cellKey("kick", 1))).toBeUndefined();
    expect(cells.get(cellKey("snare", 0))).toBeUndefined();
  });

  it("puts a hit in the right step when the pattern is finer than sixteenths", () => {
    // Row 8 at eight rows per beat is step 4 — the second beat.
    const cells = drumGridCells(pattern([hit(8, 36)], 32), 8);
    expect(cells.get(cellKey("kick", 4))).toBeDefined();
  });

  it("ignores a note that is not on a drum pitch", () => {
    const cells = drumGridCells(pattern([hit(0, 60)]), 4);
    expect(cells.size).toBe(0);
  });

  it("reports notes the grid cannot show, rather than appearing empty", () => {
    // Opening a melodic pattern in drums mode has to say so; showing nothing
    // reads as "my notes are gone".
    const melodic = pattern([hit(0, 60), hit(4, 64), hit(0, 36)]);
    expect(notesOutsideGrid(melodic).map((note) => note.pitch)).toEqual([60, 64]);
  });

  it("finds nothing outside the grid in a pattern made of drums", () => {
    expect(notesOutsideGrid(pattern([hit(0, 36), hit(4, 38)]))).toEqual([]);
  });
});
