"use client";

import { createLogger } from "@/core/lib/log";
import { useCallback, useEffect, useRef, useState } from "react";

import type { WavBitDepth } from "@/core/lib/audio/wav";
import { downloadBytes } from "@/core/lib/downloadFile";
import { buildMidiFile, buildVgmFiles, renderWavFiles, type ExportFile, type ExportFormat } from "@/tools/chiptune/lib/export/build";
import { RenderCancelled } from "@/tools/chiptune/lib/export/renderJob";
import type { EngineWorker } from "@/tools/chiptune/lib/playback/types";
import type { Song } from "@/tools/chiptune/lib/types";
import { createRenderWorker } from "@/tools/chiptune/worker/renderWorkerFactory";
import { errorMessage } from "@/core/lib/errors";

const log = createLogger("chiptune");

/** Hand a built file to the browser as a download. */
function download(file: ExportFile): void {
  downloadBytes(file.bytes, file.name, file.mime);
}

/** Write the arrangement as a Standard MIDI File. */
function writeMidi(song: Song): ExportOutcome {
  try {
    download(buildMidiFile(song));
    return { status: "done" };
  } catch (caught) {
    log.error("the MIDI export failed:", caught);
    return { status: "failed", error: errorMessage(caught, "MIDI export failed") };
  }
}

/** Write the song as a VGM register log, plus a CSV dump per SID track. */
function writeVgm(song: Song): ExportOutcome {
  try {
    // A VGM holds only the AY tracks and is skipped when there are none; a
    // SID-only song used to produce one of pure silence. See buildVgmFiles.
    const { files, error: nothing } = buildVgmFiles(song);
    if (nothing) return { status: "failed", error: nothing };
    files.forEach(download);
    return { status: "done" };
  } catch (caught) {
    log.error("the VGM export failed:", caught);
    return { status: "failed", error: errorMessage(caught, "VGM export failed") };
  }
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

/** Said of a song with no tracks, by the export page and by a run that passes one over. */
export const NOTHING_TO_RENDER = "This song has no tracks yet, so there is nothing to render.";

/** How the export of one song ended. */
type ExportOutcome = { status: "done" } | { status: "cancelled" } | { status: "failed"; error: string };

/** Which song of several an export is on. */
export interface ExportRun {
  index: number;
  total: number;
  name: string;
}

/** A song of a run that could not be exported, and why. */
export interface SongExportFailure {
  name: string;
  error: string;
}

export interface SongsExportResult {
  /** The user stopped it; the songs after the one in hand were not started. */
  cancelled: boolean;
  failures: SongExportFailure[];
}

export interface UseSongExportResult {
  isExporting: boolean;
  progress: ExportProgress | null;
  /** Why the last export of one song failed. A run of several names its failures in `failures`. */
  error: string | null;
  /** Set while a run of several songs is under way. */
  run: ExportRun | null;
  /** The songs the last run could not export. */
  failures: SongExportFailure[];
  /**
   * Export each song in turn, to files of its own, in the format given.
   *
   * What the Export button does, for one song or for the several the library
   * sent. A song that fails does not stop the ones after it; a cancel does.
   */
  exportSongs: (songs: readonly Song[], options: { format: ExportFormat; bitDepth?: WavBitDepth }) => Promise<SongsExportResult>;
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
  const [run, setRun] = useState<ExportRun | null>(null);
  const [failures, setFailures] = useState<SongExportFailure[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  // A cancel is of the whole export: it also has to hold between two songs, when nothing is rendering.
  const cancelledRef = useRef(false);
  const createWorker = options.createWorker;

  useEffect(() => () => abortRef.current?.abort(), []);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    abortRef.current?.abort();
  }, []);

  /** Render one song to its WAV file or files. Says how it ended; sets no flag and no error. */
  const renderWav = useCallback(
    async (song: Song, wavOptions: WavExportOptions): Promise<ExportOutcome> => {
      const controller = new AbortController();
      abortRef.current = controller;
      // Made inside the try: a worker that cannot be made is a failed export
      // like any other, where it used to leave the page rendering for good.
      let worker: EngineWorker | null = null;

      try {
        worker = createWorker?.() ?? (createRenderWorker() as unknown as EngineWorker);
        await renderWavFiles(song, {
          bitDepth: wavOptions.bitDepth ?? 16,
          stems: wavOptions.stems,
          worker,
          signal: controller.signal,
          onProgress: (label, fraction) => setProgress({ label, fraction }),
          onFile: download,
        });

        setProgress({ label: "Done", fraction: 1 });
        return { status: "done" };
      } catch (caught) {
        if (caught instanceof RenderCancelled) {
          setProgress(null);
          return { status: "cancelled" };
        }
        log.error("the audio export failed:", caught);
        return { status: "failed", error: errorMessage(caught, "Export failed") };
      } finally {
        worker?.terminate();
        abortRef.current = null;
      }
    },
    [createWorker],
  );

  const exportWav = useCallback(
    async (song: Song, wavOptions: WavExportOptions = {}) => {
      setIsExporting(true);
      setError(null);
      const outcome = await renderWav(song, wavOptions);
      if (outcome.status === "failed") setError(outcome.error);
      setIsExporting(false);
    },
    [renderWav],
  );

  const exportMidi = useCallback((song: Song) => {
    const outcome = writeMidi(song);
    setError(outcome.status === "failed" ? outcome.error : null);
  }, []);

  const exportVgm = useCallback((song: Song) => {
    const outcome = writeVgm(song);
    setError(outcome.status === "failed" ? outcome.error : null);
  }, []);

  const exportSongs = useCallback(
    async (songs: readonly Song[], { format, bitDepth }: { format: ExportFormat; bitDepth?: WavBitDepth }): Promise<SongsExportResult> => {
      const several = songs.length > 1;
      const failed: SongExportFailure[] = [];
      cancelledRef.current = false;
      setIsExporting(true);
      setError(null);
      setFailures([]);

      for (const [index, song] of songs.entries()) {
        if (cancelledRef.current) break;
        if (several) setRun({ index, total: songs.length, name: song.metadata.name });
        // The page will not export a song with no tracks; among several, it is passed over and named.
        const outcome: ExportOutcome =
          several && song.tracks.length === 0
            ? { status: "failed", error: NOTHING_TO_RENDER }
            : format === "midi"
              ? writeMidi(song)
              : format === "vgm"
                ? writeVgm(song)
                : await renderWav(song, { bitDepth, stems: format === "stems" });
        if (outcome.status === "cancelled") cancelledRef.current = true;
        if (outcome.status === "failed") failed.push({ name: song.metadata.name, error: outcome.error });
      }

      setRun(null);
      setFailures(failed);
      // One song: its error stands alone, as it always has. Several: each failure names its song.
      setError(!several && failed.length > 0 ? failed[0].error : null);
      setIsExporting(false);
      return { cancelled: cancelledRef.current, failures: failed };
    },
    [renderWav],
  );

  return { isExporting, progress, error, run, failures, exportSongs, exportWav, exportMidi, exportVgm, cancel };
}
