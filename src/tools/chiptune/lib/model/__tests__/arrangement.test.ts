import {
  isEmptySpan,
  patternRowAt,
  resolveSongEndRow,
  resolveSongTimeline,
  resolveTrackTimeline,
  rowsPerBar,
  scheduledClipAt,
} from "../arrangement";
import { makeClip, makePattern, makeSong, makeTrack, makeTrackSong, resetTestIds } from "./fixtures";

beforeEach(resetTestIds);

function timelineOf(patternLength: number, clips: Parameters<typeof makeTrackSong>[1], lengthBars = 0) {
  const { song, track } = makeTrackSong(patternLength, clips, { lengthBars });
  return resolveTrackTimeline(track, song.patterns, resolveSongEndRow(song));
}

describe("rowsPerBar", () => {
  it("multiplies rows per beat by beats per bar", () => {
    expect(rowsPerBar(makeSong())).toBe(16);
    expect(rowsPerBar(makeSong({ tempo: { bpm: 120, rowsPerBeat: 6, beatsPerBar: 3, swing: 0 } }))).toBe(18);
  });
});

describe("resolveSongEndRow", () => {
  it("uses the explicit length when it is longer than the content", () => {
    const { song } = makeTrackSong(16, [{ startRow: 0 }], { lengthBars: 8 });

    expect(resolveSongEndRow(song)).toBe(8 * 16);
  });

  it("derives from content when the explicit length is zero", () => {
    const { song } = makeTrackSong(16, [{ startRow: 32, repeats: 2 }], { lengthBars: 0 });

    expect(resolveSongEndRow(song)).toBe(32 + 32);
  });

  it("takes the longer of explicit length and content", () => {
    const { song } = makeTrackSong(16, [{ startRow: 0, repeats: 10 }], { lengthBars: 2 });

    expect(resolveSongEndRow(song)).toBe(160);
  });

  it("counts a looping clip as one pass, so an all-looping song is not zero-length", () => {
    const { song } = makeTrackSong(16, [{ startRow: 0, loopMode: "untilNext" }], { lengthBars: 0 });

    expect(resolveSongEndRow(song)).toBe(16);
  });

  it("reaches the end of the longest track, not the current one", () => {
    const shortPattern = makePattern({ lengthRows: 8 });
    const longPattern = makePattern({ lengthRows: 64 });
    const song = makeSong({
      tracks: [
        makeTrack({ clips: [makeClip(shortPattern.id, { startRow: 0 })] }),
        makeTrack({ clips: [makeClip(longPattern.id, { startRow: 0 })] }),
      ],
      patterns: { [shortPattern.id]: shortPattern, [longPattern.id]: longPattern },
    });

    expect(resolveSongEndRow(song)).toBe(64);
  });

  it("ignores clips whose pattern is missing", () => {
    const song = makeSong({ tracks: [makeTrack({ clips: [makeClip("missing", { startRow: 0 })] })] });

    expect(resolveSongEndRow(song)).toBe(0);
  });

  it("treats a negative explicit length as zero", () => {
    const { song } = makeTrackSong(16, [{ startRow: 0 }], { lengthBars: -4 });

    expect(resolveSongEndRow(song)).toBe(16);
  });
});

describe("resolveTrackTimeline — the loop truth table", () => {
  it("plays a `once` clip for its repeat count and stops", () => {
    const [clip] = timelineOf(16, [{ startRow: 0, loopMode: "once", repeats: 3 }], 8);

    expect(clip).toMatchObject({
      startRow: 0,
      endRow: 48,
      fullRepeats: 3,
      partialRows: 0,
      endedBy: "natural",
      truncated: false,
    });
  });

  it("cuts a `once` clip short when the next clip starts first", () => {
    const [first] = timelineOf(16, [
      { startRow: 0, loopMode: "once", repeats: 4 },
      { startRow: 40 },
    ]);

    expect(first).toMatchObject({
      endRow: 40,
      fullRepeats: 2,
      partialRows: 8,
      endedBy: "next-clip",
      truncated: true,
    });
  });

  it("repeats an `untilNext` clip up to the following clip", () => {
    const [first] = timelineOf(16, [
      { startRow: 0, loopMode: "untilNext" },
      { startRow: 64 },
    ]);

    expect(first).toMatchObject({
      endRow: 64,
      fullRepeats: 4,
      partialRows: 0,
      endedBy: "next-clip",
      // A looping clip has no length of its own to be cut short from.
      truncated: false,
    });
  });

  it("repeats an `untilNext` clip to the end of the song when nothing follows", () => {
    const [clip] = timelineOf(16, [{ startRow: 0, loopMode: "untilNext" }], 6);

    expect(clip).toMatchObject({ endRow: 96, fullRepeats: 6, endedBy: "song-end", truncated: false });
  });

  it("reports a partial final pass, which the arrangement badge hatches", () => {
    const [ragged] = timelineOf(16, [
      { startRow: 0, loopMode: "untilNext" },
      { startRow: 40 },
    ]);

    expect(ragged).toMatchObject({ fullRepeats: 2, partialRows: 8 });
  });

  it("never lets the song end cut a `once` clip short, because the end includes it", () => {
    // The explicit length is two bars but the clip wants four, and the song end
    // is the larger of the two — so only a following clip can truncate.
    const [clip] = timelineOf(16, [{ startRow: 0, loopMode: "once", repeats: 4 }], 2);

    expect(clip).toMatchObject({ endRow: 64, endedBy: "natural", truncated: false });
  });

  it("ends at the song end when an explicit length exceeds the content", () => {
    const [clip] = timelineOf(16, [{ startRow: 0, loopMode: "untilNext" }], 10);

    expect(clip).toMatchObject({ endRow: 160, endedBy: "song-end" });
  });

  it("collapses a clip starting at or after its boundary to nothing", () => {
    const pattern = makePattern({ lengthRows: 16 });
    const track = makeTrack({
      clips: [makeClip(pattern.id, { id: "a", startRow: 0 }), makeClip(pattern.id, { id: "b", startRow: 0 })],
    });
    const song = makeSong({ tracks: [track], patterns: { [pattern.id]: pattern } });

    const timeline = resolveTrackTimeline(track, song.patterns, resolveSongEndRow(song));

    // Duplicate start rows are invalid; the later of the pair yields nothing
    // rather than throwing, so a bad import stays inspectable.
    expect(timeline[0].endRow).toBe(0);
    expect(isEmptySpan(timeline[0])).toBe(true);
    expect(isEmptySpan(timeline[1])).toBe(false);
  });

  it("treats a zero-length pattern as unplayable", () => {
    const [clip] = timelineOf(0, [{ startRow: 0 }], 4);

    expect(clip).toMatchObject({ endRow: 0, fullRepeats: 0, partialRows: 0 });
    expect(isEmptySpan(clip)).toBe(true);
  });

  it("clamps repeats below one up to a single pass", () => {
    const [clip] = timelineOf(16, [{ startRow: 0, repeats: 0 }], 8);

    expect(clip.endRow).toBe(16);
  });

  it("returns an empty timeline for a track with no clips", () => {
    expect(timelineOf(16, [])).toEqual([]);
  });

  it("skips clips whose pattern no longer exists", () => {
    const pattern = makePattern({ lengthRows: 16 });
    const track = makeTrack({
      clips: [makeClip("missing", { startRow: 0 }), makeClip(pattern.id, { startRow: 16 })],
    });
    const song = makeSong({ tracks: [track], patterns: { [pattern.id]: pattern } });

    const timeline = resolveTrackTimeline(track, song.patterns, resolveSongEndRow(song));

    expect(timeline).toHaveLength(1);
    expect(timeline[0].startRow).toBe(16);
  });

  it("orders clips by start row regardless of array order", () => {
    const timeline = timelineOf(16, [{ startRow: 32 }, { startRow: 0 }, { startRow: 16 }]);

    expect(timeline.map((entry) => entry.startRow)).toEqual([0, 16, 32]);
  });

  it("chains several clips back to back", () => {
    const timeline = timelineOf(16, [
      { startRow: 0, loopMode: "untilNext" },
      { startRow: 32, loopMode: "untilNext" },
      { startRow: 64, loopMode: "once", repeats: 1 },
    ]);

    expect(timeline.map((entry) => [entry.startRow, entry.endRow])).toEqual([
      [0, 32],
      [32, 64],
      [64, 80],
    ]);
  });
});

describe("resolveSongTimeline", () => {
  it("resolves every track against one shared song end", () => {
    const short = makePattern({ lengthRows: 8 });
    const long = makePattern({ lengthRows: 64 });
    const trackA = makeTrack({ id: "a", clips: [makeClip(short.id, { startRow: 0, loopMode: "untilNext" })] });
    const trackB = makeTrack({ id: "b", clips: [makeClip(long.id, { startRow: 0 })] });
    const song = makeSong({
      tracks: [trackA, trackB],
      patterns: { [short.id]: short, [long.id]: long },
    });

    const timeline = resolveSongTimeline(song);

    // Track A loops to the end of the longest track, not to its own 8 rows.
    expect(timeline.get("a")![0].endRow).toBe(64);
    expect(timeline.get("b")![0].endRow).toBe(64);
  });

  it("returns an entry for every track, even empty ones", () => {
    const song = makeSong({ tracks: [makeTrack({ id: "a" }), makeTrack({ id: "b" })] });

    const timeline = resolveSongTimeline(song);

    expect([...timeline.keys()]).toEqual(["a", "b"]);
    expect(timeline.get("a")).toEqual([]);
  });
});

describe("patternRowAt", () => {
  it("tiles the pattern across the clip's span", () => {
    const [clip] = timelineOf(4, [{ startRow: 8, loopMode: "untilNext" }], 2);

    expect(patternRowAt(clip, 8)).toBe(0);
    expect(patternRowAt(clip, 9)).toBe(1);
    expect(patternRowAt(clip, 12)).toBe(0);
    expect(patternRowAt(clip, 15)).toBe(3);
  });

  it("returns null outside the clip", () => {
    const [clip] = timelineOf(4, [{ startRow: 8, loopMode: "once", repeats: 1 }], 4);

    expect(patternRowAt(clip, 7)).toBeNull();
    expect(patternRowAt(clip, 12)).toBeNull(); // end row is exclusive
  });

  it("returns null for a zero-length pattern", () => {
    const [clip] = timelineOf(0, [{ startRow: 0 }], 4);

    expect(patternRowAt(clip, 0)).toBeNull();
  });
});

describe("scheduledClipAt", () => {
  it("finds the clip sounding at a row", () => {
    const timeline = timelineOf(16, [
      { startRow: 0, loopMode: "untilNext" },
      { startRow: 32, loopMode: "untilNext" },
    ]);

    expect(scheduledClipAt(timeline, 0)?.startRow).toBe(0);
    expect(scheduledClipAt(timeline, 31)?.startRow).toBe(0);
    expect(scheduledClipAt(timeline, 32)?.startRow).toBe(32);
  });

  it("returns null in a gap between clips", () => {
    const timeline = timelineOf(16, [
      { startRow: 0, loopMode: "once", repeats: 1 },
      { startRow: 64, loopMode: "once", repeats: 1 },
    ]);

    expect(scheduledClipAt(timeline, 32)).toBeNull();
  });
});
