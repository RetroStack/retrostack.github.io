"use client";

import { useSyncExternalStore } from "react";

import { isDebugEnabled } from "@/core/lib/log";
import type { PlaybackStats } from "@/tools/chiptune/lib/playback/types";

/** The query string does not change without a navigation that remounts this. */
const subscribeNever = () => () => {};

const readDebugFlag = () => isDebugEnabled("audio");

/**
 * The `?debug=audio` overlay.
 *
 * The architecture note commits to measuring the buffer queue rather than
 * assuming it works: if underruns appear, the levers are longer chunks, then a
 * lower quality tier, then the AudioWorklet upgrade path. This is where those
 * numbers come from on the machine that actually has the problem.
 */
export function AudioDebugHud({ stats, quality, lastError = null }: { stats: PlaybackStats; quality: string; lastError?: string | null }) {
  // The server snapshot is `false`: the static export prerenders this page, and
  // there is no query string at build time.
  const enabled = useSyncExternalStore(subscribeNever, readDebugFlag, () => false);

  if (!enabled) return null;

  const healthy = stats.underruns === 0;

  return (
    <div
      role="status"
      aria-label="Audio debug"
      className="fixed bottom-4 right-4 z-50 rounded border border-retro-grid/50 bg-retro-navy/90 backdrop-blur-sm p-3 font-mono text-[10px] text-gray-300 shadow-xl"
    >
      <div className="mb-1 text-[10px] uppercase tracking-wider text-gray-400">Audio</div>
      <Row label="quality" value={quality} />
      <Row label="queue" value={String(stats.queueDepth)} />
      <Row label="pending" value={String(stats.pending)} />
      <Row
        label="underruns"
        value={String(stats.underruns)}
        className={healthy ? "text-retro-cyan" : "text-red-400"}
      />
      <Row label="render" value={`${stats.lastRenderMs.toFixed(1)} ms`} />
      <Row
        label="realtime"
        value={Number.isFinite(stats.realtimeRatio) ? `${stats.realtimeRatio.toFixed(1)}×` : "—"}
        className={stats.realtimeRatio >= 2 ? "text-retro-cyan" : "text-retro-amber"}
      />
      <Row label="last error" value={lastError ?? "none"} className={lastError ? "text-red-400" : "text-retro-cyan"} />
    </div>
  );
}

function Row({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-gray-400">{label}</span>
      <span className={className}>{value}</span>
    </div>
  );
}
