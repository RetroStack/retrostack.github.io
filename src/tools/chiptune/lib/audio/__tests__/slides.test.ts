/**
 * A slide: a note that glides into the one after it.
 *
 * The song format has had `slideToNextSemitones` on a note from the start,
 * and the replayer's header says "pitch slides accumulate per tick". Nothing
 * read the field: a slide in a file played as a held note.
 */
import { sequenceSong } from "@/tools/chiptune/lib/audio/sequencer";
import { constantMacro } from "@/tools/chiptune/lib/audio/instruments/macro";
import { AY_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import { logSongRegisters } from "@/tools/chiptune/lib/export/registerLog";
import { makeClip, makeNote, makePattern, makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { ayTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { midiToFrequency } from "@/tools/chiptune/lib/theory/pitch";
import type { AyInstrument, Clip, Note, Song } from "@/tools/chiptune/lib/types";

/** A plain tone: nothing of its own moves the pitch. */
const TONE: AyInstrument = {
  ...(AY_PRESETS[0] as AyInstrument),
  id: "tone",
  arpeggio: constantMacro(0),
  pitch: constantMacro(0),
  vibrato: { depthCents: 0, rateHz: 0, delayTicks: 0 },
};

const note = (id: string, startRow: number, pitch: number, more: Partial<Note> = {}): Note =>
  makeNote({ id, startRow, lengthRows: 4, pitch, instrumentId: "tone", voiceLock: 0, ...more });

/** One AY track playing an eight-row pattern of the notes given; 5 engine ticks to the row. */
function song(notes: Note[], clip: Partial<Clip> = {}, lengthBars = 0): Song {
  const pattern = makePattern({ id: "p", lengthRows: 8, notes });
  return makeSong({
    tempo: { bpm: 150, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
    lengthBars,
    tracks: [ayTrack({ id: "t", clips: [makeClip("p", { id: "c", startRow: 0, loopMode: "once", repeats: 1, ...clip })] })],
    patterns: { p: pattern },
    instruments: { tone: TONE },
  });
}

/** Each sequenced note as `[source note, start row, how far it glides]`. */
const slides = (of: Song) => sequenceSong(of).tracks[0].notes.map((entry) => [entry.sourceNoteId, entry.startRow, entry.slideSemitones]);

describe("what a slide glides into", () => {
  it("is the note that follows on its voice", () => {
    expect(slides(song([note("a", 0, 60, { slideToNextSemitones: 7 }), note("b", 4, 67)]))).toEqual([
      ["a", 0, 7],
      ["b", 4, undefined],
    ]);
  });

  it("is that note where it is now, whatever interval was stored when the slide was made", () => {
    // The note after it has since been moved up a tone.
    expect(slides(song([note("a", 0, 60, { slideToNextSemitones: 7 }), note("b", 4, 69)]))[0]).toEqual(["a", 0, 9]);
  });

  it("is the next note of its own voice, not of the chord's other voices", () => {
    const chord = [
      note("a", 0, 60, { slideToNextSemitones: 1 }),
      note("x", 0, 64, { voiceLock: 1, slideToNextSemitones: 1 }),
      note("b", 4, 67),
      note("y", 4, 72, { voiceLock: 1 }),
    ];

    expect(Object.fromEntries(slides(song(chord)).map(([id, , glide]) => [id, glide]))).toEqual({ a: 7, x: 8, b: undefined, y: undefined });
  });

  it("is the first note of the next pass, for the last note of a pattern that repeats", () => {
    const looped = song([note("a", 0, 60), note("b", 4, 67, { slideToNextSemitones: -7 })], { loopMode: "untilNext" }, 1);

    // Two passes in a bar of sixteen rows: the first pass's last note glides down into the second's first.
    expect(slides(looped)).toEqual([
      ["a", 0, undefined],
      ["b", 4, -7],
      ["a", 8, undefined],
      ["b", 12, -7],
    ]);
  });

  it("is the stored interval where no note follows on the voice", () => {
    expect(slides(song([note("a", 0, 60, { slideToNextSemitones: -5 })]))).toEqual([["a", 0, -5]]);
  });

  it("stays on the keyboard", () => {
    expect(slides(song([note("a", 0, 120, { slideToNextSemitones: 60 })]))).toEqual([["a", 0, 7]]);
  });

  it("is nothing for a note with no slide, or one followed by a note of its own pitch", () => {
    expect(slides(song([note("a", 0, 60), note("b", 4, 67)]))[0]).toEqual(["a", 0, undefined]);
    expect(slides(song([note("a", 0, 60, { slideToNextSemitones: 3 }), note("b", 4, 60)]))[0]).toEqual(["a", 0, undefined]);
  });

  it("is as far for a clip that is transposed", () => {
    expect(slides(song([note("a", 0, 60, { slideToNextSemitones: 7 }), note("b", 4, 67)], { transposeSemitones: 5 }))[0]).toEqual(["a", 0, 7]);
  });
});

describe("a slide as the chip plays it", () => {
  const period = (pitch: number) => Math.round(1773400 / (16 * midiToFrequency(pitch)));

  /** Voice A's tone period at each engine tick, from the registers the song writes. */
  function periods(of: Song): number[] {
    let fine = 0;
    let coarse = 0;
    return logSongRegisters(of).frames.map((frame) => {
      for (const write of frame) {
        if (write.register === 0) fine = write.value;
        if (write.register === 1) coarse = write.value;
      }
      return fine | (coarse << 8);
    });
  }

  it("moves the pitch every tick, and is at the next note's pitch as that note starts", () => {
    const played = periods(song([note("a", 0, 60, { slideToNextSemitones: 7 }), note("b", 4, 67)]));

    // Four rows of five ticks: the first note is ticks 0 to 19, the second starts at 20.
    expect(played[0]).toBe(period(60));
    for (let tick = 1; tick <= 20; tick++) expect(played[tick]).toBeLessThan(played[tick - 1]);
    expect(played[10]).toBe(period(63.5));
    expect(played[20]).toBe(period(67));
    // The second note has no slide: it stays where it is.
    expect(new Set(played.slice(20, 40))).toEqual(new Set([period(67)]));
  });

  it("holds the pitch of a note that has no slide", () => {
    const played = periods(song([note("a", 0, 60), note("b", 4, 67)]));

    expect(new Set(played.slice(0, 20))).toEqual(new Set([period(60)]));
    expect(played[20]).toBe(period(67));
  });

  it("glides down as it glides up", () => {
    const played = periods(song([note("a", 0, 67, { slideToNextSemitones: -7 }), note("b", 4, 60)]));

    for (let tick = 1; tick <= 20; tick++) expect(played[tick]).toBeGreaterThan(played[tick - 1]);
    expect(played[20]).toBe(period(60));
  });
});
