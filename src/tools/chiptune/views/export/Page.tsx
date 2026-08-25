"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/core/components/Button";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { estimateWavBytes, type WavBitDepth } from "@/core/lib/audio/wav";
import { PageLayout } from "@/layout/PageLayout";
import { EXPORT_SAMPLE_RATE, useSongExport } from "@/tools/chiptune/hooks/useSongExport";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { rowsToSeconds } from "@/tools/chiptune/lib/model/position";
import { formatDuration } from "@/tools/chiptune/lib/library/listItem";
import { QUALITY_LABELS, EXPORT_QUALITY } from "@/tools/chiptune/lib/playback/quality";
import { fromSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { chiptuneStorage } from "@/tools/chiptune/lib/storage/storage";
import { CHIPTUNE_BASE_PATH } from "@/tools/chiptune/lib/toolConfig";
import type { Song } from "@/tools/chiptune/lib/types";

const BIT_DEPTH_OPTIONS: { value: WavBitDepth; label: string }[] = [
  { value: 16, label: "16-bit (standard)" },
  { value: 8, label: "8-bit (period-accurate, noisier)" },
  { value: 24, label: "24-bit (largest)" },
];

type ExportFormat = "wav" | "stems" | "midi";

const FORMAT_OPTIONS: { value: ExportFormat; label: string }[] = [
  { value: "wav", label: "WAV — one audio file" },
  { value: "stems", label: "WAV stems — one file per track" },
  { value: "midi", label: "MIDI — the notes, not the sound" },
];

/** What each format is for, in the terms someone choosing between them needs. */
const FORMAT_NOTES: Record<ExportFormat, string> = {
  wav: "Plays anywhere. This is the file to send someone who just wants to hear the song.",
  stems: "One file per track, for mixing elsewhere. Each is rendered and saved in turn.",
  midi: "Notes and timing only — none of the chip sound survives. Open it in another program to re-voice the arrangement. The clip repeats are expanded, so the whole song arrives on one timeline.",
};

/** Rough file size, in a unit a person reads. */
function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} kB`;
}

/**
 * Render a song to audio files.
 *
 * A sub-page, so the title is amber. Export always renders from the top at the
 * maximum quality tier — the page says so, because someone who has playback on
 * Fast should not have to wonder which one the file used.
 */
export function Page() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const songId = searchParams.get("id");

  const [song, setSong] = useState<Song | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bitDepth, setBitDepth] = useState<WavBitDepth>(16);
  const [format, setFormat] = useState<ExportFormat>("wav");

  const { isExporting, progress, error, exportWav, exportMidi, cancel } = useSongExport();
  const stems = format === "stems";
  const isAudio = format === "wav" || format === "stems";

  useEffect(() => {
    if (!songId) return;

    let cancelled = false;
    void (async () => {
      try {
        await chiptuneStorage.initialize();
        const stored = await chiptuneStorage.getById(songId);
        if (cancelled) return;
        if (!stored) {
          setLoadError("That song is no longer in your library.");
          return;
        }
        setSong(fromSerializedSong(stored));
      } catch (caught) {
        if (!cancelled) setLoadError(caught instanceof Error ? caught.message : "Could not open that song.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [songId]);

  // A missing id is knowable during render, so it is derived rather than
  // written into state from an effect.
  const displayedError = songId ? loadError : "No song was chosen to export.";

  const estimate = useMemo(() => {
    if (!song) return null;
    const seconds = rowsToSeconds(resolveSongEndRow(song), song.tempo);
    const frames = Math.ceil(seconds * EXPORT_SAMPLE_RATE);
    const perFile = estimateWavBytes(frames, 2, bitDepth);
    return { seconds, perFile, total: perFile * (stems ? Math.max(1, song.tracks.length) : 1) };
  }, [song, bitDepth, stems]);

  const handleExport = useCallback(() => {
    if (!song) return;
    if (format === "midi") exportMidi(song);
    else void exportWav(song, { bitDepth, stems });
  }, [song, format, exportWav, exportMidi, bitDepth, stems]);

  return (
    <PageLayout
      title="Export Song"
      titleColor="amber"
      description="Render this song to audio, or write out the notes for another program"
      backUrl={songId ? `${CHIPTUNE_BASE_PATH}/edit/?id=${songId}` : `${CHIPTUNE_BASE_PATH}/`}
      backText="Back to the studio"
    >
      {displayedError ? (
        <div className="card-retro p-6 text-center">
          <p className="text-sm text-red-400 mb-4">{displayedError}</p>
          <Button onClick={() => router.push(`${CHIPTUNE_BASE_PATH}/`)} variant="cyan">
            Back to songs
          </Button>
        </div>
      ) : !song ? (
        <div className="card-retro p-6 animate-pulse">
          <div className="h-4 bg-retro-grid/30 rounded w-1/3" />
          <div className="h-3 bg-retro-grid/20 rounded w-2/3 mt-3" />
        </div>
      ) : (
        <div className="flex flex-col gap-4 max-w-xl">
          <section className="card-retro p-6">
            <h2 className="text-sm font-medium text-retro-cyan mb-1">{song.metadata.name}</h2>
            <p className="text-xs text-gray-400 font-mono">
              {song.tracks.length} track{song.tracks.length === 1 ? "" : "s"} ·{" "}
              {estimate ? formatDuration(estimate.seconds) : "—"} · {EXPORT_SAMPLE_RATE / 1000} kHz
            </p>
          </section>

          <section className="card-retro p-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] text-gray-400 uppercase tracking-wider">Format</span>
              <SingleSelectDropdown
                ariaLabel="Export format"
                options={FORMAT_OPTIONS}
                value={format}
                onChange={setFormat}
              />
            </label>

            <p className="text-xs text-gray-400">{FORMAT_NOTES[format]}</p>

            {isAudio && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider">Bit depth</span>
                  <SingleSelectDropdown
                    ariaLabel="Bit depth"
                    options={BIT_DEPTH_OPTIONS}
                    value={bitDepth}
                    onChange={(value) => setBitDepth(value as WavBitDepth)}
                    numericSort
                  />
                </label>

                {estimate && (
                  <p className="text-xs text-gray-400">
                    About {formatBytes(estimate.total)}
                    {stems && song.tracks.length > 1
                      ? ` across ${song.tracks.length} files (${formatBytes(estimate.perFile)} each)`
                      : ""}
                    .
                  </p>
                )}

                <p className="text-[10px] text-gray-500">
                  Files always render from the start at the {QUALITY_LABELS[EXPORT_QUALITY].toLowerCase()} quality
                  tier, whatever playback is set to — so an export is never a machine&apos;s compromise.
                </p>
              </>
            )}
          </section>

          {error && (
            <p role="alert" className="rounded border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              {error}
            </p>
          )}

          {isExporting && progress && (
            <section className="card-retro p-6" aria-live="polite">
              <div className="flex items-center justify-between text-xs text-gray-300 mb-2">
                <span>Rendering {progress.label}…</span>
                <span className="font-mono">{Math.round(progress.fraction * 100)}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-retro-grid/40 overflow-hidden">
                <div
                  className="h-full bg-retro-cyan transition-[width] duration-150"
                  style={{ width: `${Math.round(progress.fraction * 100)}%` }}
                />
              </div>
            </section>
          )}

          <div className="flex gap-2">
            <Button onClick={handleExport} variant="amber" disabled={isExporting || song.tracks.length === 0}>
              {isExporting ? "Rendering…" : format === "midi" ? "Export MIDI" : stems ? "Export stems" : "Export WAV"}
            </Button>
            {isExporting && (
              <Button onClick={cancel} variant="cyan">
                Cancel
              </Button>
            )}
          </div>

          {song.tracks.length === 0 && (
            <p className="text-xs text-retro-amber">This song has no tracks yet, so there is nothing to render.</p>
          )}
        </div>
      )}
    </PageLayout>
  );
}
