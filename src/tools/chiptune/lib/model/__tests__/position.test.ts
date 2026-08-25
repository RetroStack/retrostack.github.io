import { barBeatOf, formatBarBeat, rowOfBar, rowsPerBarOf, rowsToSeconds, secondsPerRow } from "../position";
import type { SongTempo } from "@/tools/chiptune/lib/types";

/** Four-four at sixteenth notes: 16 rows to the bar. */
const FOUR_FOUR: SongTempo = { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 };
/** Three-four, to prove nothing assumes four beats. */
const WALTZ: SongTempo = { bpm: 90, rowsPerBeat: 4, beatsPerBar: 3, swing: 0 };

describe("barBeatOf", () => {
  it("counts bars and beats from one, the way music tools do", () => {
    expect(barBeatOf(0, FOUR_FOUR)).toEqual({ bar: 1, beat: 1, row: 0 });
    expect(barBeatOf(4, FOUR_FOUR)).toEqual({ bar: 1, beat: 2, row: 0 });
    expect(barBeatOf(16, FOUR_FOUR)).toEqual({ bar: 2, beat: 1, row: 0 });
  });

  it("counts the row within the beat from zero, since it is a subdivision", () => {
    expect(barBeatOf(5, FOUR_FOUR)).toEqual({ bar: 1, beat: 2, row: 1 });
    expect(barBeatOf(15, FOUR_FOUR)).toEqual({ bar: 1, beat: 4, row: 3 });
  });

  it("follows the time signature rather than assuming four beats", () => {
    expect(rowsPerBarOf(WALTZ)).toBe(12);
    expect(barBeatOf(12, WALTZ)).toEqual({ bar: 2, beat: 1, row: 0 });
  });

  it("floors a fractional row, so a playhead between rows still reads cleanly", () => {
    expect(barBeatOf(4.9, FOUR_FOUR)).toEqual({ bar: 1, beat: 2, row: 0 });
  });

  it("treats a negative position as the start", () => {
    expect(barBeatOf(-8, FOUR_FOUR)).toEqual({ bar: 1, beat: 1, row: 0 });
  });
});

describe("formatBarBeat", () => {
  it("pads so the readout does not jitter as it counts", () => {
    expect(formatBarBeat(0, FOUR_FOUR)).toBe("001:1:00");
    expect(formatBarBeat(16 * 9 + 5, FOUR_FOUR)).toBe("010:2:01");
  });
});

describe("rowOfBar", () => {
  it("is the inverse of the bar the readout shows", () => {
    expect(rowOfBar(1, FOUR_FOUR)).toBe(0);
    expect(rowOfBar(3, FOUR_FOUR)).toBe(32);
    expect(barBeatOf(rowOfBar(7, WALTZ), WALTZ).bar).toBe(7);
  });

  it("clamps a bar below the first", () => {
    expect(rowOfBar(0, FOUR_FOUR)).toBe(0);
  });
});

describe("durations", () => {
  it("derives row length from tempo", () => {
    // 120 BPM is half a second a beat; four rows a beat is 0.125 s a row.
    expect(secondsPerRow(FOUR_FOUR)).toBeCloseTo(0.125, 9);
    expect(rowsToSeconds(16, FOUR_FOUR)).toBeCloseTo(2, 9);
  });

  it("never reports a negative duration", () => {
    expect(rowsToSeconds(-4, FOUR_FOUR)).toBe(0);
  });

  it("guards a nonsense tempo instead of dividing by zero", () => {
    expect(Number.isFinite(secondsPerRow({ ...FOUR_FOUR, bpm: 0 }))).toBe(true);
    expect(rowsPerBarOf({ ...FOUR_FOUR, rowsPerBeat: 0, beatsPerBar: 0 })).toBe(1);
  });
});
