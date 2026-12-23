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
import { encodeSidDump, SID_DUMP_EXTENSION, SID_DUMP_MIME, sidTracks } from "@/tools/chiptune/lib/export/sidDump";
import { encodeVgm, VGM_FILE_EXTENSION, VGM_MIME } from "@/tools/chiptune/lib/export/vgm";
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
 * The song as a VGM register log, plus a CSV dump per SID track.
 *
 * A VGM only holds the AY tracks, so it is left out when there are none; the
 * register dumps are how SID tracks leave at all. `error` says why there is
 * nothing to export.
 */
export function buildVgmFiles(song: Song): { files: ExportFile[]; error?: string } {
  const log = logSongRegisters(song);
  const dumps = sidTracks(log);
  const hasAy = log.tracks.some((track) => !dumps.some((sid) => sid.trackId === track.trackId));
  if (!hasAy && dumps.length === 0) return { files: [], error: "This song has no tracks to export." };

  const files: ExportFile[] = [];
  if (hasAy) {
    const { bytes } = encodeVgm(log, { title: song.metadata.name, author: song.metadata.author ?? "" });
    files.push({ name: toFileName(song.metadata.name, VGM_FILE_EXTENSION), mime: VGM_MIME, bytes });
  }
  const dumpNames = toPartFileNames(song.metadata.name, dumps.map((track) => track.name), SID_DUMP_EXTENSION, "-sid");
  dumps.forEach((track, index) => {
    const { csv } = encodeSidDump(log, track.trackId);
    files.push({ name: dumpNames[index], mime: SID_DUMP_MIME, bytes: new TextEncoder().encode(csv) });
  });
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
