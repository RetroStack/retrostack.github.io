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
import { RELEASE_TAIL_TICKS, RENDER_FRAME_RATE } from "@/tools/chiptune/lib/audio/renderer";
import { buildMidiFile, buildVgmFiles, EXPORT_SAMPLE_RATE, type ExportFormat } from "@/tools/chiptune/lib/export/build";
import { logSongRegisters } from "@/tools/chiptune/lib/export/registerLog";
import { vgmCoverage } from "@/tools/chiptune/lib/export/vgm";
import { resolveSongEndRow } from "@/tools/chiptune/lib/model/arrangement";
import { rowsToSeconds } from "@/tools/chiptune/lib/model/position";
import type { Song } from "@/tools/chiptune/lib/types";

export interface ExportAgentState {
  song: Song | null;
  error: string | null;
  setFormat(format: ExportFormat): void;
  setBitDepth(depth: WavBitDepth): void;
  exporter: UseSongExportResult;
  push(href: string): void;
}

/** Seconds the export covers: the song, plus the tail that lets the last notes ring out. */
function exportSeconds(song: Song): number {
  return rowsToSeconds(resolveSongEndRow(song), song.tempo) + RELEASE_TAIL_TICKS / RENDER_FRAME_RATE;
}

export function useExportAgentTools(state: ExportAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const song = () => {
    const current = latest.current.song;
    if (current) return current;
    throw new AgentToolError("conflict", latest.current.error ?? "The song is still loading.");
  };

  useAgentTools(
    EXPORT_SPECS,
    {
      chiptune_get_export_options: () => {
        const current = song();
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
          vgm = { failure: caught instanceof Error ? caught.message : "Too long to log." };
        }
        return {
          song: describeSong(current),
          seconds: Math.round(seconds * 10) / 10,
          sampleRate: EXPORT_SAMPLE_RATE,
          wavBytes: Object.fromEntries(([8, 16, 24] as const).map((depth) => [depth, estimateWavBytes(frames, 2, depth)])),
          stemFiles: files,
          vgm,
        };
      },
      chiptune_export_song: async ({ format, bitDepth, download }, ctx) => {
        const current = song();
        const depth = Number(bitDepth ?? 16) as WavBitDepth;
        ctx.commit(() => {
          latest.current.setFormat(format);
          latest.current.setBitDepth(depth);
        });

        if (format === "wav" || format === "stems") {
          if (!download) {
            throw new AgentToolError("invalid-input", "WAV files run to megabytes, too big to return; pass download: true to save them.");
          }
          const { exporter } = latest.current;
          const stop = () => latest.current.exporter.cancel();
          ctx.signal.addEventListener("abort", stop, { once: true });
          try {
            await exporter.exportWav(current, { bitDepth: depth, stems: format === "stems" });
            // The hook reports the outcome through state, so read it once rendered.
            await ctx.waitFor(() => !latest.current.exporter.isExporting, { what: "the export to finish" });
          } finally {
            ctx.signal.removeEventListener("abort", stop);
          }
          const failure = latest.current.exporter.error;
          if (failure) throw new AgentToolError("failed", failure);
          return { format, bitDepth: depth, files: format === "stems" ? current.tracks.length : 1, downloaded: true };
        }

        if (download) {
          ctx.commit(() => {
            if (format === "midi") latest.current.exporter.exportMidi(current);
            else latest.current.exporter.exportVgm(current);
          });
          const failure = latest.current.exporter.error;
          if (failure) throw new AgentToolError("failed", failure);
          return { format, downloaded: true };
        }

        const built = format === "midi" ? { files: [buildMidiFile(current)] } : buildVgmFiles(current);
        if ("error" in built && built.error) throw new AgentToolError("conflict", built.error);
        return { format, files: await Promise.all(built.files.map((file) => fileOutput(file.bytes, { name: file.name, type: file.mime }))) };
      },
      chiptune_go_to: goToBinding(state.push),
    },
    { ready: state.song !== null || state.error !== null },
  );
}
