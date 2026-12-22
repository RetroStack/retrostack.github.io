/**
 * SID register dump.
 *
 * VGM has no 6581 or 8580 in its chip list, and the C64 formats that do —
 * PSID and RSID — embed a 6502 player program rather than a register log, which
 * this tool has no way to produce. So a SID track leaves as the register file
 * itself: one row per frame, one column per register, what the chip held at
 * the end of each frame.
 *
 * A row is the frame's last word on each register. A gate lowered and raised
 * again inside one frame - how a note starts its envelope again on a voice
 * that is still sounding - shows only as the raised gate.
 *
 * That is not a playback format, and it is not pretending to be one. It is what
 * you feed a SID emulator's register interface, diff against a real machine's
 * capture, or read to see what a filter sweep is actually doing. CSV because
 * every tool can open it and nothing has to guess at a layout.
 *
 * @module tools/chiptune/lib/export/sidDump
 */

import type { LoggedTrack, SongRegisterLog } from "@/tools/chiptune/lib/export/registerLog";

export const SID_DUMP_EXTENSION = "csv";
export const SID_DUMP_MIME = "text/csv";

/** `$D400`–`$D418`: three voices of seven registers, then the filter and volume. */
export const SID_REGISTER_COUNT = 25;

export interface SidDumpResult {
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

/** Which tracks a dump can be taken from. */
export function sidTracks(log: SongRegisterLog): LoggedTrack[] {
  return log.tracks.filter((track) => track.chip === "sid");
}

/**
 * Dump one SID track's registers, one row per engine frame.
 *
 * Every register is written every row, not only the ones that changed: a dump
 * is a picture of the chip's state at each frame, and a reader should not have
 * to carry values forward themselves to know what was set.
 */
export function encodeSidDump(log: SongRegisterLog, trackId: string): SidDumpResult {
  const index = log.tracks.findIndex((entry) => entry.trackId === trackId);
  const track = log.tracks[index];
  if (!track) throw new Error("That track is not in this song.");
  if (track.chip !== "sid") throw new Error(`"${track.name}" is not a SID track.`);

  const registers = new Uint8Array(SID_REGISTER_COUNT);
  const lines: string[] = [
    `# ${track.name} — MOS ${track.variant}, ${track.clockHz} Hz, ${log.frameRate} frames per second`,
    ["frame", ...SID_REGISTER_NAMES].join(","),
  ];

  log.frames.forEach((frame, frameIndex) => {
    for (const write of frame) {
      if (write.trackIndex !== index) continue;
      if (write.register < SID_REGISTER_COUNT) registers[write.register] = write.value;
    }
    lines.push([frameIndex, ...registers].join(","));
  });

  return { csv: `${lines.join("\n")}\n`, track, frameCount: log.frames.length };
}
