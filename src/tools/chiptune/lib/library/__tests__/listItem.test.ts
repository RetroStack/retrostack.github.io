import { formatChips, formatDuration, toSongListItem } from "../listItem";
import { toSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { makeClip, makeMetadata, makeNote, makePattern, makeSong, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { ayTrack, sidTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";

beforeEach(resetTestIds);

describe("formatChips", () => {
  it("names each chip the way the hardware is known", () => {
    expect(formatChips("ay")).toBe("AY");
    expect(formatChips("sid")).toBe("SID");
    expect(formatChips("ay+sid")).toBe("AY + SID");
  });

  it("says so when a song has no tracks at all", () => {
    expect(formatChips("")).toBe("No tracks");
  });
});

describe("formatDuration", () => {
  it("pads seconds so durations line up in a column", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(5)).toBe("0:05");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(600)).toBe("10:00");
  });

  it("never shows a negative time", () => {
    expect(formatDuration(-3)).toBe("0:00");
  });
});

describe("toSongListItem", () => {
  function songWithContent() {
    const pattern = makePattern({
      lengthRows: 16,
      notes: [makeNote({ startRow: 0 }), makeNote({ startRow: 4 }), makeNote({ startRow: 8 })],
    });
    const empty = makePattern({ lengthRows: 16 });

    return toSerializedSong(
      makeSong({
        metadata: makeMetadata({ name: "Neon Arcade", author: "RS", tags: ["demo"], isPinned: true }),
        // 2 bars of content at 4 rows/beat, 4 beats/bar.
        tempo: { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
        lengthBars: 2,
        tracks: [
          ayTrack({ clips: [makeClip(pattern.id, { startRow: 0, loopMode: "untilNext" })] }),
          sidTrack({ clips: [makeClip(empty.id, { startRow: 0, loopMode: "untilNext" })] }),
        ],
        patterns: { [pattern.id]: pattern, [empty.id]: empty },
      }),
    );
  }

  it("lifts id and name out of metadata so the shared card can read them", () => {
    const item = toSongListItem(songWithContent());

    expect(item.name).toBe("Neon Arcade");
    expect(item.id).toBe(item.song.metadata.id);
    expect(item.isPinned).toBe(true);
    expect(item.author).toBe("RS");
    expect(item.tags).toEqual(["demo"]);
  });

  it("counts notes across every pattern, not only the ones in use", () => {
    const item = toSongListItem(songWithContent());

    expect(item.trackCount).toBe(2);
    expect(item.patternCount).toBe(2);
    expect(item.noteCount).toBe(3);
  });

  it("derives duration from the resolved arrangement length", () => {
    const item = toSongListItem(songWithContent());

    // 2 bars × 16 rows = 32 rows; 120 BPM × 4 rows/beat = 8 rows/second.
    expect(item.bars).toBe(2);
    expect(item.durationSeconds).toBeCloseTo(4, 6);
  });

  it("reports an empty song as zero-length rather than dividing by zero", () => {
    const item = toSongListItem(toSerializedSong(makeSong({ lengthBars: 0 })));

    expect(item.bars).toBe(0);
    expect(item.durationSeconds).toBe(0);
    expect(item.chipsKey).toBe("");
  });
});
