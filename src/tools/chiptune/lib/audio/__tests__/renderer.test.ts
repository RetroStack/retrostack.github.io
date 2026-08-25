import { peakLevel, rmsLevel } from "@/core/lib/audio/mix";
import { makeClip, makeNote, makePattern, makeSong, resetTestIds } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { audibleSong, ayTrack, twoChipSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { AY_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import { audibleTrackIds, sequenceSong, sequenceTrack } from "../sequencer";
import { renderSongToBuffers, SongRenderer } from "../renderer";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";

const SAMPLE_RATE = 24000; // low, to keep test renders quick

beforeEach(resetTestIds);

describe("sequenceSong", () => {
  it("expands a clip into absolute notes", () => {
    const song = audibleSong();
    const sequenced = sequenceSong(song);

    expect(sequenced.tracks).toHaveLength(1);
    expect(sequenced.tracks[0].notes).toHaveLength(4);
    expect(sequenced.tracks[0].notes.map((note) => note.startRow)).toEqual([0, 2, 4, 6]);
  });

  it("repeats a looping clip across every pass", () => {
    const song = audibleSong({ loopMode: "untilNext", lengthBars: 2 });
    const sequenced = sequenceSong(song);

    // A 2-bar song at 16 rows a bar is 32 rows, so an 8-row pattern tiles four times.
    expect(sequenced.tracks[0].notes).toHaveLength(16);
    expect(sequenced.tracks[0].notes[15].startRow).toBe(30);
  });

  it("gives every repetition a distinct id so voice allocation can tell them apart", () => {
    const sequenced = sequenceSong(audibleSong({ loopMode: "untilNext", lengthBars: 2 }));
    const ids = sequenced.tracks[0].notes.map((note) => note.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps a link back to the pattern note for the Issues panel", () => {
    const sequenced = sequenceSong(audibleSong({ loopMode: "untilNext", lengthBars: 2 }));

    for (const note of sequenced.tracks[0].notes) {
      expect(["n1", "n2", "n3", "n4"]).toContain(note.sourceNoteId);
    }
  });

  it("cuts a note at the pattern boundary so it retriggers on the next pass", () => {
    const instrument = AY_PRESETS[0];
    const pattern = makePattern({
      lengthRows: 4,
      // Deliberately longer than the pattern.
      notes: [makeNote({ id: "long", startRow: 2, lengthRows: 8, instrumentId: instrument.id })],
    });
    const song = makeSong({
      lengthBars: 1,
      tracks: [ayTrack({ clips: [makeClip(pattern.id, { startRow: 0, loopMode: "untilNext" })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [instrument.id]: instrument },
    });

    const notes = sequenceSong(song).tracks[0].notes;

    for (const note of notes) {
      expect(note.endRow - note.startRow).toBeLessThanOrEqual(4);
    }
    expect(notes.length).toBeGreaterThan(1);
  });

  it("applies a clip's transposition", () => {
    const song = audibleSong();
    song.tracks[0].clips[0].transposeSemitones = 12;

    expect(sequenceSong(song).tracks[0].notes[0].pitch).toBe(72);
  });

  it("falls back to a default instrument rather than dropping a note", () => {
    const song = audibleSong();
    song.instruments = {};
    for (const note of Object.values(song.patterns)[0].notes) {
      note.instrumentId = "deleted-instrument";
    }

    const notes = sequenceSong(song).tracks[0].notes;

    expect(notes).toHaveLength(4);
    expect(notes[0].instrument.chip).toBe("ay");
  });

  it("reports notes that could not be given a voice", () => {
    const instrument = AY_PRESETS[0];
    const pattern = makePattern({
      lengthRows: 4,
      notes: [60, 64, 67, 72].map((pitch, index) =>
        makeNote({ id: `c${index}`, startRow: 0, lengthRows: 4, pitch, instrumentId: instrument.id }),
      ),
    });
    const song = makeSong({
      tracks: [ayTrack({ clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [instrument.id]: instrument },
    });

    const track = sequenceSong(song).tracks[0];

    expect(track.notes).toHaveLength(3);
    expect(track.droppedNoteIds).toHaveLength(1);
  });

  it("sorts notes by start row", () => {
    const sequenced = sequenceTrack(audibleSong(), audibleSong().tracks[0], 32);
    const rows = sequenced.notes.map((note) => note.startRow);

    expect([...rows].sort((a, b) => a - b)).toEqual(rows);
  });

  it("skips an empty pattern without error", () => {
    const pattern = makePattern({ lengthRows: 8, notes: [] });
    const song = makeSong({
      tracks: [ayTrack({ clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
    });

    expect(sequenceSong(song).tracks[0].notes).toEqual([]);
  });
});

describe("audibleTrackIds", () => {
  it("includes every unmuted track when nothing is soloed", () => {
    const song = twoChipSong();

    expect(audibleTrackIds(song)).toEqual(new Set(["lead", "bass"]));
  });

  it("excludes muted tracks", () => {
    const song = twoChipSong();
    song.tracks[0].muted = true;

    expect(audibleTrackIds(song)).toEqual(new Set(["bass"]));
  });

  it("silences everything that is not soloed once anything is", () => {
    const song = twoChipSong();
    song.tracks[1].soloed = true;

    expect(audibleTrackIds(song)).toEqual(new Set(["bass"]));
  });

  it("lets mute win over solo on the same track", () => {
    const song = twoChipSong();
    song.tracks[1].soloed = true;
    song.tracks[1].muted = true;

    expect(audibleTrackIds(song)).toEqual(new Set());
  });
});

describe("SongRenderer — output", () => {
  it("renders audible audio for a song with notes", () => {
    const block = renderSongToBuffers(audibleSong(), { sampleRate: SAMPLE_RATE });

    expect(rmsLevel(block.left)).toBeGreaterThan(0.01);
    expect(rmsLevel(block.right)).toBeGreaterThan(0.01);
  });

  it("renders silence for a song with no notes", () => {
    const block = renderSongToBuffers(makeSong({ lengthBars: 1 }), { sampleRate: SAMPLE_RATE });

    expect(peakLevel(block.left)).toBe(0);
  });

  it("never exceeds full scale", () => {
    const block = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });

    expect(peakLevel(block.left)).toBeLessThanOrEqual(1);
    expect(peakLevel(block.right)).toBeLessThanOrEqual(1);
  });

  it("plays both chips together", () => {
    const block = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });

    expect(rmsLevel(block.left)).toBeGreaterThan(0.01);
  });

  it("sizes the render from the song length plus a release tail", () => {
    const song = audibleSong({ lengthBars: 1 });
    const renderer = new SongRenderer(song, { sampleRate: SAMPLE_RATE });

    const rows = resolveSongEndRow(song);
    const minimumFrames = (rows * renderer.ticksPerRow * SAMPLE_RATE) / renderer.frameRate;
    expect(renderer.totalFrames).toBeGreaterThan(minimumFrames);
  });

  it("reports a peak per track for the meters", () => {
    const block = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });

    expect(block.trackPeaks).toHaveLength(2);
    for (const peak of block.trackPeaks) expect(peak).toBeGreaterThan(0);
  });
});

describe("SongRenderer — mute, solo and stems", () => {
  it("silences a muted track", () => {
    const song = twoChipSong();
    song.tracks[0].muted = true;
    song.tracks[1].muted = true;

    expect(peakLevel(renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).left)).toBe(0);
  });

  it("changes the output when a track is muted", () => {
    const full = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });
    const song = twoChipSong();
    song.tracks[0].muted = true;
    const partial = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE });

    expect(rmsLevel(partial.left)).toBeLessThan(rmsLevel(full.left));
    expect(rmsLevel(partial.left)).toBeGreaterThan(0);
  });

  it("renders one track alone for stem export", () => {
    const stem = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE, soloTrackId: "bass" });

    expect(rmsLevel(stem.left)).toBeGreaterThan(0);
    expect(stem.trackPeaks[0]).toBe(0);
    expect(stem.trackPeaks[1]).toBeGreaterThan(0);
  });

  it("scales by track volume", () => {
    const quiet = twoChipSong();
    for (const track of quiet.tracks) track.volume = 0.25;

    expect(peakLevel(renderSongToBuffers(quiet, { sampleRate: SAMPLE_RATE }).left)).toBeLessThan(
      peakLevel(renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE }).left),
    );
  });

  it("scales by master volume", () => {
    const song = twoChipSong();
    song.master.volume = 0.2;

    expect(peakLevel(renderSongToBuffers(song, { sampleRate: SAMPLE_RATE }).left)).toBeLessThan(
      peakLevel(renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE }).left),
    );
  });

  it("puts an AY's first voice hard left in ABC mode, which is why mono is the default", () => {
    const song = audibleSong();
    const config = song.tracks[0].chipConfig;
    if (config.kind === "ay") config.stereoMode = "abc";

    const block = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE });

    // Voice allocation keeps this monophonic line on voice 0, and ABC puts voice
    // 0 hard left — so the whole melody arrives in one ear.
    expect(rmsLevel(block.left)).toBeGreaterThan(0.01);
    expect(rmsLevel(block.right)).toBe(0);
  });

  it("pans a track", () => {
    const song = audibleSong();
    song.tracks[0].pan = -1;
    const block = renderSongToBuffers(song, { sampleRate: SAMPLE_RATE });

    expect(rmsLevel(block.left)).toBeGreaterThan(rmsLevel(block.right) * 2);
  });
});

describe("SongRenderer — chunk invariance", () => {
  /**
   * The property that makes chunked playback safe: every piece of state that has
   * to survive a boundary — accumulators, LFSRs, envelope counters, filter state
   * and the decimator's FIR history — is carried correctly.
   */
  it.each([64, 257, 1000])("renders identically in chunks of %i", (chunkSize) => {
    const frames = 6000;

    const whole = new SongRenderer(twoChipSong(), { sampleRate: SAMPLE_RATE }).render(frames);

    const chunked = new SongRenderer(twoChipSong(), { sampleRate: SAMPLE_RATE });
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    let written = 0;
    while (written < frames) {
      const size = Math.min(chunkSize, frames - written);
      const block = chunked.render(size);
      left.set(block.left, written);
      right.set(block.right, written);
      written += size;
    }

    expect(Array.from(left)).toEqual(Array.from(whole.left));
    expect(Array.from(right)).toEqual(Array.from(whole.right));
  });

  it("renders the same song identically twice", () => {
    const once = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });
    const twice = renderSongToBuffers(twoChipSong(), { sampleRate: SAMPLE_RATE });

    expect(Array.from(once.left)).toEqual(Array.from(twice.left));
  });
});

describe("SongRenderer — seek", () => {
  it("restarts from the beginning", () => {
    const renderer = new SongRenderer(audibleSong(), { sampleRate: SAMPLE_RATE });
    const first = Array.from(renderer.render(2000).left);

    renderer.seek(0);

    expect(Array.from(renderer.render(2000).left)).toEqual(first);
  });

  it("lands on the right part of the song", () => {
    const song = audibleSong({ loopMode: "untilNext", lengthBars: 4 });
    const straight = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    straight.render(8000);
    const continued = straight.render(2000);

    const sought = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    sought.seek(8000);
    const afterSeek = sought.render(2000);

    // Chip state differs after a seek by design, but the same notes must be
    // playing, so the levels land in the same ballpark.
    expect(rmsLevel(afterSeek.left)).toBeCloseTo(rmsLevel(continued.left), 1);
  });

  it("clamps a negative seek to the start", () => {
    const renderer = new SongRenderer(audibleSong(), { sampleRate: SAMPLE_RATE });
    const first = Array.from(renderer.render(1000).left);

    renderer.seek(-5000);

    expect(Array.from(renderer.render(1000).left)).toEqual(first);
  });
});

describe("SongRenderer — quality tiers", () => {
  it.each(["fast", "accurate", "maximum"] as const)("renders audibly at the %s tier", (quality) => {
    const block = renderSongToBuffers(audibleSong(), { sampleRate: SAMPLE_RATE, quality });

    expect(rmsLevel(block.left)).toBeGreaterThan(0.01);
  });

  it("produces different output per tier, since the filters differ", () => {
    const fast = renderSongToBuffers(audibleSong(), { sampleRate: SAMPLE_RATE, quality: "fast" });
    const maximum = renderSongToBuffers(audibleSong(), { sampleRate: SAMPLE_RATE, quality: "maximum" });

    expect(Array.from(fast.left)).not.toEqual(Array.from(maximum.left));
  });
});

describe("SongRenderer — warnings", () => {
  it("collects driver warnings for the Issues panel", () => {
    const hat = AY_PRESETS.find((preset) => preset.id === "ay-hat-closed")!;
    const snare = AY_PRESETS.find((preset) => preset.id === "ay-snare")!;
    const pattern = makePattern({
      lengthRows: 4,
      notes: [
        makeNote({ id: "h", startRow: 0, lengthRows: 4, pitch: 60, instrumentId: hat.id }),
        makeNote({ id: "s", startRow: 0, lengthRows: 4, pitch: 62, instrumentId: snare.id }),
      ],
    });
    const song = makeSong({
      tracks: [ayTrack({ clips: [makeClip(pattern.id, { startRow: 0 })] })],
      patterns: { [pattern.id]: pattern },
      instruments: { [hat.id]: hat, [snare.id]: snare },
    });

    const renderer = new SongRenderer(song, { sampleRate: SAMPLE_RATE });
    renderer.render(2000);

    expect(renderer.warnings.some((warning) => warning.kind === "shared-noise")).toBe(true);
  });

  it("clears warnings on request", () => {
    const renderer = new SongRenderer(audibleSong(), { sampleRate: SAMPLE_RATE });
    renderer.render(1000);

    renderer.clearWarnings();

    expect(renderer.warnings).toHaveLength(0);
  });
});
