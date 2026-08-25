import {
  allowedPitchClasses,
  chordAt,
  chordOverlaps,
  fitsHarmony,
  harmonySource,
  harmonySpans,
  labelOf,
  nextChordSlot,
  snapToHarmony,
  sortedChords,
  stampPitches,
} from "../chordTrack";
import { addChord, clearChords, removeChord, setKey, updateChord } from "../reducers";
import { createSong } from "../defaults";
import type { ChordEvent, Song } from "@/tools/chiptune/lib/types";

const chord = (startRow: number, root: number, quality: ChordEvent["quality"], lengthRows = 16): ChordEvent => ({
  id: `c${startRow}`,
  startRow,
  lengthRows,
  root,
  quality,
});

/** C major → F major → G major → C major, one bar each. The first progression. */
function progression(): Song {
  return {
    ...createSong("Chords"),
    chords: [chord(0, 0, "major"), chord(16, 5, "major"), chord(32, 7, "major"), chord(48, 0, "major")],
  };
}

describe("chordAt", () => {
  it("finds the chord covering a row", () => {
    const song = progression();

    expect(labelOf(chordAt(song, 0)!)).toBe("C");
    expect(labelOf(chordAt(song, 20)!)).toBe("F");
    expect(labelOf(chordAt(song, 40)!)).toBe("G");
  });

  it("takes the chord that starts exactly on the row", () => {
    expect(labelOf(chordAt(progression(), 16)!)).toBe("F");
  });

  it("ends a chord at its own length, rather than running it on", () => {
    // A gap is a real state — the part of the song with no harmony decided —
    // and pretending the last chord continues would put scale lock in charge of
    // bars nobody has written yet.
    const song = { ...createSong("Gap"), chords: [chord(0, 0, "major", 8)] };

    expect(chordAt(song, 7)).not.toBeNull();
    expect(chordAt(song, 8)).toBeNull();
  });

  it("finds nothing before the first chord or after the last", () => {
    const song = { ...createSong("Late"), chords: [chord(16, 0, "major")] };

    expect(chordAt(song, 0)).toBeNull();
    expect(chordAt(song, 999)).toBeNull();
  });

  it("does not depend on the stored order", () => {
    const forwards = progression();
    const backwards = { ...forwards, chords: [...forwards.chords].reverse() };

    expect(labelOf(chordAt(backwards, 20)!)).toBe("F");
    expect(sortedChords(backwards).map((entry) => entry.startRow)).toEqual([0, 16, 32, 48]);
  });
});

describe("harmony", () => {
  const song = progression();

  it("accepts a chord tone and rejects a neighbouring one", () => {
    // Over F major, an E is in the key of C and still wrong — the case a global
    // scale lock cannot catch and the whole reason the chord track exists.
    expect(fitsHarmony(song, 20, 65)).toBe(true); // F
    expect(fitsHarmony(song, 20, 64)).toBe(false); // E
  });

  it("changes its answer as the progression moves", () => {
    expect(fitsHarmony(song, 0, 64)).toBe(true); // E over C major
    expect(fitsHarmony(song, 20, 64)).toBe(false); // E over F major
  });

  it("falls back to the key where no chord is written", () => {
    const keyed = setKey({ ...createSong("Keyed"), chords: [] }, { root: 0, scale: "major" }).song;

    expect(fitsHarmony(keyed, 0, 64)).toBe(true); // E is in C major
    expect(fitsHarmony(keyed, 0, 61)).toBe(false); // C sharp is not
  });

  it("allows anything when neither a chord nor a key is set", () => {
    // A new song comes with C major already set, so turning scale lock off is
    // what "no key" actually means here.
    const blank = setKey(createSong("Blank"), null).song;

    expect(fitsHarmony(blank, 0, 61)).toBe(true);
    expect(allowedPitchClasses(blank, 0)).toBeNull();
    expect(harmonySource(blank, 0)).toBe("none");
  });

  it("says where its answer came from", () => {
    expect(harmonySource(song, 0)).toBe("chord");
    expect(harmonySource(setKey({ ...createSong("K"), chords: [] }, { root: 0, scale: "major" }).song, 0)).toBe("key");
  });

  it("offers the chord's own pitch classes", () => {
    expect(allowedPitchClasses(song, 0)).toEqual(new Set([0, 4, 7]));
    expect(allowedPitchClasses(song, 20)).toEqual(new Set([5, 9, 0]));
  });
});

describe("snapToHarmony", () => {
  const song = progression();

  it("rounds to the nearest chord tone", () => {
    expect(snapToHarmony(song, 20, 64)).toBe(65); // E → F over F major
  });

  it("leaves a pitch that already fits", () => {
    expect(snapToHarmony(song, 20, 65)).toBe(65);
  });

  it("gives a different answer at a different point in the progression", () => {
    // The single thing a global scale cannot do: over a progression, the right
    // answer for the same pitch moves.
    expect(snapToHarmony(song, 0, 64)).toBe(64); // E fits C major
    expect(snapToHarmony(song, 20, 64)).not.toBe(64); // and does not fit F major
  });

  it("falls back to the scale, then to the pitch unchanged", () => {
    const keyed = setKey({ ...createSong("K"), chords: [] }, { root: 0, scale: "major" }).song;

    // C sharp sits exactly between C and D; `snapToScale` breaks the tie
    // upwards, which matters only in that it has to be consistent.
    expect(snapToHarmony(keyed, 0, 61)).toBe(62);
    expect(snapToHarmony(setKey(createSong("Blank"), null).song, 0, 61)).toBe(61);
  });
});

describe("harmonySpans", () => {
  const song = progression();

  it("splits a pattern wherever the chord changes", () => {
    const spans = harmonySpans(song, 0, 64);

    expect(spans.map((span) => [span.startRow, span.endRow])).toEqual([
      [0, 16],
      [16, 32],
      [32, 48],
      [48, 64],
    ]);
    expect(spans.map((span) => span.label)).toEqual(["C", "F", "G", "C"]);
  });

  it("returns one span when a pattern sits entirely under one chord", () => {
    expect(harmonySpans(song, 0, 16)).toHaveLength(1);
  });

  it("reads the harmony at the clip's position, not the pattern's", () => {
    // The same pattern placed at bar 2 is over F, not C. This is what makes the
    // roll's dimming follow the arrangement rather than the pattern.
    expect(harmonySpans(song, 16, 16)[0].label).toBe("F");
  });

  it("merges adjacent chords that ask for the same notes", () => {
    // Two spellings of one harmony should not split the drawing into two fills.
    const doubled = { ...createSong("Doubled"), chords: [chord(0, 0, "major", 8), chord(8, 0, "major", 8)] };
    expect(harmonySpans(doubled, 0, 16)).toHaveLength(1);
  });

  it("marks a gap between chords as its own span", () => {
    const gapped = { ...createSong("Gapped"), chords: [chord(0, 0, "major", 8)] };
    const spans = harmonySpans(gapped, 0, 16);

    expect(spans).toHaveLength(2);
    expect(spans[0].label).toBe("C");
    expect(spans[1].label).toBeNull();
    // The gap falls back to the song's own key rather than to nothing.
    expect(spans[1].classes).not.toBeNull();
  });

  it("covers the whole pattern with no gaps or overlaps", () => {
    const spans = harmonySpans(song, 5, 40);

    expect(spans[0].startRow).toBe(0);
    expect(spans[spans.length - 1].endRow).toBe(40);
    for (let index = 1; index < spans.length; index += 1) {
      expect(spans[index].startRow).toBe(spans[index - 1].endRow);
    }
  });

  it("returns nothing for a zero-length pattern", () => {
    expect(harmonySpans(song, 0, 0)).toEqual([]);
  });
});

describe("stampPitches", () => {
  it("lays down exactly three notes, which is what one chip holds", () => {
    // A four-note voicing would have its fourth note dropped by the voice
    // allocator and reported as an issue — a strange thing for the tool's own
    // button to produce.
    expect(stampPitches(chord(0, 0, "major"), 4)).toHaveLength(3);
    expect(stampPitches(chord(0, 0, "dominant7"), 4)).toHaveLength(3);
  });

  it("builds the chord on the octave asked for", () => {
    expect(stampPitches(chord(0, 0, "major"), 4)[0]).toBe(48);
    expect(stampPitches(chord(0, 0, "major"), 5)[0]).toBe(60);
  });

  it("spells a minor chord differently from a major one", () => {
    const major = stampPitches(chord(0, 0, "major"), 4);
    const minor = stampPitches(chord(0, 0, "minor"), 4);

    expect(minor[1]).toBe(major[1] - 1);
  });
});

describe("nextChordSlot", () => {
  it("starts at the beginning of an empty track", () => {
    expect(nextChordSlot(createSong("Empty"), 16)).toEqual({ startRow: 0, lengthRows: 16 });
  });

  it("continues from the end of the last chord", () => {
    expect(nextChordSlot(progression(), 16)).toEqual({ startRow: 64, lengthRows: 16 });
  });
});

describe("chordOverlaps", () => {
  const song = progression();

  it("sees a collision", () => {
    expect(chordOverlaps(song, 8, 16)).toBe(true);
  });

  it("allows an exact gap", () => {
    expect(chordOverlaps(song, 64, 16)).toBe(false);
  });

  it("ignores the chord being moved", () => {
    expect(chordOverlaps(song, 0, 16, "c0")).toBe(false);
  });
});

describe("chord reducers", () => {
  it("adds a chord and returns its id", () => {
    const result = addChord(createSong("New"), { startRow: 0, lengthRows: 16, root: 2, quality: "minor" });

    expect(result.song.chords).toHaveLength(1);
    expect(result.song.chords[0].id).toBe(result.chordId);
    expect(result.label).toContain("Dm");
  });

  it("replaces what it lands on, rather than refusing to be placed", () => {
    // Overlapping chords have no meaning — a row has one harmony — and refusing
    // would mean clearing a bar before you could change your mind about it.
    const replaced = addChord(progression(), { startRow: 16, lengthRows: 16, root: 2, quality: "minor" }).song;

    expect(replaced.chords).toHaveLength(4);
    expect(labelOf(chordAt(replaced, 20)!)).toBe("Dm");
  });

  it("keeps the track sorted after an add", () => {
    const song = addChord(progression(), { startRow: 64, lengthRows: 16, root: 9, quality: "minor" }).song;
    expect(song.chords.map((entry) => entry.startRow)).toEqual([0, 16, 32, 48, 64]);
  });

  it("changes a chord in place", () => {
    const song = updateChord(progression(), "c16", { quality: "minor" }).song;
    expect(labelOf(chordAt(song, 20)!)).toBe("Fm");
  });

  it("removes one, naming it in the label", () => {
    const result = removeChord(progression(), "c16");

    expect(result.song.chords).toHaveLength(3);
    expect(result.label).toContain("F");
    expect(chordAt(result.song, 20)).toBeNull();
  });

  it("clears the whole track", () => {
    expect(clearChords(progression()).song.chords).toEqual([]);
  });

  it("leaves the song alone when the id is unknown", () => {
    const song = progression();
    expect(removeChord(song, "nope").song.chords).toHaveLength(4);
    expect(updateChord(song, "nope", { root: 3 }).song.chords).toEqual(song.chords);
  });
});
