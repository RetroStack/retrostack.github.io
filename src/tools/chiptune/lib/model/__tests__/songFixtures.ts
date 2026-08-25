/**
 * Song fixtures that actually make sound.
 *
 * The model fixtures build structurally valid songs; these add real instruments,
 * chip configuration and notes, so the renderer has something to play.
 */

import type { Song, Track } from "@/tools/chiptune/lib/types";
import { AY_CLOCKS } from "@/tools/chiptune/lib/audio/chips/ay";
import { SID_CLOCKS } from "@/tools/chiptune/lib/audio/chips/sid";
import { AY_PRESETS, SID_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import { makeClip, makeNote, makePattern, makeSong, makeTrack } from "./fixtures";

/**
 * An AY track in mono.
 *
 * Mono rather than ABC on purpose: voice allocation keeps a monophonic line on
 * one voice, and in ABC mode voice 0 is hard left — so a simple melody would
 * play entirely in one ear. Authentic to a Spectrum 128, surprising as a default.
 */
export function ayTrack(overrides: Partial<Track> = {}): Track {
  return makeTrack({
    chip: "ay",
    chipConfig: { kind: "ay", variant: "ay-3-8910", clockHz: AY_CLOCKS.zxSpectrum, stereoMode: "mono" },
    ...overrides,
  });
}

export function sidTrack(overrides: Partial<Track> = {}): Track {
  return makeTrack({
    chip: "sid",
    chipConfig: {
      kind: "sid",
      model: "6581",
      clockHz: SID_CLOCKS.pal,
      filterCharacter: "6581-average",
      filter: { cutoff: 1400, resonance: 5, lowpass: true, bandpass: false, highpass: false },
      volume: 15,
    },
    ...overrides,
  });
}

/**
 * A short, audible song: one AY track playing a four-note phrase.
 *
 * Deliberately tiny so tests that render it stay fast.
 */
export function audibleSong(options: { loopMode?: "once" | "untilNext"; lengthBars?: number } = {}): Song {
  const instrument = AY_PRESETS[0];
  const pattern = makePattern({
    lengthRows: 8,
    notes: [
      makeNote({ id: "n1", startRow: 0, lengthRows: 2, pitch: 60 }),
      makeNote({ id: "n2", startRow: 2, lengthRows: 2, pitch: 64 }),
      makeNote({ id: "n3", startRow: 4, lengthRows: 2, pitch: 67 }),
      makeNote({ id: "n4", startRow: 6, lengthRows: 2, pitch: 72 }),
    ].map((note) => ({ ...note, instrumentId: instrument.id })),
  });

  const track = ayTrack({
    clips: [makeClip(pattern.id, { startRow: 0, loopMode: options.loopMode ?? "once", repeats: 1 })],
  });

  return makeSong({
    tempo: { bpm: 240, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
    lengthBars: options.lengthBars ?? 0,
    tracks: [track],
    patterns: { [pattern.id]: pattern },
    instruments: { [instrument.id]: instrument },
  });
}

/** Two tracks, one per chip, playing together. */
export function twoChipSong(): Song {
  const ayInstrument = AY_PRESETS[0];
  const sidInstrument = SID_PRESETS[1];

  const leadPattern = makePattern({
    lengthRows: 8,
    notes: [
      makeNote({ id: "l1", startRow: 0, lengthRows: 4, pitch: 72, instrumentId: ayInstrument.id }),
      makeNote({ id: "l2", startRow: 4, lengthRows: 4, pitch: 76, instrumentId: ayInstrument.id }),
    ],
  });
  const bassPattern = makePattern({
    lengthRows: 8,
    notes: [
      makeNote({ id: "b1", startRow: 0, lengthRows: 8, pitch: 36, instrumentId: sidInstrument.id }),
    ],
  });

  return makeSong({
    tempo: { bpm: 240, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 },
    tracks: [
      ayTrack({ id: "lead", clips: [makeClip(leadPattern.id, { startRow: 0 })] }),
      sidTrack({ id: "bass", clips: [makeClip(bassPattern.id, { startRow: 0 })] }),
    ],
    patterns: { [leadPattern.id]: leadPattern, [bassPattern.id]: bassPattern },
    instruments: { [ayInstrument.id]: ayInstrument, [sidInstrument.id]: sidInstrument },
  });
}
