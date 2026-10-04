/**
 * The shared-link page's agent tools: what the link holds, and keeping it.
 *
 * @module tools/chiptune/views/shared/useSharedSongAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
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
  push(href: string): void;
  toast: ToastContextType;
}

export function useSharedSongAgentTools(state: SharedSongAgentState): void {
  const shared = () => {
    if (state.song) return state.song;
    throw new AgentToolError("conflict", state.error ?? "This page's link holds no song.");
  };

  useAgentTools(
    SHARED_SPECS,
    {
      chiptune_get_shared_song: () => describeSong(shared()),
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
