"use client";

import { BACK_TO_EDITOR } from "@/core/hooks/useEditorReturn";
import { BACK_TO_LIBRARY } from "@/tools/chiptune/lib/messages";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/core/components/Button";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { estimateWavBytes, type WavBitDepth } from "@/core/lib/audio/wav";
import { PageLayout } from "@/layout/PageLayout";
import { NOTHING_TO_RENDER, useSongExport } from "@/tools/chiptune/hooks/useSongExport";
import { EXPORT_SAMPLE_RATE, type ExportFormat } from "@/tools/chiptune/lib/export/build";
import { logSongRegisters, type LoggedTrack } from "@/tools/chiptune/lib/export/registerLog";
import { vgmCoverage, type ExcludedTrack } from "@/tools/chiptune/lib/export/vgm";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { rowsToSeconds } from "@/tools/chiptune/lib/model/position";
import { RENDER_FRAME_RATE, songReleaseTailTicks } from "@/tools/chiptune/lib/audio/renderer";
import { formatDuration } from "@/tools/chiptune/lib/library/listItem";
import { QUALITY_LABELS, EXPORT_QUALITY } from "@/tools/chiptune/lib/playback/quality";
import { fromSerializedSong } from "@/tools/chiptune/lib/storage/interfaces";
import { chiptuneStorage } from "@/tools/chiptune/lib/storage/storage";
import { CHIPTUNE_BASE_PATH, editHref } from "@/tools/chiptune/lib/toolConfig";
import type { Song } from "@/tools/chiptune/lib/types";
import { useExportAgentTools } from "@/tools/chiptune/views/export/useExportAgentTools";
import { formatFileSize } from "@/core/lib/utils/formatting";
import { errorMessage } from "@/core/lib/errors";
import { createLogger } from "@/core/lib/log";

const log = createLogger("chiptune");

const BIT_DEPTH_OPTIONS: { value: WavBitDepth; label: string }[] = [
  { value: 16, label: "16-bit (standard)" },
  { value: 8, label: "8-bit (period-accurate, noisier)" },
  { value: 24, label: "24-bit (largest)" },
];

const FORMAT_OPTIONS: { value: ExportFormat; label: string }[] = [
  { value: "wav", label: "WAV — one audio file" },
  { value: "stems", label: "WAV stems — one file per track" },
  { value: "midi", label: "MIDI — the notes, not the sound" },
  { value: "vgm", label: "VGM — the chip register log" },
];

/** What each format is for, in the terms someone choosing between them needs. */
const FORMAT_NOTES: Record<ExportFormat, string> = {
  wav: "Plays anywhere. This is the file to send someone who just wants to hear the song.",
  stems: "One file per track, for mixing elsewhere. Each is rendered and saved in turn.",
  midi: "Notes and timing only — none of the chip sound survives. Open it in another program to re-voice the arrangement. The clip repeats are expanded, so the whole song arrives on one timeline.",
  vgm: "What the chips were sent, register by register. A VGM player re-emulates the chip, so it stays exact instead of becoming a recording — the format chiptune archives use.",
};

/** VGM coverage, plus the one case where working it out is what fails. */
interface VgmCoverageState {
  included: LoggedTrack[];
  excluded: ExcludedTrack[];
  /** Set when the song is too long to log at all. */
  failure?: string;
}

/** Rough file size, in a unit a person reads: whole kilobytes, tenths of a megabyte. */
const roughSize = (bytes: number) => formatFileSize(bytes, { decimals: bytes >= 1024 * 1024 ? 1 : 0 });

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
  // One song from the studio, or every song selected in the library: "a,b,c".
  const idParam = searchParams.get("id") ?? "";
  const songIds = useMemo(() => [...new Set(idParam.split(",").filter(Boolean))], [idParam]);

  const [songs, setSongs] = useState<Song[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bitDepth, setBitDepth] = useState<WavBitDepth>(16);
  const [format, setFormat] = useState<ExportFormat>("wav");

  const exporter = useSongExport();
  const { isExporting, progress, error, run, failures, exportSongs, cancel } = exporter;
  const stems = format === "stems";
  const isAudio = format === "wav" || format === "stems";
  const several = (songs?.length ?? songIds.length) > 1;
  const missing = songs ? songIds.length - songs.length : 0;

  /**
   * What a VGM would and would not contain, song by song.
   *
   * Worked out before anyone presses the button, not after: a file whose
   * bassline is missing is a bad way to learn that VGM has no SID in it. The
   * register log is cheap — no audio is rendered — but it is still only built
   * when the format is actually selected.
   */
  const coverages = useMemo((): (VgmCoverageState | null)[] | null => {
    if (format !== "vgm" || !songs) return null;
    return songs.map((song) => {
      if (song.tracks.length === 0) return null;
      try {
        return vgmCoverage(logSongRegisters(song));
      } catch (caught) {
        return { included: [], excluded: [], failure: errorMessage(caught, "Too long to log.") };
      }
    });
  }, [format, songs]);

  useEffect(() => {
    if (songIds.length === 0) return;

    let cancelled = false;
    void (async () => {
      try {
        await chiptuneStorage.initialize();
        const found: Song[] = [];
        for (const id of songIds) {
          const stored = await chiptuneStorage.getById(id);
          if (stored) found.push(fromSerializedSong(stored));
        }
        if (cancelled) return;
        if (found.length === 0) {
          setLoadError(songIds.length === 1 ? "That song is no longer in your library." : "Those songs are no longer in your library.");
          return;
        }
        setSongs(found);
      } catch (caught) {
        if (cancelled) return;
        log.error(`${songIds.length === 1 ? "song" : "songs"} ${songIds.map((id) => `"${id}"`).join(", ")} could not be opened for export:`, caught);
        setLoadError(errorMessage(caught, "Could not open that song."));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [songIds]);

  // A missing id is knowable during render, so it is derived rather than
  // written into state from an effect.
  const displayedError = songIds.length > 0 ? loadError : "No song was chosen to export.";

  useExportAgentTools({ songs, error: displayedError, setFormat, setBitDepth, exporter, push: router.push });

  const estimates = useMemo(() => {
    if (!songs) return null;
    return songs.map((song) => {
      /*
       * The last row is not the end of the file.
       *
       * `SongRenderer` runs on past the final row so notes can finish their
       * release — 128 ticks at 50 per second, so 2.56 seconds, or as long as the
       * slowest SID release in the song takes. The estimate left it out, and on
       * a short song that is most of the difference: Blip Test was shown as 0:08
       * and about 1.3 MB against an actual 10.56s and 1,862,828 bytes, 32% under.
       */
      const seconds =
        rowsToSeconds(resolveSongEndRow(song), song.tempo) + songReleaseTailTicks(song) / RENDER_FRAME_RATE;
      const frames = Math.ceil(seconds * EXPORT_SAMPLE_RATE);
      const perFile = estimateWavBytes(frames, 2, bitDepth);
      const files = stems ? Math.max(1, song.tracks.length) : 1;
      return { seconds, perFile, files, total: perFile * files };
    });
  }, [songs, bitDepth, stems]);

  // Every song listed, each to files of its own. The agent's tool makes the same call.
  const handleExport = useCallback(() => {
    if (songs) void exportSongs(songs, { format, bitDepth });
  }, [songs, format, exportSongs, bitDepth]);

  const song = songs?.[0];
  const estimate = estimates?.[0];
  const coverage = coverages?.[0] ?? null;
  const totalBytes = estimates?.reduce((sum, entry) => sum + entry.total, 0) ?? 0;
  const totalFiles = estimates?.reduce((sum, entry) => sum + entry.files, 0) ?? 0;
  const nothingToRender = songs?.every((entry) => entry.tracks.length === 0) ?? false;

  return (
    <PageLayout
      title={several ? "Export Songs" : "Export Song"}
      titleColor="amber"
      description={
        several
          ? "Render these songs to audio, or write out their notes for another program"
          : "Render this song to audio, or write out the notes for another program"
      }
      backUrl={songIds.length === 1 ? editHref(songIds[0]) : `${CHIPTUNE_BASE_PATH}/`}
      backText={songIds.length === 1 ? BACK_TO_EDITOR : BACK_TO_LIBRARY}
    >
      {displayedError ? (
        <div className="card-retro p-6 text-center">
          <p className="text-sm text-red-400 mb-4">{displayedError}</p>
          <Button onClick={() => router.push(`${CHIPTUNE_BASE_PATH}/`)} variant="cyan">
            Back to songs
          </Button>
        </div>
      ) : !songs || !song ? (
        <div className="card-retro p-6 animate-pulse">
          <div className="h-4 bg-retro-grid/30 rounded w-1/3" />
          <div className="h-3 bg-retro-grid/20 rounded w-2/3 mt-3" />
        </div>
      ) : (
        <div className="flex flex-col gap-4 max-w-xl">
          <section className="card-retro p-6">
            {songs.length === 1 ? (
              <>
                <h2 className="text-sm font-medium text-retro-cyan mb-1">{song.metadata.name}</h2>
                <p className="text-xs text-gray-400 font-mono">
                  {song.tracks.length} track{song.tracks.length === 1 ? "" : "s"} ·{" "}
                  {/* The file's, with its release tail: longer than the song's own length on its card. */}
                  File length {estimate ? formatDuration(estimate.seconds) : "—"} · {EXPORT_SAMPLE_RATE / 1000} kHz
                </p>
              </>
            ) : (
              <>
                <h2 className="text-sm font-medium text-retro-cyan mb-2">{songs.length} songs</h2>
                <ul className="flex flex-col gap-1">
                  {songs.map((entry, index) => (
                    <li key={entry.metadata.id} className="flex items-baseline justify-between gap-3 text-xs">
                      <span className="text-gray-200 truncate">{entry.metadata.name}</span>
                      <span className="text-gray-400 font-mono flex-shrink-0">
                        {entry.tracks.length} track{entry.tracks.length === 1 ? "" : "s"} ·{" "}
                        File length {estimates ? formatDuration(estimates[index].seconds) : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-gray-400 mt-3">
                  Each song is exported in turn, to files of its own, at {EXPORT_SAMPLE_RATE / 1000} kHz.
                </p>
              </>
            )}
            {missing > 0 && (
              <p className="text-xs text-retro-amber mt-3">
                {missing} of the {songIds.length} songs chosen {missing === 1 ? "is" : "are"} no longer in your library.
              </p>
            )}
          </section>

          <section className="card-retro p-6 flex flex-col gap-4">
            {/* A div, not a label. `SingleSelectDropdown` is a button, and a
                label wrapping it forwards every click inside — including a click
                on an option — back to the trigger, which reopens the list the
                moment it closes. The dropdown carries its own `ariaLabel`. */}
            <div className="flex flex-col gap-1">
              <span className="text-[10px] text-gray-400 uppercase tracking-wider">Format</span>
              <SingleSelectDropdown
                ariaLabel="Export format"
                options={FORMAT_OPTIONS}
                value={format}
                onChange={setFormat}
              />
            </div>

            <p className="text-xs text-gray-400">{FORMAT_NOTES[format]}</p>

            {isAudio && (
              <>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider">Bit depth</span>
                  <SingleSelectDropdown
                    ariaLabel="Bit depth"
                    options={BIT_DEPTH_OPTIONS}
                    value={bitDepth}
                    onChange={(value) => setBitDepth(value as WavBitDepth)}
                    numericSort
                  />
                </div>

                {estimate && (
                  <p className="text-xs text-gray-400">
                    About {roughSize(totalBytes)}
                    {songs.length > 1
                      ? ` across ${totalFiles} files`
                      : stems && song.tracks.length > 1
                        ? ` across ${song.tracks.length} files (${roughSize(estimate.perFile)} each)`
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

            {songs.length === 1
              ? coverage && <VgmCoverageNotice coverage={coverage} />
              : coverages?.map(
                  (entry, index) =>
                    entry && (
                      <div key={songs[index].metadata.id} className="flex flex-col gap-1">
                        <p className="text-xs text-gray-200">{songs[index].metadata.name}</p>
                        <VgmCoverageNotice coverage={entry} />
                      </div>
                    ),
                )}
          </section>

          {songs.length === 1 && error && (
            <p role="alert" className="rounded border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              {error}
            </p>
          )}

          {songs.length > 1 && failures.length > 0 && (
            <div role="alert" className="rounded border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
              <p className="mb-1">
                {failures.length} of the {songs.length} songs could not be exported:
              </p>
              <ul className="list-disc list-inside">
                {failures.map((failure) => (
                  <li key={failure.name}>
                    <span className="text-gray-200">{failure.name}</span> — {failure.error}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {isExporting && progress && (
            <section className="card-retro p-6" aria-live="polite">
              {run && (
                <p className="text-xs text-gray-400 mb-2">
                  Song {run.index + 1} of {run.total}: <span className="text-gray-200">{run.name}</span>
                </p>
              )}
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
            <Button
              onClick={handleExport}
              variant="amber"
              disabled={isExporting || nothingToRender || (songs.length === 1 && Boolean(coverage?.failure))}
            >
              {isExporting
                ? "Rendering…"
                : format === "midi"
                  ? "Export MIDI"
                  : format === "vgm"
                    ? "Export VGM"
                    : stems
                      ? "Export stems"
                      : "Export WAV"}
            </Button>
            {isExporting && (
              <Button onClick={cancel} variant="cyan">
                Cancel
              </Button>
            )}
          </div>

          {nothingToRender && (
            <p className="text-xs text-retro-amber">
              {songs.length === 1 ? NOTHING_TO_RENDER : "None of these songs has a track yet, so there is nothing to render."}
            </p>
          )}
        </div>
      )}
    </PageLayout>
  );
}

/**
 * What a VGM will and will not carry, before the download starts.
 *
 * The format has no SID and holds at most two AY chips, so a mixed song cannot
 * go into one file. Naming the tracks that will be left out — and where they go
 * instead — is the difference between a documented limitation and a file that
 * turns out to be missing the bassline.
 */
function VgmCoverageNotice({ coverage }: { coverage: VgmCoverageState }) {
  if (coverage.failure) {
    return (
      <p className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
        {coverage.failure}
      </p>
    );
  }

  // Every track the VGM leaves out goes as a dump of its registers.
  const dumped = coverage.excluded.length;

  return (
    <div className="flex flex-col gap-2 text-xs">
      <p className="text-gray-400">
        {coverage.included.length === 0
          ? "No track in this song can go into a VGM."
          : `The VGM will contain ${coverage.included.map((track) => track.name).join(" and ")}.`}
      </p>

      {coverage.excluded.length > 0 && (
        <div className="rounded border border-retro-amber/40 bg-retro-amber/10 px-3 py-2 text-retro-amber-text">
          <p className="mb-1">Not in the VGM:</p>
          <ul className="list-disc list-inside">
            {coverage.excluded.map((entry) => (
              <li key={entry.track.trackId}>
                <span className="text-gray-300">{entry.track.name}</span> — {entry.reason}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-gray-300">
            {dumped === 1 ? "That track leaves as a register dump" : `Those ${dumped} tracks leave as register dumps`}
            {coverage.included.length > 0 ? " alongside the VGM" : ""} — one CSV each, holding every register at every frame.
          </p>
        </div>
      )}
    </div>
  );
}
