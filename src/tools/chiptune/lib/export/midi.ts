/**
 * Standard MIDI File export.
 *
 * MIDI carries notes, not sound: none of the chip character survives, so this
 * is the format for taking a song somewhere else and re-voicing it, not for
 * sharing how it sounds. What it does carry is the arrangement fully resolved —
 * every clip repeat expanded onto one timeline — which is exactly the part that
 * is tedious to rebuild by hand.
 *
 * Format 1 (one conductor track plus one track per part) rather than format 0,
 * because a DAW opening a format 0 file drops everything onto a single track
 * and the separation into parts is the point.
 *
 * Reference: MIDI 1.0 Detailed Specification, "Standard MIDI Files 1.0"
 * (MMA RP-001) — chunk layout, variable-length quantities and the meta events
 * used here.
 *
 * @module tools/chiptune/lib/export/midi
 */

import { sequenceSong, type SequencedNote } from "@/tools/chiptune/lib/audio/sequencer";
import { clampMidi } from "@/tools/chiptune/lib/theory/pitch";
import { rowToTick } from "@/tools/chiptune/lib/model/position";
import type { InstrumentCategory, Song, Track } from "@/tools/chiptune/lib/types";

/**
 * Ticks per quarter note.
 *
 * 96 divides by 1, 2, 3, 4, 6, 8, 12 and 16, so with those `rowsPerBeat` every
 * row lands on a whole number of ticks. A song may have any number from 1 to
 * 16, and with the other eight (5, 7, 9, 10, 11, 13, 14, 15) a row falls
 * between ticks. Those are rounded, each from the start of the song and not
 * from the note before it: a note is at most half a tick from its place
 * (under 3 ms at 120 bpm), a beat is always exact, and nothing drifts.
 */
export const MIDI_PPQ = 96;

export const MIDI_FILE_EXTENSION = "mid";
export const MIDI_MIME = "audio/midi";

/** The GM drum channel, which a melodic part must not land on. */
const DRUM_CHANNEL = 9;

/**
 * General MIDI programs by chip and role.
 *
 * A guess either way — no GM patch sounds like an AY — but a synth-lead patch
 * for a lead and a synth-bass patch for a bass means the file opens sounding
 * roughly like the arrangement instead of like fifteen grand pianos.
 */
const GM_PROGRAMS: Record<InstrumentCategory, number> = {
  lead: 80, // Lead 1 (square)
  bass: 38, // Synth Bass 1
  pad: 89, // Pad 2 (warm)
  drum: 118, // Synth Drum
  fx: 96, // FX 1 (rain)
};

/** Write a variable-length quantity, the encoding every delta time uses. */
export function writeVarLength(value: number): number[] {
  const clamped = Math.max(0, Math.floor(value));
  const bytes = [clamped & 0x7f];
  let remaining = clamped >> 7;
  while (remaining > 0) {
    bytes.unshift((remaining & 0x7f) | 0x80);
    remaining >>= 7;
  }
  return bytes;
}

interface MidiEvent {
  tick: number;
  /**
   * Ordering within one tick. Note-offs run before note-ons so a repeated note
   * is retriggered rather than cancelled by its own predecessor's release.
   */
  order: number;
  bytes: number[];
}

/**
 * Which MIDI channel a track's notes go out on.
 *
 * Channel 10 (index 9) is reserved for drums in General MIDI, so a melodic part
 * landing there would play as percussion. Beyond fifteen tracks channels are
 * reused, which merges those parts' controller settings — a limitation of the
 * format rather than of the song, and one no chiptune arrangement is likely to
 * reach.
 */
export function channelForTrack(index: number): number {
  const slot = index % 15;
  return slot < DRUM_CHANNEL ? slot : slot + 1;
}

function textEvent(tick: number, type: number, text: string): MidiEvent {
  const bytes = Array.from(new TextEncoder().encode(text.slice(0, 127)));
  return { tick, order: 0, bytes: [0xff, type, ...writeVarLength(bytes.length), ...bytes] };
}

function chunk(id: string, body: number[]): number[] {
  const length = body.length;
  const header = [
    ...Array.from(id, (character) => character.charCodeAt(0)),
    (length >> 24) & 0xff,
    (length >> 16) & 0xff,
    (length >> 8) & 0xff,
    length & 0xff,
  ];
  // Joined, not spread: a body is as long as its part, and a long one must
  // never become a function's arguments.
  return header.concat(body);
}

/** Serialise events into a track chunk, converting absolute ticks to deltas. */
function trackChunk(events: MidiEvent[]): number[] {
  const sorted = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order);

  const body: number[] = [];
  let previousTick = 0;
  for (const event of sorted) {
    body.push(...writeVarLength(event.tick - previousTick), ...event.bytes);
    previousTick = event.tick;
  }
  body.push(0x00, 0xff, 0x2f, 0x00); // End of track.
  return chunk("MTrk", body);
}

/** The conductor track: name, tempo and time signature, which are song-wide. */
function conductorTrack(song: Song): number[] {
  const microsecondsPerBeat = Math.round(60_000_000 / Math.max(1, song.tempo.bpm));

  return trackChunk([
    textEvent(0, 0x03, song.metadata.name || "Untitled"),
    ...(song.metadata.author ? [textEvent(0, 0x02, `© ${song.metadata.author}`)] : []),
    {
      tick: 0,
      order: 1,
      bytes: [
        0xff,
        0x51,
        0x03,
        (microsecondsPerBeat >> 16) & 0xff,
        (microsecondsPerBeat >> 8) & 0xff,
        microsecondsPerBeat & 0xff,
      ],
    },
    {
      tick: 0,
      order: 2,
      // Denominator as a power of two: chiptune rows are subdivisions of a
      // quarter note, so the beat is always a quarter and `dd` is always 2.
      bytes: [0xff, 0x58, 0x04, Math.max(1, Math.min(255, song.tempo.beatsPerBar)), 2, 24, 8],
    },
  ]);
}

function dominantCategory(notes: readonly SequencedNote[]): InstrumentCategory {
  const counts = new Map<InstrumentCategory, number>();
  for (const note of notes) {
    counts.set(note.instrument.category, (counts.get(note.instrument.category) ?? 0) + 1);
  }

  let best: InstrumentCategory = "lead";
  let bestCount = -1;
  for (const [category, count] of counts) {
    if (count > bestCount) {
      best = category;
      bestCount = count;
    }
  }
  return best;
}

function partTrack(track: Track, notes: readonly SequencedNote[], channel: number, ticksPerRow: number, swing: number): number[] {
  const events: MidiEvent[] = [textEvent(0, 0x03, track.name)];

  events.push({ tick: 0, order: 1, bytes: [0xc0 | channel, GM_PROGRAMS[dominantCategory(notes)]] });
  events.push({ tick: 0, order: 2, bytes: [0xb0 | channel, 7, Math.round(track.volume * 127)] });
  events.push({ tick: 0, order: 3, bytes: [0xb0 | channel, 10, Math.round(((track.pan + 1) / 2) * 127)] });

  for (const note of notes) {
    const pitch = clampMidi(Math.round(note.pitch));
    const velocity = Math.max(1, Math.min(127, Math.round(note.velocity * 127)));
    // Where the song plays it: a note on every second row is late by the song's swing.
    const start = Math.round(rowToTick(note.startRow, ticksPerRow, swing));
    // A note-off at the same tick as its own note-on would be a zero-length
    // note, which many players simply drop.
    const end = Math.max(start + 1, Math.round(rowToTick(note.endRow, ticksPerRow, swing)));

    events.push({ tick: start, order: 5, bytes: [0x90 | channel, pitch, velocity] });
    events.push({ tick: end, order: 4, bytes: [0x80 | channel, pitch, 0x40] });
  }

  return trackChunk(events);
}

/**
 * Encode a song as a Standard MIDI File.
 *
 * Muted tracks are written out too. Dropping them would mean an arrangement
 * taken into a DAW arrives incomplete, and a mute is a mixing decision the
 * recipient can make again — the track's volume controller carries the intent.
 */
export function encodeMidi(song: Song): Uint8Array {
  const sequenced = sequenceSong(song);
  const ticksPerRow = MIDI_PPQ / Math.max(1, song.tempo.rowsPerBeat);
  const trackCount = 1 + song.tracks.length;

  const chunks: number[][] = [
    // Format 1, then the track count and the division, two bytes each.
    chunk("MThd", [0, 1, (trackCount >> 8) & 0xff, trackCount & 0xff, (MIDI_PPQ >> 8) & 0xff, MIDI_PPQ & 0xff]),
    conductorTrack(song),
  ];

  song.tracks.forEach((track, index) => {
    const notes = sequenced.tracks.find((entry) => entry.trackId === track.id)?.notes ?? [];
    chunks.push(partTrack(track, notes, channelForTrack(index), ticksPerRow, song.tempo.swing));
  });

  /*
   * Laid end to end into the file. Each part used to be spread into one
   * `push`, which makes every byte of it an argument: a part of some tens of
   * thousands of notes ran out of stack, and the export threw.
   */
  const bytes = new Uint8Array(chunks.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of chunks) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}
