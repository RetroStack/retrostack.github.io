/**
 * A Standard MIDI File written by hand, for the tests of the reader and of
 * the pages that take one.
 */
import { writeVarLength } from "@/tools/chiptune/lib/export/midi";

export const ascii = (text: string) => Array.from(text, (character) => character.charCodeAt(0));
const u32 = (value: number) => [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
export const chunk = (id: string, body: number[]) => [...ascii(id), ...u32(body.length), ...body];

/** An event: how long after the one before it, then its bytes. */
export const at = (delta: number, ...bytes: number[]) => [...writeVarLength(delta), ...bytes];
const END = at(0, 0xff, 0x2f, 0x00);
export const on = (delta: number, pitch: number, channel = 0, velocity = 100) => at(delta, 0x90 | channel, pitch, velocity);
export const off = (delta: number, pitch: number, channel = 0) => at(delta, 0x80 | channel, pitch, 0x40);
export const tempo = (delta: number, bpm: number) => {
  const micros = Math.round(60_000_000 / bpm);
  return at(delta, 0xff, 0x51, 0x03, (micros >> 16) & 0xff, (micros >> 8) & 0xff, micros & 0xff);
};
export const signature = (numerator: number, power: number) => at(0, 0xff, 0x58, 0x04, numerator, power, 24, 8);
export const named = (name: string) => at(0, 0xff, 0x03, name.length, ...ascii(name));

/** A file of these tracks, each a list of events without its end. Ninety-six ticks to the beat unless said. */
export function smf(tracks: number[][][], { format = 1, division = 96 }: { format?: number; division?: number } = {}): Uint8Array {
  const header = chunk("MThd", [0, format, 0, tracks.length, (division >> 8) & 0xff, division & 0xff]);
  return Uint8Array.from([...header, ...tracks.flatMap((events) => chunk("MTrk", [...events.flat(), ...END]))]);
}

/** A note of a length, then nothing until the next beat: quarter notes, by default. */
export const beat = (pitch: number, ticks = 96, channel = 0) => [on(0, pitch, channel), off(ticks, pitch, channel)];

/** A four-note chord for a beat: one more than a chip plays at once. */
export const chordOfFour = () => [on(0, 60), on(0, 64), on(0, 67), on(0, 72), off(96, 60), off(0, 64), off(0, 67), off(0, 72)];
