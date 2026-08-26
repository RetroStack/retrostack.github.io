/**
 * The songs that ship with the tool.
 *
 * Written with the row-string DSL rather than as JSON, so a wrong pitch is
 * visible on the page. All original, composed for this tool.
 *
 * Three of them, each earning its place:
 *
 * - **Blip Test** — four bars, one AY track. The smallest thing that makes a
 *   sound, and the fastest fixture for the end-to-end suite to load.
 * - **SID Lullaby** — eight bars, one SID track. Shows the ADSR and the filter,
 *   and is small enough to fit in a share URL, so it doubles as that fixture.
 * - **Neon Arcade** — thirty-two bars, AY and SID together. The flagship: both
 *   loop rules are audible in it, including a deliberate truncation.
 */

import { AY_PRESETS, SID_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import { AY_CLOCKS } from "@/tools/chiptune/lib/audio/chips/ay";
import { SID_CLOCKS } from "@/tools/chiptune/lib/audio/chips/sid";
import { pattern, repeat } from "@/tools/chiptune/lib/content/dsl";
import { TRACK_COLORS } from "@/tools/chiptune/lib/model/defaults";
import type { Clip, Instrument, Pattern, Song, Track } from "@/tools/chiptune/lib/types";

/**
 * Version stamp for the built-ins, so a later change can be re-seeded.
 *
 * Bump this whenever the shape of a song changes, not only when the music does:
 * version 2 was seeded before the chord track existed, so those records have no
 * `chords` field and `seedBuiltinSongs` had no reason to replace them. Version 3
 * rewrites them.
 */
export const BUILTIN_SONGS_VERSION = 3;

function preset(id: string): Instrument {
  const found = [...AY_PRESETS, ...SID_PRESETS].find((entry) => entry.id === id);
  if (!found) throw new Error(`No preset "${id}"`);
  return found;
}

function clip(id: string, patternId: string, startRow: number, overrides: Partial<Clip> = {}): Clip {
  return {
    id,
    patternId,
    startRow,
    loopMode: "untilNext",
    repeats: 1,
    transposeSemitones: 0,
    ...overrides,
  };
}

function ayTrack(id: string, name: string, clips: Clip[], colorIndex: number): Track {
  return {
    id,
    name,
    chip: "ay",
    // Mono rather than ABC: a monophonic line in ABC mode plays entirely in one
    // ear, which is authentic to a Spectrum 128 and surprising as a default.
    chipConfig: { kind: "ay", variant: "ay-3-8910", clockHz: AY_CLOCKS.zxSpectrum, stereoMode: "mono" },
    clips,
    volume: 0.8,
    pan: 0,
    muted: false,
    soloed: false,
    color: TRACK_COLORS[colorIndex % TRACK_COLORS.length],
  };
}

function sidTrack(id: string, name: string, clips: Clip[], colorIndex: number, cutoff = 1400): Track {
  return {
    id,
    name,
    chip: "sid",
    chipConfig: {
      kind: "sid",
      model: "6581",
      clockHz: SID_CLOCKS.pal,
      filterCharacter: "6581-average",
      filter: { cutoff, resonance: 6, lowpass: true, bandpass: false, highpass: false },
      volume: 15,
    },
    clips,
    volume: 0.8,
    pan: 0,
    muted: false,
    soloed: false,
    color: TRACK_COLORS[colorIndex % TRACK_COLORS.length],
  };
}

function song(
  id: string,
  name: string,
  description: string,
  parts: {
    bpm: number;
    lengthBars: number;
    tracks: Track[];
    patterns: Pattern[];
    instruments: Instrument[];
    key?: Song["key"];
    sections?: Song["sections"];
    tags?: string[];
  },
): Song {
  return {
    schemaVersion: 1,
    metadata: {
      id,
      name,
      description,
      author: "RetroStack",
      createdAt: 0,
      updatedAt: 0,
      isBuiltIn: true,
      tags: parts.tags,
    },
    tempo: { bpm: parts.bpm, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
    lengthBars: parts.lengthBars,
    key: parts.key ?? null,
    chords: [],
    sections: parts.sections ?? [],
    tracks: parts.tracks,
    patterns: Object.fromEntries(parts.patterns.map((entry) => [entry.id, entry])),
    instruments: Object.fromEntries(parts.instruments.map((entry) => [entry.id, entry])),
    master: { volume: 0.85, limiter: true },
  };
}

// ---------------------------------------------------------------------------
// Blip Test
// ---------------------------------------------------------------------------

function blipTest(): Song {
  const lead = preset("ay-square-lead");

  const melody = pattern("Blip", 16, "C-4 . . . E-4 . . . G-4 . . . C-5 . . .", {
    instrumentId: lead.id,
    idPrefix: "blip",
  });
  melody.id = "blip-pattern";

  return song("builtin-blip-test", "Blip Test", "Four bars of one AY voice — the smallest song that makes a sound.", {
    bpm: 120,
    lengthBars: 4,
    tracks: [ayTrack("blip-track", "AY Lead", [clip("blip-clip", melody.id, 0)], 0)],
    patterns: [melody],
    instruments: [lead],
    key: { root: 0, scale: "major" },
    tags: ["example", "ay"],
  });
}

// ---------------------------------------------------------------------------
// SID Lullaby
// ---------------------------------------------------------------------------

function sidLullaby(): Song {
  const pad = preset("sid-pulse-lead");
  const bass = preset("sid-filter-bass");

  // Am – F – C – G, the four chords half of all pop music is built from, at a
  // tempo slow enough that the filter sweep is the thing you hear.
  const chords = pattern(
    "Lullaby chords",
    64,
    "[A-3 C-4 E-4] . . . . . . . . . . . . . . . " +
      "[F-3 A-3 C-4] . . . . . . . . . . . . . . . " +
      "[C-3 E-3 G-3] . . . . . . . . . . . . . . . " +
      "[G-3 B-3 D-4] . . . . . . . . . . . . . . .",
    { instrumentId: pad.id, velocity: 0.7, idPrefix: "lull-chord" },
  );
  chords.id = "lullaby-chords";
  chords.name = "Chords";

  const bassLine = pattern("Lullaby bass", 64, repeat("A-1 . . . . . . . F-1 . . . . . . .", 1) +
    " C-2 . . . . . . . G-1 . . . . . . . " +
    "A-1 . . . . . . . F-1 . . . . . . . " +
    "C-2 . . . . . . . G-1 . . . . . . .", {
    instrumentId: bass.id,
    idPrefix: "lull-bass",
  });
  bassLine.id = "lullaby-bass";
  bassLine.name = "Bass";

  return song(
    "builtin-sid-lullaby",
    "SID Lullaby",
    "Eight slow bars on one SID, to hear what its envelope and filter do.",
    {
      bpm: 76,
      lengthBars: 8,
      tracks: [
        sidTrack("lullaby-pad", "SID Pad", [clip("lullaby-pad-clip", chords.id, 0)], 2, 1100),
        sidTrack("lullaby-bass-track", "SID Bass", [clip("lullaby-bass-clip", bassLine.id, 0)], 1, 900),
      ],
      patterns: [chords, bassLine],
      instruments: [pad, bass],
      key: { root: 9, scale: "naturalMinor" },
      tags: ["example", "sid"],
    },
  );
}

// ---------------------------------------------------------------------------
// Neon Arcade
// ---------------------------------------------------------------------------

function neonArcade(): Song {
  const leadInstrument = preset("ay-square-lead");
  const bassInstrument = preset("ay-pulse-bass");
  const kick = preset("ay-kick");
  const hat = preset("ay-hat-closed");
  const padInstrument = preset("sid-pulse-lead");

  // Written on the drum grid's own pitches — 36 for a kick, 42 for a closed hat,
  // the General MIDI percussion numbers — so opening this pattern shows the step
  // sequencer with the beat already in it rather than an empty grid. The hat is
  // pure noise, so moving it there changes nothing about how it sounds.
  const drums = pattern("Drums", 16, repeat("C-2 . . . . . . . C-2 . . . . . . .", 1), {
    instrumentId: kick.id,
    idPrefix: "na-kick",
    editorMode: "drums",
    layers: [{ spec: repeat(". . F#2 .", 4), instrumentId: hat.id, velocity: 0.5 }],
  });
  drums.id = "neon-drums";

  const bass = pattern("Bass", 16, "A-1 . . . A-1 . . . G-1 . . . E-1 . . .", {
    instrumentId: bassInstrument.id,
    idPrefix: "na-bass",
  });
  bass.id = "neon-bass";

  const leadA = pattern("Lead A", 32, "A-4 . E-4 . A-4 . C-5 . B-4 . . . G-4 . . . " +
    "A-4 . E-4 . A-4 . D-5 . C-5 . . . A-4 . . .", {
    instrumentId: leadInstrument.id,
    idPrefix: "na-lead-a",
  });
  leadA.id = "neon-lead-a";

  const leadB = pattern("Lead B", 32, "E-5 . D-5 . C-5 . B-4 . A-4 . . . . . . . " +
    "G-4 . A-4 . B-4 . C-5 . A-4 . . . . . . .", {
    instrumentId: leadInstrument.id,
    idPrefix: "na-lead-b",
  });
  leadB.id = "neon-lead-b";

  const pad = pattern(
    "Pad",
    64,
    "[A-2 C-3 E-3] . . . . . . . . . . . . . . . " +
      "[A-2 C-3 E-3] . . . . . . . . . . . . . . . " +
      "[G-2 B-2 D-3] . . . . . . . . . . . . . . . " +
      "[E-2 G-2 B-2] . . . . . . . . . . . . . . .",
    { instrumentId: padInstrument.id, velocity: 0.6, idPrefix: "na-pad" },
  );
  pad.id = "neon-pad";

  const rowsPerBar = 16;
  const bar = (n: number) => n * rowsPerBar;

  return song("builtin-neon-arcade", "Neon Arcade", "Thirty-two bars for AY and SID together — the flagship demo.", {
    bpm: 128,
    lengthBars: 32,
    tracks: [
      // Drums and bass loop until the next clip, which here means to the end.
      ayTrack("neon-drums-track", "AY Drums", [clip("neon-drums-clip", drums.id, bar(4))], 0),
      ayTrack("neon-bass-track", "AY Bass", [clip("neon-bass-clip", bass.id, bar(2))], 1),
      // The lead uses `once` clips, and the second is deliberately cut short by
      // the third at bar 24 — so both loop rules are audible in one song.
      ayTrack(
        "neon-lead-track",
        "AY Lead",
        [
          clip("neon-lead-a", leadA.id, bar(8), { loopMode: "once", repeats: 4 }),
          clip("neon-lead-b", leadB.id, bar(16), { loopMode: "once", repeats: 8 }),
          clip("neon-lead-c", leadA.id, bar(24), { loopMode: "once", repeats: 4 }),
        ],
        2,
      ),
      sidTrack("neon-pad-track", "SID Pad", [clip("neon-pad-clip", pad.id, 0)], 3, 1600),
    ],
    patterns: [drums, bass, leadA, leadB, pad],
    instruments: [leadInstrument, bassInstrument, kick, hat, padInstrument],
    key: { root: 9, scale: "naturalMinor" },
    sections: [
      { id: "neon-intro", startRow: 0, name: "Intro", color: "#00f5ff" },
      { id: "neon-verse", startRow: bar(8), name: "Verse", color: "#9d4edd" },
      { id: "neon-chorus", startRow: bar(16), name: "Chorus", color: "#ff2a6d" },
      { id: "neon-outro", startRow: bar(24), name: "Outro", color: "#ffb800" },
    ],
    tags: ["example", "ay", "sid"],
  });
}

/** Every song seeded on a first visit, smallest first. */
export function builtinSongs(): Song[] {
  return [blipTest(), sidLullaby(), neonArcade()];
}
