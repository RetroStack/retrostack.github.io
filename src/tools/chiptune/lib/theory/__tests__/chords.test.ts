import type { ChordQuality, SongKey } from "@/tools/chiptune/lib/types";
import { nameToMidi, pitchClass } from "../pitch";
import {
  CHORD_INTERVALS,
  CHORD_ORDER,
  CHORD_SUFFIXES,
  chordLabel,
  chordPitches,
  commonChords,
  diatonicChords,
  isChordTone,
  snapToChord,
} from "../chords";

const C_MAJOR: SongKey = { root: 0, scale: "major" };
const A_MINOR: SongKey = { root: 9, scale: "naturalMinor" };
const ALL_QUALITIES = Object.keys(CHORD_INTERVALS) as ChordQuality[];

describe("CHORD_INTERVALS", () => {
  it.each(ALL_QUALITIES)("[%s] starts on the root and ascends", (quality) => {
    const intervals = CHORD_INTERVALS[quality];

    expect(intervals[0]).toBe(0);
    for (let i = 1; i < intervals.length; i++) {
      expect(intervals[i]).toBeGreaterThan(intervals[i - 1]);
    }
  });

  it("spells the basic triads correctly", () => {
    expect(CHORD_INTERVALS.major).toEqual([0, 4, 7]);
    expect(CHORD_INTERVALS.minor).toEqual([0, 3, 7]);
    expect(CHORD_INTERVALS.diminished).toEqual([0, 3, 6]);
    expect(CHORD_INTERVALS.augmented).toEqual([0, 4, 8]);
  });

  it("has a suffix and an ordering entry for every quality", () => {
    for (const quality of ALL_QUALITIES) {
      expect(CHORD_SUFFIXES[quality]).toBeDefined();
      expect(CHORD_ORDER).toContain(quality);
    }
    expect(CHORD_ORDER).toHaveLength(ALL_QUALITIES.length);
  });
});

describe("chordLabel", () => {
  it("writes a bare letter for major and a suffix otherwise", () => {
    expect(chordLabel(0, "major")).toBe("C");
    expect(chordLabel(9, "minor")).toBe("Am");
    expect(chordLabel(7, "dominant7")).toBe("G7");
    expect(chordLabel(2, "minor7")).toBe("Dm7");
  });

  it("wraps roots beyond an octave", () => {
    expect(chordLabel(12, "major")).toBe("C");
  });
});

describe("chordPitches", () => {
  it("voices a triad upward from the root", () => {
    expect(chordPitches(nameToMidi("C4")!, "major")).toEqual([60, 64, 67]);
    expect(chordPitches(nameToMidi("A3")!, "minor")).toEqual([57, 60, 64]);
  });

  it("caps at the chip's voice count, dropping from the top", () => {
    // A seventh chord on three voices keeps root, third and fifth.
    expect(chordPitches(60, "dominant7", 3)).toEqual([60, 64, 67]);
    expect(chordPitches(60, "dominant7", 4)).toEqual([60, 64, 67, 70]);
  });

  it("always returns at least the root", () => {
    expect(chordPitches(60, "major", 0)).toEqual([60]);
    expect(chordPitches(60, "major", -5)).toEqual([60]);
  });

  it("produces at most three notes by default, matching both chips", () => {
    for (const quality of ALL_QUALITIES) {
      expect(chordPitches(60, quality).length).toBeLessThanOrEqual(3);
    }
  });
});

describe("diatonicChords", () => {
  it("builds the textbook set for C major", () => {
    expect(diatonicChords(C_MAJOR).map((chord) => chord.label)).toEqual([
      "C",
      "Dm",
      "Em",
      "F",
      "G",
      "Am",
      "Bdim",
    ]);
  });

  it("builds the textbook set for A minor", () => {
    expect(diatonicChords(A_MINOR).map((chord) => chord.label)).toEqual([
      "Am",
      "Bdim",
      "C",
      "Dm",
      "Em",
      "F",
      "G",
    ]);
  });

  it("labels degrees with roman numerals cased by quality", () => {
    const chords = diatonicChords(C_MAJOR);

    expect(chords[0].numeral).toBe("I");
    expect(chords[1].numeral).toBe("ii");
    expect(chords[6].numeral).toBe("vii°");
  });

  it("falls back to a parent scale for keys without seven degrees", () => {
    const pentatonic = diatonicChords({ root: 0, scale: "pentatonicMajor" });
    const blues = diatonicChords({ root: 0, scale: "blues" });

    expect(pentatonic).toHaveLength(7);
    expect(pentatonic[0].label).toBe("C");
    expect(blues).toHaveLength(7);
  });

  it("uses the minor parent for minor-flavoured pentatonic keys", () => {
    expect(diatonicChords({ root: 9, scale: "pentatonicMinor" })[0].label).toBe("Am");
  });

  it("roots every chord on a pitch class", () => {
    for (const chord of diatonicChords({ root: 11, scale: "major" })) {
      expect(chord.root).toBeGreaterThanOrEqual(0);
      expect(chord.root).toBeLessThan(12);
    }
  });
});

describe("commonChords", () => {
  it("returns I, IV, V and vi for a major key", () => {
    expect(commonChords(C_MAJOR).map((chord) => chord.label)).toEqual(["C", "F", "G", "Am"]);
  });

  it("returns the minor equivalents for a minor key", () => {
    expect(commonChords(A_MINOR).map((chord) => chord.label)).toEqual(["Am", "Dm", "Em", "F"]);
  });
});

describe("isChordTone and snapToChord", () => {
  it("recognises chord tones in any octave", () => {
    expect(isChordTone(nameToMidi("E5")!, 0, "major")).toBe(true);
    expect(isChordTone(nameToMidi("G2")!, 0, "major")).toBe(true);
    expect(isChordTone(nameToMidi("D4")!, 0, "major")).toBe(false);
  });

  it("leaves chord tones untouched", () => {
    const e4 = nameToMidi("E4")!;
    expect(snapToChord(e4, 0, "major")).toBe(e4);
  });

  it("resolves ties upward", () => {
    // D sits between C and E in a C major triad.
    expect(snapToChord(nameToMidi("D4")!, 0, "major")).toBe(nameToMidi("E4"));
  });

  it("always lands on a chord tone", () => {
    for (const quality of ALL_QUALITIES) {
      for (let midi = 48; midi < 84; midi++) {
        expect(isChordTone(snapToChord(midi, 5, quality), 5, quality)).toBe(true);
      }
    }
  });

  it("snaps harder than scale lock, moving up to two semitones", () => {
    let maxMove = 0;
    for (let midi = 48; midi < 84; midi++) {
      maxMove = Math.max(maxMove, Math.abs(snapToChord(midi, 0, "major") - midi));
    }

    expect(maxMove).toBeGreaterThan(1);
    expect(maxMove).toBeLessThanOrEqual(2);
  });

  it("keeps the snapped note's pitch class inside the chord", () => {
    const snapped = snapToChord(nameToMidi("F#4")!, 0, "major");
    expect([0, 4, 7]).toContain(pitchClass(snapped));
  });
});
