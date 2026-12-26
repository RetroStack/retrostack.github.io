import { barBeatOf, formatBarBeat, rowsPerBarOf, rowsToSeconds, rowToTick, secondsPerRow, tickToRow } from "../position";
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

/*
 * Swing is in every song's tempo, is validated and is kept by every file, and
 * the song played straight whatever it was set to. It delays every second row
 * by a share of half a row: the first row of each pair is that much longer
 * and the second that much shorter, and each pair is as long as it was.
 */
describe("rowToTick", () => {
  it("is the row's place in ticks, straight, where there is no swing", () => {
    expect([0, 1, 2, 3, 7.5].map((row) => rowToTick(row, 5, 0))).toEqual([0, 5, 10, 15, 37.5]);
  });

  it("delays every second row by the swing's share of half a row, and leaves the rows between where they were", () => {
    // Five ticks to a row. Half a row is 2.5 ticks; at 0.8 the delay is 2.
    expect([0, 1, 2, 3, 4, 5].map((row) => rowToTick(row, 5, 0.8))).toEqual([0, 7, 10, 17, 20, 27]);
    // All the way: the second row of each pair is half as long as it was.
    expect([0, 1, 2, 3].map((row) => rowToTick(row, 4, 1))).toEqual([0, 6, 8, 14]);
  });

  it("stretches the first row of a pair and shortens the second, between the rows", () => {
    // Row 0 lasts 7 ticks and row 1 lasts 3.
    expect(rowToTick(0.5, 5, 0.8)).toBeCloseTo(3.5, 10);
    expect(rowToTick(1.5, 5, 0.8)).toBeCloseTo(8.5, 10);
  });

  it("never runs backwards, whatever the swing", () => {
    for (const swing of [0, 0.25, 0.5, 1]) {
      const ticks = Array.from({ length: 65 }, (_, index) => rowToTick(index / 4, 6, swing));
      expect(ticks.every((tick, index) => index === 0 || tick > ticks[index - 1])).toBe(true);
    }
  });

  it("holds a swing to what a song may have", () => {
    expect(rowToTick(1, 4, 5)).toBe(rowToTick(1, 4, 1));
    expect(rowToTick(1, 4, -1)).toBe(rowToTick(1, 4, 0));
    expect(rowToTick(1, 4, Number.NaN)).toBe(4);
  });
});

describe("tickToRow", () => {
  it("is the row a tick falls in, the other way round", () => {
    for (const swing of [0, 0.3, 0.8, 1]) {
      for (const row of [0, 0.25, 1, 1.5, 2, 3.75, 16, 17.5]) {
        expect(tickToRow(rowToTick(row, 5, swing), 5, swing)).toBeCloseTo(row, 9);
      }
    }
  });

  it("reads a tick in the long first row of a pair as still in it", () => {
    // At 0.8, row 1 starts at tick 7: tick 6 is late in row 0.
    expect(Math.floor(tickToRow(6, 5, 0.8))).toBe(0);
    expect(Math.floor(tickToRow(7, 5, 0.8))).toBe(1);
  });

  it("is nothing where a row has no length", () => {
    expect(tickToRow(10, 0, 0.5)).toBe(0);
  });
});
