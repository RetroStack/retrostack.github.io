/**
 * Which instrument the editor draws with.
 *
 * ## Why it is not simply "the one the user picked"
 *
 * The editor has no explicit "current instrument" the way a paint program has a
 * current colour. A pattern's notes name their own instruments, so the sensible
 * answer for an existing clip is "whatever this clip is already made of" — open
 * a bass line and the next note should be that bass, without anyone selecting
 * anything.
 *
 * That worked, and it hid a hole. Reading the answer off `notes[0]` means an
 * empty pattern has no answer, so choosing a preset there was discarded: the
 * instrument was copied into the song, history recorded "Chose Bell", the
 * document went dirty — and the header still read "Square Lead", the next note
 * was saved with the old instrument, and Bell went into the file as an orphan
 * nothing referenced.
 *
 * So an explicit choice is remembered, and it wins. It is scoped to the pattern
 * it was made on: switching to another clip should show what *that* clip is made
 * of, not what was picked while looking at a different one.
 */

import type { Instrument, Song, Track } from "@/tools/chiptune/lib/types";

/** A preset the user picked, and the pattern they picked it for. */
export interface InstrumentChoice {
  /** Null when the choice was made with no clip open. */
  patternId: string | null;
  instrumentId: string;
}

export interface ResolveDefaultInstrumentParams {
  song: Song | null | undefined;
  /** The pattern being edited, if any. */
  pattern: { id: string; notes: ReadonlyArray<{ instrumentId: string }> } | null | undefined;
  /** The track the pattern sits on — its chip decides what can be used. */
  track: Pick<Track, "chip"> | null | undefined;
  choice: InstrumentChoice | null;
}

/**
 * The instrument a new note should be given, or null if there is nothing usable.
 *
 * In order: an explicit choice made for this pattern, then whatever the pattern
 * already uses, then the first instrument that suits the track's chip.
 */
export function resolveDefaultInstrument({
  song,
  pattern,
  track,
  choice,
}: ResolveDefaultInstrumentParams): string | null {
  // An explicit choice wins, but only for the pattern it was made on and only
  // while it still suits the chip — switching tracks must not carry an AY
  // instrument onto a SID voice.
  if (choice && choice.patternId === (pattern?.id ?? null)) {
    const chosen = song?.instruments[choice.instrumentId];
    if (chosen && (!track || chosen.chip === track.chip)) return chosen.id;
  }

  const existing = pattern?.notes[0]?.instrumentId;
  if (existing && song?.instruments[existing]) return existing;

  if (!song || !track) return null;
  const match: Instrument | undefined = Object.values(song.instruments).find(
    (instrument) => instrument.chip === track.chip,
  );
  return match?.id ?? null;
}
