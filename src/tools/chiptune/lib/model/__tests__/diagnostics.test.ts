import { chipPitchRange, explainSilence, findSongIssues, isTrackAudible } from "../diagnostics";
import { makeClip, makeNote, makePattern, makeSong, makeTrack, resetTestIds } from "./fixtures";
import { ayTrack, sidTrack } from "./songFixtures";
import { midiToFrequency, midiToName } from "@/tools/chiptune/lib/theory/pitch";
import { AY_CLOCKS } from "@/tools/chiptune/lib/audio/chips/ay";
import { SID_CLOCKS } from "@/tools/chiptune/lib/audio/chips/sid";
import type { Instrument, Song } from "@/tools/chiptune/lib/types";
import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";

beforeEach(resetTestIds);

/** One track, one clip, one pattern — the smallest song with content. */
function simpleSong(overrides: { notes?: ReturnType<typeof makeNote>[]; patternRows?: number } = {}): Song {
  const pattern = makePattern({
    lengthRows: overrides.patternRows ?? 16,
    notes: overrides.notes ?? [makeNote({ startRow: 0, lengthRows: 4, pitch: 60 })],
  });
  const track = ayTrack({ clips: [makeClip(pattern.id, { startRow: 0, loopMode: "untilNext" })] });
  return makeSong({ lengthBars: 1, tracks: [track], patterns: { [pattern.id]: pattern } });
}

function kinds(song: Song): string[] {
  return findSongIssues(song).map((issue) => issue.kind);
}

describe("chipPitchRange", () => {
  it("stops the AY where its 12-bit divider stops being in tune", () => {
    const range = chipPitchRange({ kind: "ay", variant: "ay-3-8910", clockHz: AY_CLOCKS.zxSpectrum, stereoMode: "mono" });

    // The chip can be driven far higher, but the pitch stops being the one asked
    // for — the divider steps are wider than half a semitone up there.
    expect(midiToFrequency(range.highest)).toBeLessThan(AY_CLOCKS.zxSpectrum / 16);
    expect(midiToFrequency(range.highest)).toBeGreaterThan(2000);
    expect(midiToFrequency(range.lowest)).toBeGreaterThan(20);
  });

  it("stops the SID where its 16-bit frequency register runs out", () => {
    const range = chipPitchRange({
      kind: "sid",
      model: "6581",
      clockHz: SID_CLOCKS.pal,
      filterCharacter: "6581-average",
      filter: { cutoff: 1000, resonance: 0, lowpass: true, bandpass: false, highpass: false },
      volume: 15,
    });

    // 65535 × 985248 / 2^24 is about 3.85 kHz — just under B7.
    expect(midiToFrequency(range.highest)).toBeLessThan(3900);
    expect(midiToFrequency(range.highest)).toBeGreaterThan(3700);
  });

  it("scales with the clock, since the mapping is clock-relative", () => {
    const slow = chipPitchRange({ kind: "ay", variant: "ay-3-8910", clockHz: 1_000_000, stereoMode: "mono" });
    const fast = chipPitchRange({ kind: "ay", variant: "ay-3-8910", clockHz: 2_000_000, stereoMode: "mono" });

    expect(fast.highest).toBeGreaterThan(slow.highest);
  });
});

describe("isTrackAudible", () => {
  it("hears an ordinary track", () => {
    const song = simpleSong();
    expect(isTrackAudible(song, song.tracks[0])).toBe(true);
  });

  it("does not hear a muted or silent track", () => {
    const song = simpleSong();
    expect(isTrackAudible(song, { ...song.tracks[0], muted: true })).toBe(false);
    expect(isTrackAudible(song, { ...song.tracks[0], volume: 0 })).toBe(false);
  });

  it("does not hear a track another track's solo has silenced", () => {
    const song = simpleSong();
    const other = makeTrack({ id: "other", soloed: true });
    const withSolo = { ...song, tracks: [song.tracks[0], other] };

    expect(isTrackAudible(withSolo, song.tracks[0])).toBe(false);
    expect(isTrackAudible(withSolo, other)).toBe(true);
  });
});

describe("findSongIssues", () => {
  it("finds nothing wrong with an ordinary song", () => {
    expect(findSongIssues(simpleSong())).toEqual([]);
  });

  it("says an empty song is empty, and stops there", () => {
    expect(kinds(makeSong())).toEqual(["no-tracks"]);
  });

  it("reports a note the chip has no voice left for", () => {
    // Four notes at once on a three-voice chip: one cannot play.
    const notes = [60, 64, 67, 72].map((pitch, index) =>
      makeNote({ id: `n${index}`, startRow: 0, lengthRows: 4, pitch }),
    );
    const found = findSongIssues(simpleSong({ notes }));

    expect(found.filter((issue) => issue.kind === "dropped-notes")).toHaveLength(1);
    expect(found[0].severity).toBe("error");
    expect(found[0].target.noteId).toBeDefined();
  });

  it("reports a note the chip cannot play in tune, naming the range", () => {
    const found = findSongIssues(simpleSong({ notes: [makeNote({ pitch: 120 })] }));
    const range = found.find((issue) => issue.kind === "out-of-range");

    expect(range).toBeDefined();
    expect(range?.message).toContain(midiToName(120));
    expect(range?.severity).toBe("warning");
  });

  /*
   * A clip plays its pattern transposed, and the range was checked against the
   * notes as written. So a clip transposed out of range went unwarned, and a
   * pattern written out of range kept its warning however its clip was
   * transposed - although "transpose the clip" is the fix the warning names.
   */
  describe("with a clip that transposes its pattern", () => {
    /** One SID pattern holding C-5, played by clips transposed as given, sixteen rows apart. */
    function transposedSong(transpositions: number[], pitch = 72): Song {
      const pattern = makePattern({ lengthRows: 16, notes: [makeNote({ id: "n", startRow: 0, lengthRows: 4, pitch })] });
      const clips = transpositions.map((transposeSemitones, index) =>
        makeClip(pattern.id, { id: `clip${index}`, startRow: index * 16, loopMode: "once", transposeSemitones }),
      );
      return makeSong({ lengthBars: transpositions.length, tracks: [sidTrack({ clips })], patterns: { [pattern.id]: pattern } });
    }
    const outOfRange = (song: Song) => findSongIssues(song).filter((issue) => issue.kind === "out-of-range");

    it("reports a note the transposition takes out of range, by the pitch that plays", () => {
      // C-5 up three octaves is C-8, past the top of the SID's register.
      const [found, ...others] = outOfRange(transposedSong([36]));

      expect(others).toEqual([]);
      expect(found.message).toContain(midiToName(108));
      expect(found.message).toContain("above");
      // The clip is where the transposition is, so that is where the issue leads.
      expect(found.target).toMatchObject({ clipId: "clip0", noteId: "n" });
    });

    it("reports nothing for a note the transposition brings into range, which is the fix it suggests", () => {
      // Written at C-9, far above the chip; played three octaves down.
      expect(outOfRange(transposedSong([-36], 120))).toEqual([]);
      // Written there and played as written, it is still reported.
      expect(outOfRange(transposedSong([0], 120))).toHaveLength(1);
    });

    it("reports each transposition of one pattern for itself", () => {
      // Three clips of the one pattern: as written, and twice out of range by different amounts.
      const found = outOfRange(transposedSong([0, 36, 40]));

      expect(found.map((issue) => issue.target.clipId)).toEqual(["clip1", "clip2"]);
      expect(new Set(found.map((issue) => issue.id)).size).toBe(2);
      expect(found[1].message).toContain(midiToName(112));
    });

    it("reports a transposition once, however many clips share it", () => {
      expect(outOfRange(transposedSong([36, 36, 36]))).toHaveLength(1);
    });

    it("words and identifies an untransposed note as it always has", () => {
      const [found] = outOfRange(transposedSong([0], 120));

      expect(found.message).toMatch(new RegExp(`^${midiToName(120)} in ".+" is above what this chip plays in tune`));
      expect(found.target.clipId).toBeUndefined();
    });
  });

  it("reports a clip with no length", () => {
    const pattern = makePattern({ lengthRows: 16, notes: [makeNote()] });
    const track = ayTrack({
      clips: [
        makeClip(pattern.id, { id: "a", startRow: 0, loopMode: "untilNext" }),
        makeClip(pattern.id, { id: "b", startRow: 0, loopMode: "untilNext" }),
      ],
    });
    const song = makeSong({ tracks: [track], patterns: { [pattern.id]: pattern } });

    expect(kinds(song)).toContain("empty-clip");
  });

  it("reports an empty pattern and an unused one differently", () => {
    const empty = makePattern({ id: "empty", lengthRows: 16 });
    const orphan = makePattern({ id: "orphan", lengthRows: 16, notes: [makeNote()] });
    const track = ayTrack({ clips: [makeClip(empty.id, { startRow: 0, loopMode: "untilNext" })] });
    const song = makeSong({ tracks: [track], patterns: { [empty.id]: empty, [orphan.id]: orphan } });

    const found = kinds(song);
    expect(found).toContain("empty-pattern");
    expect(found).toContain("unused-pattern");
  });

  it("reports mute, solo and zero volume separately, because the fixes differ", () => {
    const song = simpleSong();
    const muted = { ...song, tracks: [{ ...song.tracks[0], muted: true }] };
    const silent = { ...song, tracks: [{ ...song.tracks[0], volume: 0 }] };
    const soloedElsewhere = {
      ...song,
      tracks: [song.tracks[0], makeTrack({ id: "other", soloed: true })],
    };

    expect(kinds(muted)).toContain("muted-track");
    expect(kinds(silent)).toContain("silent-track");
    expect(kinds(soloedElsewhere)).toContain("silenced-by-solo");
  });

  it("reports a master volume of zero as an error", () => {
    const song = simpleSong();
    expect(kinds({ ...song, master: { ...song.master, volume: 0 } })).toContain("silent-master");
  });

  it("notes a clip the next one cuts short, as information rather than a fault", () => {
    const pattern = makePattern({ lengthRows: 16, notes: [makeNote()] });
    const track = ayTrack({
      clips: [
        makeClip(pattern.id, { id: "a", startRow: 0, loopMode: "once", repeats: 4 }),
        makeClip(pattern.id, { id: "b", startRow: 16, loopMode: "untilNext" }),
      ],
    });
    const song = makeSong({ tracks: [track], patterns: { [pattern.id]: pattern } });

    const truncated = findSongIssues(song).find((issue) => issue.kind === "truncated-clip");
    expect(truncated?.severity).toBe("info");
  });

  it("puts errors before warnings before information", () => {
    const notes = [60, 64, 67, 72].map((pitch, index) => makeNote({ id: `n${index}`, startRow: 0, pitch }));
    const song = simpleSong({ notes });
    const muted = { ...song, tracks: [{ ...song.tracks[0], muted: true }] };

    const severities = findSongIssues(muted).map((issue) => issue.severity);
    expect(severities).toEqual([...severities].sort((a, b) => (a === "error" ? -1 : b === "error" ? 1 : 0)));
    expect(severities[0]).toBe("error");
  });

  it("gives every issue a stable id and a fix", () => {
    const song = simpleSong({ notes: [makeNote({ pitch: 120 })] });
    const found = findSongIssues(song);

    expect(new Set(found.map((issue) => issue.id)).size).toBe(found.length);
    expect(found.every((issue) => issue.fix.length > 0)).toBe(true);
    expect(findSongIssues(song).map((issue) => issue.id)).toEqual(found.map((issue) => issue.id));
  });
});

describe("explainSilence", () => {
  it("names the master volume first, since it silences everything", () => {
    const song = simpleSong();
    const answer = explainSilence({ ...song, master: { ...song.master, volume: 0 } }, song.tracks[0].id);

    expect(answer).toContain("master volume");
  });

  it("names the mute before anything further down the chain", () => {
    const song = simpleSong({ notes: [] });
    const muted = { ...song, tracks: [{ ...song.tracks[0], muted: true }] };

    // The pattern is also empty, but the mute comes first in the chain.
    expect(explainSilence(muted, song.tracks[0].id)).toContain("muted");
  });

  it("names the track that is soloed, not just that one is", () => {
    const song = simpleSong();
    const withSolo = { ...song, tracks: [song.tracks[0], makeTrack({ id: "other", name: "Lead", soloed: true })] };

    expect(explainSilence(withSolo, song.tracks[0].id)).toContain("Lead");
  });

  it("reports a track with no clips", () => {
    const song = makeSong({ tracks: [ayTrack({ clips: [] })] });
    expect(explainSilence(song, song.tracks[0].id)).toContain("no clips");
  });

  it("reports an empty pattern", () => {
    const song = simpleSong({ notes: [] });
    expect(explainSilence(song, song.tracks[0].id)).toContain("no notes");
  });

  it("reports every note being past the voice limit", () => {
    const notes = [60, 64, 67, 72].map((pitch, index) => makeNote({ id: `n${index}`, startRow: 0, pitch }));
    const song = simpleSong({ notes });
    // Three of four fit, so this is not the answer.
    expect(explainSilence(song, song.tracks[0].id)).not.toContain("voice limit");
  });

  it("goes by the pitches a transposed clip plays, not the ones written", () => {
    const pattern = makePattern({ lengthRows: 16, notes: [makeNote({ pitch: 72 })] });
    const song = (transposeSemitones: number, pitch: number) =>
      makeSong({
        lengthBars: 1,
        tracks: [sidTrack({ id: "t", clips: [makeClip(pattern.id, { loopMode: "once", transposeSemitones })] })],
        patterns: { [pattern.id]: { ...pattern, notes: [makeNote({ pitch })] } },
      });

    // In range as written, out of it as played.
    expect(explainSilence(song(36, 72), "t")).toContain("outside what this chip plays in tune");
    // Out of range as written, in it as played: nothing here keeps it silent.
    expect(explainSilence(song(-36, 120), "t")).not.toContain("outside what this chip plays in tune");
  });

  it("reports every note being out of range", () => {
    const song = simpleSong({ notes: [makeNote({ pitch: 126 }), makeNote({ id: "b", startRow: 8, pitch: 127 })] });
    expect(explainSilence(song, song.tracks[0].id)).toContain("outside what this chip plays in tune");
  });

  it("says so plainly when nothing is blocking it", () => {
    const song = simpleSong();
    expect(explainSilence(song, song.tracks[0].id)).toContain("should be audible");
  });

  it("handles a track or clip that has been deleted", () => {
    const song = simpleSong();
    expect(explainSilence(song, "gone")).toContain("no longer in the song");
    expect(explainSilence(song, song.tracks[0].id, "gone")).toContain("no longer on this track");
  });

  it("works for a SID track too", () => {
    const pattern = makePattern({ lengthRows: 16, notes: [makeNote({ pitch: 48 })] });
    const song = makeSong({
      tracks: [sidTrack({ clips: [makeClip(pattern.id, { startRow: 0, loopMode: "untilNext" })] })],
      patterns: { [pattern.id]: pattern },
    });

    expect(explainSilence(song, song.tracks[0].id)).toContain("should be audible");
  });
});

/*
 * Nothing said so when a song's rows were shorter than the 20 ms step the
 * chips are driven at. Notes a row long then share steps: they are cut to one
 * step each, and two on one voice in the same step leave only the second.
 */
describe("findSongIssues — rows shorter than the step the chips are driven at", () => {
  const at = (bpm: number, rowsPerBeat: number) => {
    const song = simpleSong();
    return findSongIssues({ ...song, tempo: { ...song.tempo, bpm, rowsPerBeat } }).filter((issue) => issue.kind === "rows-shorter-than-step");
  };

  it("warns, with the tempo and what it does to short notes", () => {
    const [issue, ...rest] = at(300, 16);

    expect(rest).toEqual([]);
    expect(issue).toMatchObject({ severity: "warning", target: {} });
    expect(issue.message).toBe("At 300 BPM with 16 rows to the beat, a row lasts 12.5 ms: less than the 20 ms step the chips are driven at.");
    expect(issue.fix).toMatch(/Lower the tempo, or use fewer rows to the beat/);
  });

  it("says nothing where a row is as long as a step, or longer", () => {
    // 3,000 rows a minute is exactly one row a step.
    expect(at(300, 10)).toEqual([]);
    expect(at(120, 4)).toEqual([]);
    expect(at(300, 4)).toEqual([]);
  });

  it("warns just past that", () => {
    expect(at(300, 11)).toHaveLength(1);
  });
});

/*
 * An AY has one noise generator and one envelope generator for its three
 * voices. The driver notes a clash on every tick it happens, and nothing ever
 * showed the notes it took: the README said they reach the Issues panel.
 * They are found here from the song, so they are listed before it is played.
 */
describe("an AY's shared generators", () => {
  const preset = (id: string): Instrument => findPreset(id) as Instrument;
  const SNARE = preset("ay-snare");
  const HAT = preset("ay-hat-closed");
  const OPEN_HAT = preset("ay-hat-open");
  const BUZZ = preset("ay-buzz-bass");
  const LEAD = preset("ay-square-lead");
  const BOOM = preset("ay-explosion");

  /** One AY track, "Drums", playing "Beat" with these notes. */
  function beat(notes: ReturnType<typeof makeNote>[], chip: "ay" | "sid" = "ay"): Song {
    const pattern = makePattern({ id: "beat", name: "Beat", lengthRows: 16, notes });
    const track = (chip === "ay" ? ayTrack : sidTrack)({ id: "drums", name: "Drums", clips: [makeClip("beat", { id: "c1", startRow: 0 })] });
    return makeSong({
      lengthBars: 1,
      tracks: [track],
      patterns: { beat: pattern },
      instruments: Object.fromEntries([SNARE, HAT, OPEN_HAT, BUZZ, LEAD, BOOM].map((instrument) => [instrument.id, instrument])),
    });
  }
  const hit = (id: string, instrument: Instrument, startRow: number, lengthRows = 2, pitch = 60) =>
    makeNote({ id, startRow, lengthRows, pitch, instrumentId: instrument.id });
  /** The same, on a voice of the chip's three that the note is pinned to. */
  const on = (voice: 0 | 1 | 2, note: ReturnType<typeof makeNote>): ReturnType<typeof makeNote> => ({ ...note, voiceLock: voice });
  const shared = (song: Song) => findSongIssues(song).filter((issue) => issue.kind === "shared-noise" || issue.kind === "shared-envelope");

  it("says when two notes that sound together want the noise generator differently", () => {
    // A snare's noise period is 6 and a hat's is 1.
    expect(shared(beat([on(0, hit("snare", SNARE, 0)), on(1, hit("hat", HAT, 0))]))).toEqual([
      {
        id: "shared-noise:drums:beat:hat",
        kind: "shared-noise",
        severity: "warning",
        message: '"Beat" on "Drums" has a note that sounds over another with a different noise period. An AY has one noise generator, so it plays with the other\'s.',
        fix: "Move them apart, give both sounds the same noise period, or put one on another track.",
        // The note that loses: the generator goes to the lowest voice that asks.
        target: { trackId: "drums", patternId: "beat", noteId: "hat" },
      },
    ]);
  });

  it("counts the notes that lose it, as one issue for the pattern", () => {
    const issues = shared(
      beat([on(0, hit("s1", SNARE, 0)), on(1, hit("h1", HAT, 0)), on(0, hit("s2", SNARE, 4)), on(1, hit("h2", HAT, 5)), on(0, hit("s3", SNARE, 8)), on(1, hit("h3", HAT, 10))]),
    );

    // The third pair does not overlap.
    expect(issues.map((issue) => [issue.kind, issue.message, issue.target.noteId])).toEqual([
      [
        "shared-noise",
        '"Beat" on "Drums" has 2 notes that sound over another with a different noise period. An AY has one noise generator, so they play with the other\'s.',
        "h1",
      ],
    ]);
  });

  it("says nothing of notes that want the same noise, that do not overlap, or of which one makes no noise", () => {
    // Both hats have a noise period of 1.
    expect(shared(beat([hit("a", HAT, 0), hit("b", OPEN_HAT, 0)]))).toEqual([]);
    expect(shared(beat([hit("a", SNARE, 0, 2), hit("b", HAT, 2, 2)]))).toEqual([]);
    expect(shared(beat([hit("a", SNARE, 0), hit("b", LEAD, 0)]))).toEqual([]);
  });

  it("takes a noise that changes from tick to tick as different from one that started on another row", () => {
    // The explosion's noise period is a macro, read from each note's own start.
    expect(shared(beat([hit("a", BOOM, 0, 8), hit("b", BOOM, 2, 8, 62)])).map((issue) => issue.kind)).toEqual(["shared-noise"]);
    expect(shared(beat([hit("a", BOOM, 0, 8), hit("b", BOOM, 0, 8, 62)]))).toEqual([]);
  });

  it("names the note on the higher voice, whichever was written first", () => {
    const [issue] = shared(beat([on(2, hit("snare", SNARE, 0)), on(1, hit("hat", HAT, 0))]));

    expect(issue.target.noteId).toBe("snare");
  });

  it("says when two notes that sound together both want the envelope generator", () => {
    expect(shared(beat([on(0, hit("low", BUZZ, 0, 4, 36)), on(1, hit("high", BUZZ, 2, 4, 43))]))).toEqual([
      {
        id: "shared-envelope:drums:beat:high",
        kind: "shared-envelope",
        severity: "warning",
        message: '"Beat" on "Drums" has a note that sounds over another using the hardware envelope. An AY has one envelope generator, so it plays without it.',
        fix: "Move them apart, or put one on another track.",
        target: { trackId: "drums", patternId: "beat", noteId: "high" },
      },
    ]);
    expect(shared(beat([hit("low", BUZZ, 0, 4, 36), hit("lead", LEAD, 2, 4)]))).toEqual([]);
  });

  it("does not count a note that no voice plays: it is said to be dropped, and takes no generator", () => {
    const issues = findSongIssues(beat([hit("a", SNARE, 0), hit("b", SNARE, 0), hit("c", SNARE, 0), hit("d", HAT, 0)]));

    expect(issues.map((issue) => issue.kind)).toContain("dropped-notes");
    expect(issues.filter((issue) => issue.kind === "shared-noise")).toEqual([]);
  });

  it("is an AY's alone: a SID's voices share neither", () => {
    expect(shared(beat([hit("snare", SNARE, 0), hit("hat", HAT, 0)], "sid"))).toEqual([]);
  });

  it("looks only at the patterns a track plays", () => {
    const song = beat([hit("lead", LEAD, 0)]);
    const unused = makePattern({ id: "spare", name: "Spare", notes: [hit("snare", SNARE, 0), hit("hat", HAT, 0)] });

    expect(shared({ ...song, patterns: { ...song.patterns, spare: unused } })).toEqual([]);
  });
});
