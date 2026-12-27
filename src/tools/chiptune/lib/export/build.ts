/**
 * The files an export produces, built without saving them.
 *
 * The export page hands each file to the browser as a download; an agent can
 * take the bytes instead. Both build them here, so a file an agent receives is
 * byte for byte the one the page would have saved.
 *
 * @module tools/chiptune/lib/export/build
 */

import { encodeWavPcm, type WavBitDepth } from "@/core/lib/audio/wav";
import { encodeMidi, MIDI_FILE_EXTENSION, MIDI_MIME } from "@/tools/chiptune/lib/export/midi";
import { logSongRegisters } from "@/tools/chiptune/lib/export/registerLog";
import { renderSongInWorker, toFileName, toPartFileNames } from "@/tools/chiptune/lib/export/renderJob";
import { encodeRegisterDump, REGISTER_DUMP_EXTENSION, REGISTER_DUMP_MIME, REGISTER_DUMP_SUFFIX } from "@/tools/chiptune/lib/export/registerDump";
import { encodeVgm, VGM_FILE_EXTENSION, VGM_MIME, vgmCoverage } from "@/tools/chiptune/lib/export/vgm";
import type { EngineWorker } from "@/tools/chiptune/lib/playback/types";
import type { Song } from "@/tools/chiptune/lib/types";

/**
 * Files export at 44.1 kHz regardless of the playback device's rate.
 *
 * It is the rate every consumer of a WAV expects, and it keeps a file the same
 * size and length whichever machine produced it.
 */
export const EXPORT_SAMPLE_RATE = 44100;

/** The formats the Export page offers: one mix, one file per track, the notes, the register log. */
export const EXPORT_FORMATS = ["wav", "stems", "midi", "vgm"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export interface ExportFile {
  name: string;
  mime: string;
  bytes: Uint8Array;
}

/** The arrangement as a Standard MIDI File. */
export function buildMidiFile(song: Song): ExportFile {
  return { name: toFileName(song.metadata.name, MIDI_FILE_EXTENSION), mime: MIDI_MIME, bytes: encodeMidi(song) };
}

/**
 * The song as a VGM register log, plus a CSV dump for each track the VGM
 * cannot hold.
 *
 * A VGM holds up to two AY tracks of one clock and one kind, so it is left
 * out when there are none. A register dump is how every other track leaves:
 * a SID track always, and an AY track the VGM has no room for. `error` says
 * why there is nothing to export.
 */
export function buildVgmFiles(song: Song): { files: ExportFile[]; error?: string } {
  const log = logSongRegisters(song);
  const { included, excluded } = vgmCoverage(log);
  if (included.length === 0 && excluded.length === 0) return { files: [], error: "This song has no tracks to export." };

  const files: ExportFile[] = [];
  if (included.length > 0) {
    const { bytes } = encodeVgm(log, { title: song.metadata.name, author: song.metadata.author ?? "" });
    files.push({ name: toFileName(song.metadata.name, VGM_FILE_EXTENSION), mime: VGM_MIME, bytes });
  }
  // Named chip by chip, so two tracks of one name on different chips are still two files.
  const dumped = excluded.map((entry) => entry.track);
  const nameOf = new Map<string, string>();
  for (const chip of ["ay", "sid"] as const) {
    const tracks = dumped.filter((track) => track.chip === chip);
    const names = toPartFileNames(song.metadata.name, tracks.map((track) => track.name), REGISTER_DUMP_EXTENSION, REGISTER_DUMP_SUFFIX[chip]);
    tracks.forEach((track, index) => nameOf.set(track.trackId, names[index]));
  }
  for (const track of dumped) {
    const { csv } = encodeRegisterDump(log, track.trackId);
    files.push({ name: nameOf.get(track.trackId)!, mime: REGISTER_DUMP_MIME, bytes: new TextEncoder().encode(csv) });
  }
  return { files };
}

export interface WavRenderOptions {
  bitDepth?: WavBitDepth;
  /** One file per track instead of one mix. */
  stems?: boolean;
  worker: EngineWorker;
  signal?: AbortSignal;
  /** What is rendering now, and how far through the whole job, 0..1. */
  onProgress?: (label: string, fraction: number) => void;
  /** Each file as soon as it is encoded, so stems never sit in memory together. */
  onFile: (file: ExportFile) => void;
}

/** Render the song, or each track of it, to WAV. Rejects with `RenderCancelled` when aborted. */
export async function renderWavFiles(song: Song, options: WavRenderOptions): Promise<void> {
  const bitDepth = options.bitDepth ?? 16;
  const stemNames = toPartFileNames(song.metadata.name, song.tracks.map((track) => track.name), "wav");
  const jobs = options.stems
    ? song.tracks.map((track, index) => ({ label: track.name, soloTrackId: track.id as string | undefined, name: stemNames[index] }))
    : [{ label: song.metadata.name, soloTrackId: undefined, name: toFileName(song.metadata.name, "wav") }];

  for (let index = 0; index < jobs.length; index++) {
    const job = jobs[index];
    const rendered = await renderSongInWorker(options.worker, {
      song,
      sampleRate: EXPORT_SAMPLE_RATE,
      soloTrackId: job.soloTrackId,
      signal: options.signal,
      onProgress: (fraction) => options.onProgress?.(job.label, (index + fraction) / jobs.length),
    });
    options.onFile({
      name: job.name,
      mime: "audio/wav",
      bytes: encodeWavPcm([rendered.left, rendered.right], rendered.sampleRate, bitDepth),
    });
  }
}
