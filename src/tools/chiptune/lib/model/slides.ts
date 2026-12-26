/**
 * What a note's slide lands on in its pattern: the note that follows on its
 * voice. The pattern's toolbar makes a slide by this, and the roll draws it.
 *
 * Playback finds the same note over the whole track (`resolveSlides` in the
 * sequencer); this is the pattern's own view of it, where a pattern comes
 * round to its start.
 *
 * @module tools/chiptune/lib/model/slides
 */

import { allocateVoices } from "@/tools/chiptune/lib/model/voiceAllocator";
import type { Note } from "@/tools/chiptune/lib/types";

/** The note each note is followed by on its voice: the next to start, or the voice's first when it is the last. */
function followingOnVoice(notes: readonly Note[]): Map<string, Note> {
  const { assignment } = allocateVoices(notes);
  const voices = new Map<number, Note[]>();
  for (const note of [...notes].sort((a, b) => a.startRow - b.startRow)) {
    const voice = assignment.get(note.id);
    if (voice !== undefined) voices.set(voice, [...(voices.get(voice) ?? []), note]);
  }
  const following = new Map<string, Note>();
  for (const line of voices.values()) {
    if (line.length < 2) continue;
    line.forEach((note, index) => following.set(note.id, line[(index + 1) % line.length]));
  }
  return following;
}

/** For each of the given notes that has another pitch to slide into, how far that is in semitones. */
export function slidesToNext(notes: readonly Note[], noteIds: ReadonlySet<string>): Map<string, number> {
  const following = followingOnVoice(notes);
  const slides = new Map<string, number>();
  for (const note of notes) {
    const next = noteIds.has(note.id) ? following.get(note.id) : undefined;
    if (next && next.pitch !== note.pitch) slides.set(note.id, next.pitch - note.pitch);
  }
  return slides;
}

/** For each note with a slide, how far it glides: to where the note after it is now, or by what is stored where none is. */
export function slideIntervals(notes: readonly Note[]): Map<string, number> {
  const slid = notes.filter((note) => note.slideToNextSemitones);
  if (slid.length === 0) return new Map();
  const landing = slidesToNext(notes, new Set(slid.map((note) => note.id)));
  const following = followingOnVoice(notes);
  const intervals = new Map<string, number>();
  for (const note of slid) {
    // Followed by its own pitch, there is nothing to glide.
    const interval = following.has(note.id) ? landing.get(note.id) : note.slideToNextSemitones;
    if (interval) intervals.set(note.id, interval);
  }
  return intervals;
}

/**
 * The slide of the selected notes: on where every one of them slides, and
 * possible where one of them has another pitch to slide into. Null where none
 * of the pattern's notes is selected.
 */
export function selectionSlide(notes: readonly Note[], selected: ReadonlySet<string>): { on: boolean; possible: boolean } | null {
  const chosen = notes.filter((note) => selected.has(note.id));
  if (chosen.length === 0) return null;
  return { on: chosen.every((note) => Boolean(note.slideToNextSemitones)), possible: slidesToNext(notes, selected).size > 0 };
}
