import type { ScaleId, SongKey } from "@/tools/chiptune/lib/types";
import { nameToMidi } from "../pitch";
import { isInScale, SCALE_INTERVALS, SCALE_LABELS, SCALE_ORDER, scaleDegree, scalePitchClasses, snapToScale } from "../scales";

const C_MAJOR: SongKey = { root: 0, scale: "major" };
const A_MINOR: SongKey = { root: 9, scale: "naturalMinor" };
const ALL_SCALES = Object.keys(SCALE_INTERVALS) as ScaleId[];

describe("SCALE_INTERVALS", () => {
  it.each(ALL_SCALES)("[%s] starts on the root and stays within an octave", (scale) => {
    const intervals = SCALE_INTERVALS[scale];

    expect(intervals[0]).toBe(0);
    expect(Math.max(...intervals)).toBeLessThan(12);
    expect(Math.min(...intervals)).toBe(0);
  });

  it.each(ALL_SCALES)("[%s] is strictly ascending with no duplicates", (scale) => {
    const intervals = SCALE_INTERVALS[scale];

    for (let i = 1; i < intervals.length; i++) {
      expect(intervals[i]).toBeGreaterThan(intervals[i - 1]);
    }
  });

  it("has a label and an ordering entry for every scale", () => {
    for (const scale of ALL_SCALES) {
      expect(SCALE_LABELS[scale]).toBeTruthy();
      expect(SCALE_ORDER).toContain(scale);
    }
    expect(SCALE_ORDER).toHaveLength(ALL_SCALES.length);
  });

  it("spells the familiar scales correctly", () => {
    expect(SCALE_INTERVALS.major).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(SCALE_INTERVALS.naturalMinor).toEqual([0, 2, 3, 5, 7, 8, 10]);
    expect(SCALE_INTERVALS.chromatic).toHaveLength(12);
  });
});

describe("scalePitchClasses", () => {
  it("gives C major the white keys", () => {
    expect([...scalePitchClasses(C_MAJOR)].sort((a, b) => a - b)).toEqual([0, 2, 4, 5, 7, 9, 11]);
  });

  it("gives A minor the same notes as C major, rooted differently", () => {
    const major = [...scalePitchClasses(C_MAJOR)].sort((a, b) => a - b);
    const minor = [...scalePitchClasses(A_MINOR)].sort((a, b) => a - b);

    expect(minor).toEqual(major);
  });

  it("wraps pitch classes for a high root", () => {
    expect(scalePitchClasses({ root: 11, scale: "major" }).has(1)).toBe(true); // C# from B major
  });
});

describe("isInScale", () => {
  it("accepts the white keys and rejects the black ones in C major", () => {
    for (const name of ["C4", "D4", "E4", "F4", "G4", "A4", "B4"]) {
      expect(isInScale(nameToMidi(name)!, C_MAJOR)).toBe(true);
    }
    for (const name of ["C#4", "D#4", "F#4", "G#4", "A#4"]) {
      expect(isInScale(nameToMidi(name)!, C_MAJOR)).toBe(false);
    }
  });

  it("ignores octave", () => {
    expect(isInScale(nameToMidi("E1")!, C_MAJOR)).toBe(true);
    expect(isInScale(nameToMidi("E7")!, C_MAJOR)).toBe(true);
  });

  it("accepts everything in a chromatic key", () => {
    for (let midi = 60; midi < 72; midi++) {
      expect(isInScale(midi, { root: 0, scale: "chromatic" })).toBe(true);
    }
  });
});

describe("snapToScale", () => {
  it("leaves in-scale notes untouched", () => {
    for (const name of ["C4", "E4", "G4", "B4"]) {
      const midi = nameToMidi(name)!;
      expect(snapToScale(midi, C_MAJOR)).toBe(midi);
    }
  });

  it("resolves ties upward, so drawn melodies do not sag", () => {
    // C# sits one semitone from both C and D; the upward choice wins.
    expect(snapToScale(nameToMidi("C#4")!, C_MAJOR)).toBe(nameToMidi("D4"));
    expect(snapToScale(nameToMidi("F#4")!, C_MAJOR)).toBe(nameToMidi("G4"));
  });

  it("always returns a note that is in the scale", () => {
    for (const scale of ALL_SCALES) {
      const key: SongKey = { root: 3, scale };
      for (let midi = 48; midi < 84; midi++) {
        expect(isInScale(snapToScale(midi, key), key)).toBe(true);
      }
    }
  });

  it("never moves a note more than a semitone in a seven-note scale", () => {
    for (let midi = 48; midi < 84; midi++) {
      expect(Math.abs(snapToScale(midi, C_MAJOR) - midi)).toBeLessThanOrEqual(1);
    }
  });

  it("is a no-op for a chromatic key", () => {
    const chromatic: SongKey = { root: 0, scale: "chromatic" };
    for (let midi = 48; midi < 72; midi++) {
      expect(snapToScale(midi, chromatic)).toBe(midi);
    }
  });
});

describe("scaleDegree", () => {
  it("numbers the degrees of C major from one", () => {
    expect(scaleDegree(nameToMidi("C4")!, C_MAJOR)).toBe(1);
    expect(scaleDegree(nameToMidi("G4")!, C_MAJOR)).toBe(5);
    expect(scaleDegree(nameToMidi("B4")!, C_MAJOR)).toBe(7);
  });

  it("returns null for notes outside the key", () => {
    expect(scaleDegree(nameToMidi("C#4")!, C_MAJOR)).toBeNull();
  });

  it("is octave-independent", () => {
    expect(scaleDegree(nameToMidi("G2")!, C_MAJOR)).toBe(5);
    expect(scaleDegree(nameToMidi("G6")!, C_MAJOR)).toBe(5);
  });
});
