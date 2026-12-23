/**
 * Assigning notes to chip voices.
 *
 * Both chips have three voices, and a beginner will absolutely draw a four-note
 * chord. Silently eating the fourth note is the worst possible response: the
 * editor would show something the user never hears, with no explanation.
 *
 * So allocation is explicit and its failures are reported. Notes that cannot fit
 * come back in `dropped`, the piano roll hatches them in red, and they appear in
 * the Issues panel with a row to jump to.
 *
 * Pure and deterministic: this module ships inside the render worker, and the
 * same pattern must allocate identically in playback and in export.
 */

import type { Note, NoteId } from "@/tools/chiptune/lib/types";
import { VOICES_PER_CHIP } from "@/tools/chiptune/lib/types";

export type VoiceIndex = number;

export interface VoiceAllocation {
  /** Voice index per note that was placed. */
  assignment: Map<NoteId, VoiceIndex>;
  /** Notes that had no voice available, in the order they were considered. */
  dropped: NoteId[];
}

/** Exclusive end row of a note, treating a non-positive length as one row. */
export function noteEndRow(note: Note): number {
  return note.startRow + Math.max(1, note.lengthRows);
}

/**
 * Deterministic ordering: start row, then pitch, then id.
 *
 * Sorting by start row alone is not enough — two notes starting together would
 * otherwise take voices in whatever order the array happened to hold them, and
 * the render would differ between a freshly edited song and the same song
 * re-loaded from storage.
 */
function compareNotes(a: Note, b: Note): number {
  return a.startRow - b.startRow || a.pitch - b.pitch || a.id.localeCompare(b.id);
}

/**
 * Assign every note in a pattern to a chip voice.
 *
 * Notes pinned with `voiceLock` are placed first and keep their voice; if two
 * pinned notes want the same voice at the same time, the later one is dropped
 * rather than displacing an explicit choice.
 *
 * Everything else takes the **most recently freed** voice. That keeps a melodic
 * line on one voice instead of round-robining across the chip, which is how a
 * tracker channel behaves, and it matters twice over here: the piano roll colours
 * notes by voice, so a line that hopped between three colours would read as a
 * bug, and on a SID an untouched voice stays clear for ring-mod and hard-sync
 * pairing. The cost is that a dense line retriggers a voice before its release
 * has finished — which is exactly what the hardware does too.
 *
 * There is no stealing from a still-sounding note. Cutting one note short to
 * start another is harder to explain than simply reporting that the chord did
 * not fit.
 */
export function allocateVoices(notes: readonly Note[], voiceCount: number = VOICES_PER_CHIP): VoiceAllocation {
  const assignment = new Map<NoteId, VoiceIndex>();
  const dropped: NoteId[] = [];

  if (voiceCount <= 0) {
    return { assignment, dropped: [...notes].sort(compareNotes).map((note) => note.id) };
  }

  const ordered = [...notes].sort(compareNotes);
  const locked = ordered.filter((note) => note.voiceLock !== undefined && note.voiceLock < voiceCount);
  const free = ordered.filter((note) => note.voiceLock === undefined || note.voiceLock >= voiceCount);

  // The rows each voice is pinned for, in order: `[start, end)` of every
  // pinned note that got its voice.
  const pinned: Array<Array<[start: number, end: number]>> = Array.from({ length: voiceCount }, () => []);
  for (const note of locked) {
    const voice = note.voiceLock as VoiceIndex;
    const last = pinned[voice].at(-1);
    if (last && last[1] > note.startRow) {
      dropped.push(note.id);
      continue;
    }
    assignment.set(note.id, voice);
    pinned[voice].push([note.startRow, noteEndRow(note)]);
  }

  /*
   * Row at which each voice last became available: the end of the last note
   * on it that is over, pinned or not. Starts at -Infinity so every voice is
   * free before the first note.
   *
   * A pinned note holds its voice for its own rows and no others. The voice
   * used to count as busy until the end of the last note pinned to it, from
   * the first row on, and a track is allocated whole: one pin far into a song
   * took its voice from every unpinned note before it.
   */
  const freeAtRow = new Array<number>(voiceCount).fill(Number.NEGATIVE_INFINITY);
  // The first pin on each voice that is not yet over. Notes come in row order, so it only moves forward.
  const nextPin = new Array<number>(voiceCount).fill(0);

  for (const note of free) {
    let chosen = -1;
    for (let voice = 0; voice < voiceCount; voice++) {
      while (nextPin[voice] < pinned[voice].length && pinned[voice][nextPin[voice]][1] <= note.startRow) {
        freeAtRow[voice] = Math.max(freeAtRow[voice], pinned[voice][nextPin[voice]][1]);
        nextPin[voice]++;
      }
      if (freeAtRow[voice] > note.startRow) continue;
      // Not onto a voice whose next pin starts before this note is over: nothing is cut short.
      const pin = pinned[voice][nextPin[voice]];
      if (pin && pin[0] < noteEndRow(note)) continue;
      // Prefer the voice freed most recently, so a line stays put; ties — which
      // includes every never-used voice — break toward the lower index.
      if (chosen === -1 || freeAtRow[voice] > freeAtRow[chosen]) chosen = voice;
    }

    if (chosen === -1) {
      dropped.push(note.id);
      continue;
    }

    assignment.set(note.id, chosen);
    freeAtRow[chosen] = noteEndRow(note);
  }

  // Report drops in note order rather than locked-then-free order, so the Issues
  // panel reads down the pattern.
  const orderIndex = new Map(ordered.map((note, index) => [note.id, index]));
  dropped.sort((a, b) => (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0));

  return { assignment, dropped };
}

/** How many notes sound at a given row. Drives the voices meter. */
export function concurrencyAt(notes: readonly Note[], row: number): number {
  let count = 0;
  for (const note of notes) {
    if (row >= note.startRow && row < noteEndRow(note)) count++;
  }
  return count;
}

/**
 * Highest simultaneous note count anywhere in a set.
 *
 * Only note boundaries can raise the count, so checking each start row is
 * enough — no need to walk every row of the pattern.
 */
export function peakConcurrency(notes: readonly Note[]): number {
  let peak = 0;
  for (const note of notes) {
    peak = Math.max(peak, concurrencyAt(notes, note.startRow));
  }
  return peak;
}
