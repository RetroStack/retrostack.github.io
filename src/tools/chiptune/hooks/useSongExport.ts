"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { encodeWavPcm, type WavBitDepth } from "@/core/lib/audio/wav";
import { triggerDownload } from "@/core/lib/download";
import { encodeMidi, MIDI_FILE_EXTENSION, MIDI_MIME } from "@/tools/chiptune/lib/export/midi";
import { logSongRegisters } from "@/tools/chiptune/lib/export/registerLog";
import { RenderCancelled, renderSongInWorker, toFileName } from "@/tools/chiptune/lib/export/renderJob";
import { encodeSidDump, SID_DUMP_EXTENSION, SID_DUMP_MIME, sidTracks } from "@/tools/chiptune/lib/export/sidDump";
import { encodeVgm, VGM_FILE_EXTENSION, VGM_MIME } from "@/tools/chiptune/lib/export/vgm";
import type { EngineWorker } from "@/tools/chiptune/lib/playback/types";
import type { Song } from "@/tools/chiptune/lib/types";
import { createRenderWorker } from "@/tools/chiptune/worker/renderWorkerFactory";

/**
 * Files export at 44.1 kHz regardless of the playback device's rate.
 *
 * It is the rate every consumer of a WAV expects, and it keeps a file the same
 * size and length whichever machine produced it.
 */
export const EXPORT_SAMPLE_RATE = 44100;

export interface WavExportOptions {
  bitDepth?: WavBitDepth;
  /** One file per track instead of one mix. */
  stems?: boolean;
}

export interface ExportProgress {
  /** What is being rendered right now, for the status line. */
  label: string;
  /** 0..1 across the whole job, stems included. */
  fraction: number;
}

export interface UseSongExportOptions {
  /** Injected for tests; defaults to the real render worker. */
  createWorker?: () => EngineWorker;
}

export interface UseSongExportResult {
  isExporting: boolean;
  progress: ExportProgress | null;
  error: string | null;
  exportWav: (song: Song, options?: WavExportOptions) => Promise<void>;
  /**
   * Write the arrangement as a Standard MIDI File.
   *
   * Synchronous — no audio is rendered — so it has no progress and cannot be
   * cancelled. It lives here anyway so every export leaves through one door.
   */
  exportMidi: (song: Song) => void;
  /**
   * Write the song as a VGM register log, plus a CSV dump per SID track.
   *
   * VGM has no SID in its chip list, so the dumps are how those tracks leave at
   * all — several files rather than one, because the alternative is an export
   * that is quietly missing half the song.
   */
  exportVgm: (song: Song) => void;
  cancel: () => void;
}

/**
 * Render a song to a WAV file, or to one file per track.
 *
 * Stems are rendered and encoded one at a time rather than all at once: a
 * minute of stereo 16-bit audio is about 10 MB, and a six-track song held
 * entirely in memory before any of it is written out is how an export runs a
 * tab out of memory.
 */
export function useSongExport(options: UseSongExportOptions = {}): UseSongExportResult {
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const createWorker = options.createWorker;

  useEffect(() => () => abortRef.current?.abort(), []);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const exportWav = useCallback(
    async (song: Song, wavOptions: WavExportOptions = {}) => {
      const bitDepth = wavOptions.bitDepth ?? 16;
      const controller = new AbortController();
      abortRef.current = controller;

      setIsExporting(true);
      setError(null);

      const worker = createWorker?.() ?? (createRenderWorker() as unknown as EngineWorker);

      try {
        const jobs = wavOptions.stems
          ? song.tracks.map((track) => ({ label: track.name, soloTrackId: track.id, name: track.name }))
          : [{ label: song.metadata.name, soloTrackId: undefined, name: song.metadata.name }];

        for (let index = 0; index < jobs.length; index++) {
          const job = jobs[index];
          const rendered = await renderSongInWorker(worker, {
            song,
            sampleRate: EXPORT_SAMPLE_RATE,
            soloTrackId: job.soloTrackId,
            signal: controller.signal,
            onProgress: (fraction) =>
              setProgress({ label: job.label, fraction: (index + fraction) / jobs.length }),
          });

          const bytes = encodeWavPcm([rendered.left, rendered.right], rendered.sampleRate, bitDepth);
          // A fresh ArrayBuffer, because the encoder's view may be a slice of a
          // larger buffer and Blob would otherwise capture the whole thing.
          const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: "audio/wav" });
          triggerDownload(
            blob,
            toFileName(wavOptions.stems ? `${song.metadata.name}-${job.name}` : job.name, "wav"),
          );
        }

        setProgress({ label: "Done", fraction: 1 });
      } catch (caught) {
        if (caught instanceof RenderCancelled) {
          setProgress(null);
        } else {
          console.error("Export failed:", caught);
          setError(caught instanceof Error ? caught.message : "Export failed");
        }
      } finally {
        worker.terminate();
        abortRef.current = null;
        setIsExporting(false);
      }
    },
    [createWorker],
  );

  const exportMidi = useCallback((song: Song) => {
    setError(null);
    try {
      const bytes = encodeMidi(song);
      const blob = new Blob([bytes.slice().buffer as ArrayBuffer], { type: MIDI_MIME });
      triggerDownload(blob, toFileName(song.metadata.name, MIDI_FILE_EXTENSION));
    } catch (caught) {
      console.error("MIDI export failed:", caught);
      setError(caught instanceof Error ? caught.message : "MIDI export failed");
    }
  }, []);

  const exportVgm = useCallback((song: Song) => {
    setError(null);
    try {
      const log = logSongRegisters(song);

      /*
       * A VGM only holds the AY tracks. A SID-only song still produced one —
       * 1,679 bytes of pure silence, 1,392 wait commands and an `AY8910 clock`
       * of 0 — while the page itself said no track could go into a VGM. The
       * register dumps below are the real export for those tracks, so the VGM is
       * simply skipped when it would carry nothing.
       */
      const dumps = sidTracks(log);
      const hasAy = log.tracks.some((track) => !dumps.some((sid) => sid.trackId === track.trackId));

      if (hasAy) {
        const { bytes } = encodeVgm(log, { title: song.metadata.name, author: song.metadata.author ?? "" });
        const vgm = new Blob([bytes.slice().buffer as ArrayBuffer], { type: VGM_MIME });
        triggerDownload(vgm, toFileName(song.metadata.name, VGM_FILE_EXTENSION));
      } else if (dumps.length === 0) {
        setError("This song has no tracks to export.");
        return;
      }

      // The SID tracks a VGM cannot hold leave alongside it as register dumps,
      // one per track, rather than being silently missing from the export.
      for (const track of dumps) {
        const { csv } = encodeSidDump(log, track.trackId);
        triggerDownload(
          new Blob([csv], { type: SID_DUMP_MIME }),
          toFileName(`${song.metadata.name}-${track.name}-sid`, SID_DUMP_EXTENSION),
        );
      }
    } catch (caught) {
      console.error("VGM export failed:", caught);
      setError(caught instanceof Error ? caught.message : "VGM export failed");
    }
  }, []);

  return { isExporting, progress, error, exportWav, exportMidi, exportVgm, cancel };
}
