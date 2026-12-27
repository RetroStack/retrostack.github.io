/**
 * The shared-link page's agent tools: what the link holds, hearing it, and keeping it.
 *
 * @module tools/chiptune/views/shared/useSharedSongAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { ensureUserActivation } from "@/core/agent/lib/activation";
import { useLatest } from "@/core/hooks/useLatest";
import type { UsePlaybackResult } from "@/tools/chiptune/hooks/usePlayback";
import { NO_AUDIO } from "@/tools/chiptune/lib/playback/engine";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { ToastContextType } from "@/core/components/toast/ToastProvider";
import { describeSong } from "@/tools/chiptune/lib/agent/describe";
import { SHARED_SPECS } from "@/tools/chiptune/lib/agent/library/specs";
import { chiptunePageHref, goToBinding } from "@/tools/chiptune/lib/agent/navigation";
import { saveImportedSong } from "@/tools/chiptune/lib/library/songActions";
import type { Song } from "@/tools/chiptune/lib/types";

export interface SharedSongAgentState {
  song: Song | null;
  error: string | null;
  /** The page's own playback: what its Play button starts. */
  playback: Pick<UsePlaybackResult, "play" | "stop" | "isPlaying" | "lastError">;
  push(href: string): void;
  toast: ToastContextType;
}

export function useSharedSongAgentTools(state: SharedSongAgentState): void {
  // Read after a wait, where the render the call began in is no longer the page's.
  const latest = useLatest(state);
  const shared = () => {
    if (state.song) return state.song;
    throw new AgentToolError("conflict", state.error ?? "This page's link holds no song.");
  };

  useAgentTools(
    SHARED_SPECS,
    {
      chiptune_get_shared_song: () => describeSong(shared()),
      chiptune_play_shared_song: async ({ action }, ctx) => {
        const song = shared();
        if (action === "stop") {
          latest.current.playback.stop();
          return { playing: false };
        }
        // The page's Play is off for a song with nothing in it.
        if (song.tracks.length === 0) throw new AgentToolError("conflict", "The song has no tracks to play.");
        ensureUserActivation("play the song", (message) => latest.current.toast.info(message));
        await latest.current.playback.play();
        // Started, or said why not: a browser with no audio to give does not start.
        await ctx.waitFor(() => latest.current.playback.isPlaying || latest.current.playback.lastError !== null, { what: "the song to start" });
        const stopped = latest.current.playback.lastError;
        if (stopped !== null) throw new AgentToolError(stopped === NO_AUDIO ? "unavailable" : "failed", stopped);
        return { playing: true };
      },
      chiptune_save_shared_song: async () => {
        const id = await saveImportedSong(shared());
        state.toast.success("Song added to your library");
        return navigateAfterCall(state.push, chiptunePageHref("edit", id), { id });
      },
      chiptune_go_to: goToBinding(state.push),
    },
    { ready: state.song !== null || state.error !== null },
  );
}
