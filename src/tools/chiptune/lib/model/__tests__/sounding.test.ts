/**
 * What is sounding at a row of the song.
 *
 * The track rail has a voices meter and the piano roll's keys can light, and
 * neither was ever told anything: every track read "0 of 3 voices in use"
 * through a whole song.
 */
import { resolveSongTimeline } from "../arrangement";
import { pitchesSoundingAt, voicesInUseAt } from "../sounding";
import { makeClip, makeNote, makePattern, makeSong, makeTrack } from "./fixtures";

/** A chord held for four rows and then a single note, on one track; a second track that starts later. */
function song() {
  const chords = makePattern({
    id: "chords",
    lengthRows: 8,
    notes: [
      makeNote({ id: "a", startRow: 0, lengthRows: 4, pitch: 60 }),
      makeNote({ id: "b", startRow: 0, lengthRows: 4, pitch: 64 }),
      makeNote({ id: "c", startRow: 4, lengthRows: 2, pitch: 67 }),
    ],
  });
  const crowd = makePattern({
    id: "crowd",
    lengthRows: 4,
    notes: [60, 62, 64, 65, 67].map((pitch, index) => makeNote({ id: `x${index}`, startRow: 0, lengthRows: 4, pitch })),
  });
  return makeSong({
    tracks: [
      makeTrack({ id: "lead", clips: [makeClip("chords", { id: "c1", startRow: 0, loopMode: "untilNext" }), makeClip("chords", { id: "c2", startRow: 16, transposeSemitones: 12 })] }),
      makeTrack({ id: "pad", clips: [makeClip("crowd", { id: "c3", startRow: 8 })] }),
    ],
    patterns: { chords, crowd },
  });
}

describe("voicesInUseAt", () => {
  const timeline = resolveSongTimeline(song());
  const at = (row: number) => voicesInUseAt(song(), timeline, row);

  it("counts the notes each track is holding at the row", () => {
    expect(at(0)).toEqual({ lead: 2, pad: 0 });
    expect(at(3.9)).toEqual({ lead: 2, pad: 0 });
    expect(at(4)).toEqual({ lead: 1, pad: 0 });
    // The last note is over; the pattern has two rows of silence left.
    expect(at(6)).toEqual({ lead: 0, pad: 0 });
  });

  it("follows a clip as it tiles: a looping pattern's first row comes round again", () => {
    expect(at(8)).toMatchObject({ lead: 2 });
    expect(at(12)).toMatchObject({ lead: 1 });
  });

  it("counts no more voices than a chip has, however many notes are written", () => {
    expect(at(8)).toMatchObject({ pad: 3 });
  });

  it("is nothing where no clip is playing", () => {
    expect(at(13)).toMatchObject({ pad: 0 });
    expect(at(1000)).toEqual({ lead: 0, pad: 0 });
  });
});

describe("pitchesSoundingAt", () => {
  const timeline = resolveSongTimeline(song());

  it("is the pitches the clip's pattern is holding at the row, as the roll draws them", () => {
    expect(pitchesSoundingAt(timeline, "c1", 0)).toEqual([60, 64]);
    expect(pitchesSoundingAt(timeline, "c1", 5)).toEqual([67]);
    // The second pass of the loop.
    expect(pitchesSoundingAt(timeline, "c1", 8.5)).toEqual([60, 64]);
  });

  it("is the pattern's own pitches in a transposed clip: the keys beside the notes on the roll", () => {
    expect(pitchesSoundingAt(timeline, "c2", 16)).toEqual([60, 64]);
  });

  it("is nothing while the position is in another clip, or in none", () => {
    expect(pitchesSoundingAt(timeline, "c2", 0)).toEqual([]);
    expect(pitchesSoundingAt(timeline, "c1", 16)).toEqual([]);
    expect(pitchesSoundingAt(timeline, null, 0)).toEqual([]);
    expect(pitchesSoundingAt(timeline, "no-such-clip", 0)).toEqual([]);
  });
});
