/**
 * Register dump: a track as the registers its chip held, frame by frame.
 *
 * It is how a track leaves when a VGM cannot hold it. VGM has no 6581 or 8580
 * in its chip list, and the C64 formats that do — PSID and RSID — embed a 6502
 * player program rather than a register log, which this tool has no way to
 * produce. So a SID track leaves as the register file itself. An AY track
 * does too when the VGM has no room for it: a third AY chip, or one on
 * another clock or of the other kind than the file's first.
 *
 * One row per frame, one column per register, what the chip held at the end
 * of each frame. A row is the frame's last word on each register. A SID gate
 * lowered and raised again inside one frame - how a note starts its envelope
 * again on a voice that is still sounding - shows only as the raised gate.
 * An AY's envelope starts again on any write to its shape register, which
 * the shape it holds cannot show, so an AY dump has a column that says in
 * which frames it was written.
 *
 * The first line names the track. It is a comment, and the only text in the
 * file that is not the dump's own: see `nameInComment`.
 *
 * That is not a playback format, and it is not pretending to be one. It is what
 * you feed an emulator's register interface, diff against a real machine's
 * capture, or read to see what a filter sweep is actually doing. CSV because
 * every tool can open it and nothing has to guess at a layout.
 *
 * @module tools/chiptune/lib/export/registerDump
 */

import type { LoggedTrack, SongRegisterLog } from "@/tools/chiptune/lib/export/registerLog";
import type { ChipKind } from "@/tools/chiptune/lib/types";

export const REGISTER_DUMP_EXTENSION = "csv";
export const REGISTER_DUMP_MIME = "text/csv";

/** What a dump's file name ends in, so the two chips' dumps of one song are told apart. */
export const REGISTER_DUMP_SUFFIX: Record<ChipKind, string> = { ay: "-ay", sid: "-sid" };

/** `$D400`–`$D418`: three voices of seven registers, then the filter and volume. */
export const SID_REGISTER_COUNT = 25;

export interface RegisterDumpResult {
  csv: string;
  track: LoggedTrack;
  frameCount: number;
}

/**
 * Register names in the order they appear, so a column header says what it is.
 *
 * A dump whose columns are numbered 0–24 is a dump you have to keep the
 * datasheet open to read.
 */
export const SID_REGISTER_NAMES: string[] = [
  ...[1, 2, 3].flatMap((voice) => [
    `v${voice}_freq_lo`,
    `v${voice}_freq_hi`,
    `v${voice}_pw_lo`,
    `v${voice}_pw_hi`,
    `v${voice}_control`,
    `v${voice}_attack_decay`,
    `v${voice}_sustain_release`,
  ]),
  "fc_lo",
  "fc_hi",
  "res_filt",
  "mode_vol",
];

/** R0–R13 of an AY-3-8910 or a YM2149: three tone periods, the noise, the mixer, three levels and the envelope. */
export const AY_REGISTER_NAMES: string[] = [
  ...["a", "b", "c"].flatMap((channel) => [`${channel}_period_lo`, `${channel}_period_hi`]),
  "noise_period",
  "mixer",
  "a_level",
  "b_level",
  "c_level",
  "env_period_lo",
  "env_period_hi",
  "env_shape",
];

/** R13 of an AY: a write to it starts the envelope again, whatever is written. */
const AY_ENVELOPE_SHAPE = 13;

/**
 * A track's name as the dump's first line carries it: on that line, and in
 * its first cell.
 *
 * The name is the song file's, and a song file comes from anywhere. A line
 * break in it would start a row of its own, and a comma, a semicolon or a tab
 * a cell of its own, which a spreadsheet reads as a formula where it begins
 * with one. Each run of them, and of quotes and control characters, becomes a
 * space, so the name stays inside the cell that begins with `#`.
 */
function nameInComment(name: string): string {
  return name
    .replace(/[\p{Cc}\u2028\u2029,;"]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The line that says what chip the registers are for: its kind and clock decide how they sound. */
function chipLine(track: LoggedTrack): string {
  return track.chip === "sid" ? `MOS ${track.variant}` : track.variant.toUpperCase();
}

/**
 * Dump one track's registers, one row per engine frame.
 *
 * Every register is written every row, not only the ones that changed: a dump
 * is a picture of the chip's state at each frame, and a reader should not have
 * to carry values forward themselves to know what was set.
 */
export function encodeRegisterDump(log: SongRegisterLog, trackId: string): RegisterDumpResult {
  const index = log.tracks.findIndex((entry) => entry.trackId === trackId);
  const track = log.tracks[index];
  if (!track) throw new Error("That track is not in this song.");

  const isAy = track.chip === "ay";
  const names = isAy ? AY_REGISTER_NAMES : SID_REGISTER_NAMES;
  const registers = new Uint8Array(names.length);
  const lines: string[] = [
    `# ${[nameInComment(track.name), "—"].filter(Boolean).join(" ")} ${chipLine(track)}, ${track.clockHz} Hz, ${log.frameRate} frames per second`,
    ["frame", ...names, ...(isAy ? ["env_struck"] : [])].join(","),
  ];

  log.frames.forEach((frame, frameIndex) => {
    let struck = 0;
    for (const write of frame) {
      if (write.trackIndex !== index || write.register >= names.length) continue;
      registers[write.register] = write.value;
      if (isAy && write.register === AY_ENVELOPE_SHAPE) struck = 1;
    }
    lines.push([frameIndex, ...registers, ...(isAy ? [struck] : [])].join(","));
  });

  return { csv: `${lines.join("\n")}\n`, track, frameCount: log.frames.length };
}
