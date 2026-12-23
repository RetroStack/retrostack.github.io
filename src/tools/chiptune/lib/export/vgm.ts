/**
 * VGM export.
 *
 * A VGM file is a log of chip register writes with waits between them, played
 * back by re-emulating the chip — so unlike WAV it stays exact, and unlike MIDI
 * it keeps the sound. It is the format chiptune archives and hardware players
 * actually use.
 *
 * **VGM cannot represent a SID.** The chip list in VGM 1.71 runs SN76489
 * through GA20 and contains no 6581 or 8580; C64 music ships as PSID/RSID
 * instead, which embeds a 6502 player program rather than a register log. So
 * VGM export here covers AY tracks and says plainly which tracks it left out,
 * rather than writing a file that quietly contains half a song. `sidDump.ts` is
 * the companion for the rest.
 *
 * VGM also allows at most **two** of any one chip, so a third AY track is left
 * out for the same reason, and both AY chips share one clock field — a second
 * track on a different clock would play at the wrong pitch, so it is left out
 * too rather than transposed without saying so.
 *
 * Reference: the VGM file format specification, version 1.71 (vgmrips), header
 * fields `0x34` data offset, `0x74` AY8910 clock, `0x78` AY8910 chip type, and
 * command `0xA0` AY8910 write.
 *
 * @module tools/chiptune/lib/export/vgm
 */

import type { LoggedTrack, SongRegisterLog } from "@/tools/chiptune/lib/export/registerLog";
import { dropRedundantWrites } from "@/tools/chiptune/lib/export/registerLog";

export const VGM_FILE_EXTENSION = "vgm";
export const VGM_MIME = "application/octet-stream";

/** 1.51 in the packed BCD the header uses. */
export const VGM_VERSION = 0x0000_0151;

/** Waits are always counted in 44.1 kHz samples, whatever the song's rate. */
const VGM_SAMPLE_RATE = 44100;

/**
 * Where the register data begins.
 *
 * The 1.51 header is defined through `0x7b`, so the data starts at the next
 * boundary and the `0x34` field holds the difference from its own position.
 */
const DATA_OFFSET = 0x80;

/** VGM's cap on how many of one chip a file may contain. */
export const MAX_VGM_CHIPS = 2;

/**
 * Chip-type byte at `0x78`, which tells a player which volume table to use.
 *
 * The two parts differ audibly — a 16-entry table against a 32-entry one — so
 * getting this byte wrong means a correct register log that plays back with the
 * wrong dynamics.
 */
const CHIP_TYPE: Record<string, number> = { "ay-3-8910": 0x00, ym2149: 0x10 };

export interface ExcludedTrack {
  track: LoggedTrack;
  reason: string;
}

export interface VgmCoverage {
  included: LoggedTrack[];
  excluded: ExcludedTrack[];
}

export interface VgmMetadata {
  title: string;
  author: string;
  notes?: string;
}

export interface VgmResult extends VgmCoverage {
  bytes: Uint8Array;
}

/**
 * Decide which tracks a VGM can carry, without encoding anything.
 *
 * Separate from `encodeVgm` so the export page can state the limitation before
 * someone picks the format rather than after they have downloaded a file with
 * their bassline missing.
 */
export function vgmCoverage(log: SongRegisterLog): VgmCoverage {
  const included: LoggedTrack[] = [];
  const excluded: ExcludedTrack[] = [];

  for (const track of log.tracks) {
    if (track.chip !== "ay") {
      excluded.push({
        track,
        reason: "VGM has no SID chip. Use the SID register dump for this track.",
      });
      continue;
    }

    if (included.length >= MAX_VGM_CHIPS) {
      excluded.push({ track, reason: `VGM allows at most ${MAX_VGM_CHIPS} AY chips in one file.` });
      continue;
    }

    const first = included[0];
    if (first && first.clockHz !== track.clockHz) {
      excluded.push({
        track,
        reason: `Both AY chips share one clock field, and this track runs at ${track.clockHz} Hz rather than ${first.clockHz} Hz.`,
      });
      continue;
    }

    // The chip-type byte is one for the file as well. A second track of the
    // other kind was written under the first's, to play with the wrong
    // chip's levels, and nothing said so.
    if (first && first.variant !== track.variant) {
      excluded.push({
        track,
        reason: `Both AY chips share one chip type, and this track is ${chipName(track.variant)} where the first is ${chipName(first.variant)}.`,
      });
      continue;
    }

    included.push(track);
  }

  return { included, excluded };
}

/** A chip variant as it is written, with its article: "an AY-3-8910", "a YM2149". */
function chipName(variant: string): string {
  const name = variant.toUpperCase();
  return `${/^[AEIOU]/.test(name) ? "an" : "a"} ${name}`;
}

/** A growable byte buffer with the little-endian writes the header needs. */
class ByteWriter {
  private bytes: number[] = [];

  get length(): number {
    return this.bytes.length;
  }

  u8(value: number): void {
    this.bytes.push(value & 0xff);
  }

  u32(value: number): void {
    this.bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
  }

  ascii(text: string): void {
    for (const character of text) this.bytes.push(character.charCodeAt(0) & 0xff);
  }

  /** UTF-16LE with a terminating null, which is how GD3 stores every string. */
  utf16(text: string): void {
    for (let index = 0; index < text.length; index += 1) {
      const unit = text.charCodeAt(index);
      this.bytes.push(unit & 0xff, (unit >> 8) & 0xff);
    }
    this.bytes.push(0, 0);
  }

  padTo(offset: number): void {
    while (this.bytes.length < offset) this.bytes.push(0);
  }

  writeU32At(offset: number, value: number): void {
    this.bytes[offset] = value & 0xff;
    this.bytes[offset + 1] = (value >>> 8) & 0xff;
    this.bytes[offset + 2] = (value >>> 16) & 0xff;
    this.bytes[offset + 3] = (value >>> 24) & 0xff;
  }

  toUint8Array(): Uint8Array {
    return Uint8Array.from(this.bytes);
  }
}

/**
 * The shortest command for a wait of this many samples.
 *
 * `0x63` and `0x62` are single bytes for the two rates almost every song uses,
 * which matters: one byte per frame against three is most of a file's size.
 */
function writeWait(writer: ByteWriter, samples: number): void {
  let remaining = Math.max(0, Math.round(samples));

  if (remaining === 882) {
    writer.u8(0x63); // One 50 Hz frame.
    return;
  }
  if (remaining === 735) {
    writer.u8(0x62); // One 60 Hz frame.
    return;
  }

  // `0x61` carries a 16-bit count, so a longer wait becomes several commands.
  while (remaining > 0) {
    const step = Math.min(0xffff, remaining);
    writer.u8(0x61);
    writer.u8(step & 0xff);
    writer.u8((step >> 8) & 0xff);
    remaining -= step;
  }
}

/** The GD3 tag, which is what makes a player show a title instead of a filename. */
function writeGd3(writer: ByteWriter, metadata: VgmMetadata): void {
  const strings = new ByteWriter();
  strings.utf16(metadata.title); // Track name, English.
  strings.utf16(""); // Track name, original language.
  strings.utf16(""); // Game name.
  strings.utf16("");
  strings.utf16("Chiptune Studio"); // System.
  strings.utf16("");
  strings.utf16(metadata.author); // Author.
  strings.utf16("");
  strings.utf16(""); // Release date.
  strings.utf16("RetroStack Chiptune Studio"); // Converter.
  strings.utf16(metadata.notes ?? "");

  const body = strings.toUint8Array();
  writer.ascii("Gd3 ");
  writer.u32(0x0000_0100);
  writer.u32(body.length);
  for (const byte of body) writer.u8(byte);
}

/**
 * Encode a register log as a VGM file.
 *
 * Redundant writes are dropped first: the drivers rewrite every register every
 * frame, and a file that re-sends an unchanged tone period fifty times a second
 * is several times larger for no difference in playback. (The envelope shape
 * is kept each time it is written: see `dropRedundantWrites`.)
 */
export function encodeVgm(log: SongRegisterLog, metadata: VgmMetadata): VgmResult {
  const coverage = vgmCoverage(log);
  const trimmed = dropRedundantWrites(log);

  // Track index in the song → chip index in the file, so the second AY's writes
  // get the high bit that addresses it.
  const chipOf = new Map<number, number>();
  coverage.included.forEach((track, chipIndex) => {
    const songIndex = log.tracks.findIndex((entry) => entry.trackId === track.trackId);
    chipOf.set(songIndex, chipIndex);
  });

  const samplesPerFrame = VGM_SAMPLE_RATE / Math.max(1, log.frameRate);

  const writer = new ByteWriter();
  writer.padTo(DATA_OFFSET);

  let totalSamples = 0;
  for (const frame of trimmed.frames) {
    for (const write of frame) {
      const chipIndex = chipOf.get(write.trackIndex);
      if (chipIndex === undefined) continue;
      writer.u8(0xa0);
      writer.u8((write.register & 0x7f) | (chipIndex === 1 ? 0x80 : 0));
      writer.u8(write.value & 0xff);
    }
    writeWait(writer, samplesPerFrame);
    totalSamples += Math.round(samplesPerFrame);
  }

  writer.u8(0x66); // End of sound data.

  const gd3Offset = writer.length;
  writeGd3(writer, metadata);

  // Header fields, now that every offset is known.
  const first = coverage.included[0];
  const clock = first?.clockHz ?? 0;
  const dualChip = coverage.included.length > 1 ? 0x4000_0000 : 0;

  writer.writeU32At(0x00, 0x206d_6756); // "Vgm " little-endian.
  writer.writeU32At(0x04, writer.length - 4); // EOF offset, relative to 0x04.
  writer.writeU32At(0x08, VGM_VERSION);
  writer.writeU32At(0x14, gd3Offset - 0x14);
  writer.writeU32At(0x18, totalSamples);
  writer.writeU32At(0x24, log.frameRate);
  writer.writeU32At(0x34, DATA_OFFSET - 0x34);
  writer.writeU32At(0x74, clock === 0 ? 0 : clock | dualChip);
  writer.writeU32At(0x78, first ? (CHIP_TYPE[first.variant] ?? 0x00) : 0);

  return { bytes: writer.toUint8Array(), ...coverage };
}
