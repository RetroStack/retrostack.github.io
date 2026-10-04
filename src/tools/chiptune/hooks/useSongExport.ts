"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { WavBitDepth } from "@/core/lib/audio/wav";
import { triggerDownload } from "@/core/lib/download";
import { buildMidiFile, buildVgmFiles, renderWavFiles, type ExportFile } from "@/tools/chiptune/lib/export/build";
import { RenderCancelled } from "@/tools/chiptune/lib/export/renderJob";
import type { EngineWorker } from "@/tools/chiptune/lib/playback/types";
import type { Song } from "@/tools/chiptune/lib/types";
import { createRenderWorker } from "@/tools/chiptune/worker/renderWorkerFactory";

/** Hand a built file to the browser as a download. */
function download(file: ExportFile): void {
  triggerDownload(new Blob([file.bytes.slice().buffer as ArrayBuffer], { type: file.mime }), file.name);
}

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
        await renderWavFiles(song, {
          bitDepth,
          stems: wavOptions.stems,
          worker,
          signal: controller.signal,
          onProgress: (label, fraction) => setProgress({ label, fraction }),
          onFile: download,
        });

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
      download(buildMidiFile(song));
    } catch (caught) {
      console.error("MIDI export failed:", caught);
      setError(caught instanceof Error ? caught.message : "MIDI export failed");
    }
  }, []);

  const exportVgm = useCallback((song: Song) => {
    setError(null);
    try {
      // A VGM holds only the AY tracks and is skipped when there are none; a
      // SID-only song used to produce one of pure silence. See buildVgmFiles.
      const { files, error: nothing } = buildVgmFiles(song);
      if (nothing) {
        setError(nothing);
        return;
      }
      files.forEach(download);
    } catch (caught) {
      console.error("VGM export failed:", caught);
      setError(caught instanceof Error ? caught.message : "VGM export failed");
    }
  }, []);

  return { isExporting, progress, error, exportWav, exportMidi, exportVgm, cancel };
}
