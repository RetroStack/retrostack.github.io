/**
 * The Export page's agent tools: what an export would produce, and doing it.
 *
 * An export through a download takes the page's own path, so its progress
 * and any error show on the page as they would for the Export button. MIDI
 * and VGM files are small enough to hand back to the agent instead.
 *
 * @module tools/chiptune/views/export/useExportAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { fileOutput } from "@/core/agent/lib/files";
import { AgentToolError } from "@/core/agent/lib/registry";
import { estimateWavBytes, type WavBitDepth } from "@/core/lib/audio/wav";
import type { UseSongExportResult } from "@/tools/chiptune/hooks/useSongExport";
import { describeSong } from "@/tools/chiptune/lib/agent/describe";
import { EXPORT_SPECS } from "@/tools/chiptune/lib/agent/library/specs";
import { goToBinding } from "@/tools/chiptune/lib/agent/navigation";
import { RENDER_FRAME_RATE, songReleaseTailTicks } from "@/tools/chiptune/lib/audio/renderer";
import { buildMidiFile, buildVgmFiles, EXPORT_SAMPLE_RATE, type ExportFormat } from "@/tools/chiptune/lib/export/build";
import { logSongRegisters } from "@/tools/chiptune/lib/export/registerLog";
import { vgmCoverage } from "@/tools/chiptune/lib/export/vgm";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { rowsToSeconds } from "@/tools/chiptune/lib/model/position";
import type { Song } from "@/tools/chiptune/lib/types";
import { errorMessage } from "@/core/lib/errors";

export interface ExportAgentState {
  /** The page's songs: one from the studio, or every one selected in the library. */
  songs: Song[] | null;
  error: string | null;
  setFormat(format: ExportFormat): void;
  setBitDepth(depth: WavBitDepth): void;
  exporter: UseSongExportResult;
  push(href: string): void;
}

/** Seconds the export covers: the song, plus the tail that lets the last notes ring out. */
function exportSeconds(song: Song): number {
  return rowsToSeconds(resolveSongEndRow(song), song.tempo) + songReleaseTailTicks(song) / RENDER_FRAME_RATE;
}

export function useExportAgentTools(state: ExportAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const songs = () => {
    const current = latest.current.songs;
    if (current) return current;
    throw new AgentToolError("conflict", latest.current.error ?? "The song is still loading.");
  };

  /** The page's songs, or the ones of them named by id or exact name. */
  const chosen = (ids: string[] | undefined) => {
    const all = songs();
    if (!ids || ids.length === 0) return all;
    return ids.map((id) => {
      const found = all.find((song) => song.metadata.id === id || song.metadata.name === id);
      if (!found) throw new AgentToolError("not-found", `This page has no song "${id}" (see chiptune_get_export_options).`);
      return found;
    });
  };

  const optionsFor = (current: Song) => {
    const seconds = exportSeconds(current);
    const frames = Math.ceil(seconds * EXPORT_SAMPLE_RATE);
    const files = Math.max(1, current.tracks.length);
    let vgm: { includedTracks: string[]; excludedTracks: { name: string; reason: string }[] } | { failure: string };
    try {
      const coverage = vgmCoverage(logSongRegisters(current));
      vgm = {
        includedTracks: coverage.included.map((track) => track.name),
        excludedTracks: coverage.excluded.map((entry) => ({ name: entry.track.name, reason: entry.reason })),
      };
    } catch (caught) {
      vgm = { failure: errorMessage(caught, "Too long to log.") };
    }
    return {
      song: describeSong(current),
      seconds: Math.round(seconds * 10) / 10,
      sampleRate: EXPORT_SAMPLE_RATE,
      wavBytes: Object.fromEntries(([8, 16, 24] as const).map((depth) => [depth, estimateWavBytes(frames, 2, depth)])),
      stemFiles: files,
      vgm,
    };
  };

  useAgentTools(
    EXPORT_SPECS,
    {
      chiptune_get_export_options: () => {
        const all = songs();
        // One song reads as it always has; several come as a list, each with its id.
        if (all.length === 1) return optionsFor(all[0]);
        return { sampleRate: EXPORT_SAMPLE_RATE, songs: all.map((current) => ({ id: current.metadata.id, ...optionsFor(current) })) };
      },
      chiptune_export_song: async ({ format, bitDepth, download, ids }, ctx) => {
        const selected = chosen(ids);
        const several = selected.length > 1;
        const names = several ? { songs: selected.map((current) => current.metadata.name) } : {};
        const depth = Number(bitDepth ?? 16) as WavBitDepth;
        const audio = format === "wav" || format === "stems";
        ctx.commit(() => {
          latest.current.setFormat(format);
          latest.current.setBitDepth(depth);
        });

        if (audio && !download) {
          throw new AgentToolError("invalid-input", "WAV files run to megabytes, too big to return; pass download: true to save them.");
        }

        if (download) {
          // The Export button's own call: each song in turn, to files of its own.
          const stop = () => latest.current.exporter.cancel();
          ctx.signal.addEventListener("abort", stop, { once: true });
          let run;
          try {
            run = await latest.current.exporter.exportSongs(selected, { format, bitDepth: depth });
            // The page shows the outcome through state, so answer once it has rendered.
            await ctx.waitFor(() => !latest.current.exporter.isExporting, { what: "the export to finish" });
          } finally {
            ctx.signal.removeEventListener("abort", stop);
          }
          if (run.failures.length > 0) {
            throw new AgentToolError("failed", several ? run.failures.map((failure) => `${failure.name}: ${failure.error}`).join("; ") : run.failures[0].error);
          }
          if (!audio) return { format, downloaded: true, ...names };
          const files = selected.reduce((count, current) => count + (format === "stems" ? current.tracks.length : 1), 0);
          return { format, bitDepth: depth, files, downloaded: true, ...names };
        }

        const files = [];
        for (const current of selected) {
          const built = format === "midi" ? { files: [buildMidiFile(current)] } : buildVgmFiles(current);
          if ("error" in built && built.error) throw new AgentToolError("conflict", several ? `${current.metadata.name}: ${built.error}` : built.error);
          files.push(...built.files);
        }
        return { format, files: await Promise.all(files.map((file) => fileOutput(file.bytes, { name: file.name, type: file.mime }))), ...names };
      },
      chiptune_go_to: goToBinding(state.push),
    },
    { ready: state.songs !== null || state.error !== null },
  );
}
