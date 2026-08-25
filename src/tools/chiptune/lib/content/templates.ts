/**
 * Starting points for a new song.
 *
 * A blank song is the right default for someone who knows what they want, and
 * the wrong one for everybody else: a non-musician usually does not know that a
 * song *has* a structure, and an empty arrangement does not suggest one. These
 * lay out the tracks and the sections, and leave the notes to the user.
 */

import { defaultInstrumentFor } from "@/tools/chiptune/lib/audio/instruments/presets";
import {
  createClip,
  createPattern,
  createSong,
  createTrack,
  DEFAULT_PATTERN_ROWS,
} from "@/tools/chiptune/lib/model/defaults";
import type { ChipKind, Instrument, Pattern, Song, Track } from "@/tools/chiptune/lib/types";

export interface SongTemplate {
  id: string;
  name: string;
  description: string;
  /** What the arrangement will look like, for the card. */
  summary: string;
  build: (name: string) => Song;
}

interface TrackSpec {
  chip: ChipKind;
  name: string;
  /** Pattern length in rows; the clip loops until the end of the song. */
  patternRows?: number;
  /** Bar the track's first clip starts on, for a staggered intro. */
  startBar?: number;
  /**
   * Open this track's pattern as a step grid rather than a piano roll.
   *
   * A drum track that opens on a keyboard asks a beginner to know which pitch a
   * kick "is" before they can place one, which is the wrong first question.
   */
  drums?: boolean;
}

const ROWS_PER_BAR = 16;

/**
 * Build a song from a track list, giving each track one empty looping clip.
 *
 * An empty clip rather than no clip: an empty *track* offers nowhere to draw,
 * while an empty clip opens straight into the piano roll.
 */
function fromSpecs(
  name: string,
  lengthBars: number,
  specs: TrackSpec[],
  sections: { bar: number; name: string; color: string }[] = [],
): Song {
  const tracks: Track[] = [];
  const patterns: Record<string, Pattern> = {};
  const instruments: Record<string, Instrument> = {};

  specs.forEach((spec, index) => {
    const instrument = defaultInstrumentFor(spec.chip);
    instruments[instrument.id] = instrument;

    const pattern = createPattern({
      name: spec.name,
      lengthRows: spec.patternRows ?? DEFAULT_PATTERN_ROWS,
      editorMode: spec.drums ? "drums" : "piano",
    });
    patterns[pattern.id] = pattern;

    const clip = createClip(pattern.id, { startRow: (spec.startBar ?? 0) * ROWS_PER_BAR });
    tracks.push(createTrack(spec.chip, index, { name: spec.name, clips: [clip] }));
  });

  return createSong(name, {
    lengthBars,
    tracks,
    patterns,
    instruments,
    sections: sections.map((section, index) => ({
      id: `section-${index}`,
      startRow: section.bar * ROWS_PER_BAR,
      name: section.name,
      color: section.color,
    })),
  });
}

export const SONG_TEMPLATES: SongTemplate[] = [
  {
    id: "blank",
    name: "Blank",
    description: "No tracks. Start from nothing and add what you want.",
    summary: "Empty",
    build: (name) => createSong(name),
  },
  {
    id: "simple-loop",
    name: "Simple loop",
    description: "One AY track over eight bars. The smallest thing that is still a song.",
    summary: "1 track · 8 bars",
    build: (name) => fromSpecs(name, 8, [{ chip: "ay", name: "Lead" }]),
  },
  {
    id: "beat-and-bass",
    name: "Beat and bass",
    description: "Drums and a bass line on separate AY tracks, so each has its own three voices.",
    summary: "2 tracks · 16 bars",
    build: (name) =>
      fromSpecs(name, 16, [
        { chip: "ay", name: "Drums", drums: true },
        { chip: "ay", name: "Bass" },
      ]),
  },
  {
    id: "full-band",
    name: "Full band",
    description:
      "Drums, bass and a lead on AY with a SID pad underneath, laid out as intro, verse, chorus and outro.",
    summary: "4 tracks · 32 bars · sections",
    build: (name) =>
      fromSpecs(
        name,
        32,
        [
          { chip: "ay", name: "Drums", startBar: 4, drums: true },
          { chip: "ay", name: "Bass", startBar: 2 },
          { chip: "ay", name: "Lead", patternRows: 32, startBar: 8 },
          { chip: "sid", name: "Pad", patternRows: 64 },
        ],
        [
          { bar: 0, name: "Intro", color: "#00f5ff" },
          { bar: 8, name: "Verse", color: "#9d4edd" },
          { bar: 16, name: "Chorus", color: "#ff2a6d" },
          { bar: 24, name: "Outro", color: "#ffb800" },
        ],
      ),
  },
  {
    id: "chip-duel",
    name: "Chip duel",
    description: "One AY track and one SID track side by side, to hear the difference between them.",
    summary: "2 tracks · 16 bars",
    build: (name) =>
      fromSpecs(name, 16, [
        { chip: "ay", name: "AY" },
        { chip: "sid", name: "SID" },
      ]),
  },
];

export function findTemplate(id: string): SongTemplate | undefined {
  return SONG_TEMPLATES.find((template) => template.id === id);
}
