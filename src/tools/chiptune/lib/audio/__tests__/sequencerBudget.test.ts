/**
 * How many notes a song may ask the sequencer for.
 *
 * A pattern repeats until the song ends, so a few bytes of song - a one-row
 * pattern under a length of ten thousand bars - are tens of millions of
 * notes, each an object, laid out before anything else is looked at.
 */
import { MAX_SEQUENCED_NOTES, sequenceSong } from "@/tools/chiptune/lib/audio/sequencer";
import { buildMidiFile } from "@/tools/chiptune/lib/export/build";
import { logSongRegisters } from "@/tools/chiptune/lib/export/registerLog";
import { makeClip, makeNote, makePattern, makeSong, makeTrack } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import type { Song } from "@/tools/chiptune/lib/types";

/** `tracks` tracks, each looping a one-row pattern of three notes for `rows` rows. */
function loopingSong(rows: number, tracks = 1): Song {
  const pattern = makePattern({ lengthRows: 1, notes: [60, 64, 67].map((pitch) => makeNote({ startRow: 0, lengthRows: 1, pitch })) });
  return makeSong({
    tracks: Array.from({ length: tracks }, () => makeTrack({ clips: [makeClip(pattern.id, { loopMode: "untilNext", startRow: 0 })] })),
    patterns: { [pattern.id]: pattern },
    lengthBars: Math.ceil(rows / 16),
  });
}

describe("a song that asks for more notes than any song plays", () => {
  // 2.5 million rows of three notes on each of eight tracks: 61 million notes
  // from a file of a kilobyte. Refused by counting, before one is built.
  const hostile = loopingSong(10_000 * 256, 8);

  it("is refused by the sequencer, in words the export page can show", () => {
    expect(() => sequenceSong(hostile)).toThrow(/more than 500,000 notes/);
  });

  it("is refused the same way by everything that sequences on the page's own thread", () => {
    expect(() => buildMidiFile(hostile)).toThrow(/more than 500,000 notes/);
    expect(() => logSongRegisters(hostile)).toThrow(/more than 500,000 notes/);
  });

  it("is counted across its tracks, not track by track", () => {
    // Each track alone is under the limit.
    const each = Math.floor(MAX_SEQUENCED_NOTES / 3 / 4);

    expect(() => sequenceSong(loopingSong(each, 5))).toThrow(/more than 500,000 notes/);
  });
});

describe("a song within the limit", () => {
  it("is sequenced as before, however its notes are spread", () => {
    const sequenced = sequenceSong(loopingSong(1600, 2));

    expect(sequenced.tracks.map((track) => track.notes.length)).toEqual([4800, 4800]);
  });
});
