/**
 * The built-in songs, checked the way a listener cannot be automated.
 *
 * "Sounds good" is a human judgement, but everything underneath it can be
 * pinned: the songs must be schema-valid, resolve without warnings, drop no
 * notes, stay inside their chips' ranges, and actually make sound.
 */

import { BUILTIN_SONGS_VERSION, builtinSongs } from "../builtinSongs";
import { findSongIssues } from "@/tools/chiptune/lib/model/diagnostics";
import { resolveSongEndRow, resolveSongTimeline, rowsPerBar } from "@/tools/chiptune/lib/model/arrangement";
import { validateSong } from "@/tools/chiptune/lib/model/validate";
import type { Song } from "@/tools/chiptune/lib/types";
import { SongRenderer } from "@/tools/chiptune/lib/audio/renderer";
import { peakLevel } from "@/core/lib/audio/mix";

/**
 * Rendering thirty-two bars of SID is tens of millions of chip steps, and these
 * tests only ask whether sound comes out — not what it sounds like. Two seconds
 * at a low rate answers that in a fraction of the time.
 */
const PROBE_SAMPLE_RATE = 4000;
const PROBE_SECONDS = 2;

function probe(song: Song) {
  const renderer = new SongRenderer(song, { sampleRate: PROBE_SAMPLE_RATE, quality: "fast" });
  return renderer.render(Math.min(renderer.totalFrames, PROBE_SAMPLE_RATE * PROBE_SECONDS));
}

const songs = builtinSongs();

describe("built-in songs", () => {
  it("ships the three the plan calls for, smallest first", () => {
    expect(songs.map((song) => song.metadata.name)).toEqual(["Blip Test", "SID Lullaby", "Neon Arcade"]);
    expect(BUILTIN_SONGS_VERSION).toBe(1);
  });

  it.each(songs.map((song) => [song.metadata.name, song] as const))("%s is schema-valid", (_name, song) => {
    const { issues } = validateSong(JSON.parse(JSON.stringify(song)));
    expect(issues).toEqual([]);
  });

  it.each(songs.map((song) => [song.metadata.name, song] as const))("%s is marked built-in", (_name, song) => {
    expect(song.metadata.isBuiltIn).toBe(true);
    expect(song.metadata.id.startsWith("builtin-")).toBe(true);
  });

  it.each(songs.map((song) => [song.metadata.name, song] as const))(
    "%s has no errors or warnings",
    (_name, song) => {
      const serious = findSongIssues(song).filter((issue) => issue.severity !== "info");
      expect(serious.map((issue) => `${issue.kind}: ${issue.message}`)).toEqual([]);
    },
  );

  it.each(songs.map((song) => [song.metadata.name, song] as const))(
    "%s resolves every clip to something that plays",
    (_name, song) => {
      const timeline = resolveSongTimeline(song);
      for (const track of song.tracks) {
        const scheduled = timeline.get(track.id) ?? [];
        expect(scheduled.length).toBeGreaterThan(0);
        for (const clip of scheduled) expect(clip.endRow).toBeGreaterThan(clip.startRow);
      }
    },
  );

  it.each(songs.map((song) => [song.metadata.name, song] as const))(
    "%s fills the length it claims",
    (_name, song) => {
      expect(resolveSongEndRow(song)).toBe(song.lengthBars * rowsPerBar(song));
    },
  );

  it.each(songs.map((song) => [song.metadata.name, song] as const))("%s makes a sound", (_name, song) => {
    expect(peakLevel(probe(song).left)).toBeGreaterThan(0.01);
  });

  it.each(songs.map((song) => [song.metadata.name, song] as const))(
    "%s stays within full scale after the limiter",
    (_name, song) => {
      const block = probe(song);
      expect(peakLevel(block.left)).toBeLessThanOrEqual(1);
      expect(peakLevel(block.right)).toBeLessThanOrEqual(1);
    },
  );

  it("builds identical songs on every call, so the seed is stable", () => {
    expect(JSON.stringify(builtinSongs())).toBe(JSON.stringify(builtinSongs()));
  });
});

describe("Neon Arcade specifically", () => {
  const neon = songs.find((song) => song.metadata.name === "Neon Arcade")!;

  it("uses both chips, which is the point of the flagship", () => {
    expect(new Set(neon.tracks.map((track) => track.chip))).toEqual(new Set(["ay", "sid"]));
  });

  it("demonstrates both loop rules, including a deliberate truncation", () => {
    const timeline = resolveSongTimeline(neon);
    const all = [...timeline.values()].flat();

    expect(all.some((clip) => clip.endedBy === "song-end")).toBe(true);
    expect(all.some((clip) => clip.truncated)).toBe(true);
  });

  it("is laid out in named sections", () => {
    expect(neon.sections.map((section) => section.name)).toEqual(["Intro", "Verse", "Chorus", "Outro"]);
  });
});

describe("SID Lullaby specifically", () => {
  const lullaby = songs.find((song) => song.metadata.name === "SID Lullaby")!;

  it("is small enough to be the share-link fixture", () => {
    // A share URL is the tightest budget any of these has to fit; 8 kB of JSON
    // compresses to well under a URL's practical limit.
    expect(JSON.stringify(lullaby).length).toBeLessThan(8000);
  });

  it("is SID only", () => {
    expect(lullaby.tracks.every((track) => track.chip === "sid")).toBe(true);
  });
});
