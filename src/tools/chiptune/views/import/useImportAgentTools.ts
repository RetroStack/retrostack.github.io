/**
 * The Import page's agent tool: a song file or a share link, in.
 *
 * It takes the page's own path: decode, report any repairs on the page and
 * hold the song back until they are accepted, then save it and open it.
 *
 * @module tools/chiptune/views/import/useImportAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { readFileArgument } from "@/core/agent/lib/files";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { ToastContextType } from "@/core/components/toast/ToastProvider";
import { IMPORT_SPECS } from "@/tools/chiptune/lib/agent/library/specs";
import { chiptunePageHref, goToBinding } from "@/tools/chiptune/lib/agent/navigation";
import { decodeShareUrl, decodeSongFile } from "@/tools/chiptune/lib/export/songFile";
import { saveImportedSong } from "@/tools/chiptune/lib/library/songActions";
import type { ValidationIssue } from "@/tools/chiptune/lib/model/validate";
import type { Song } from "@/tools/chiptune/lib/types";
import { errorMessage } from "@/core/lib/errors";

/** What the page shows after an attempt: an error, or the repairs and the song held back for them. */
export interface ImportOutcome {
  error: string | null;
  issues: ValidationIssue[];
  repaired: Song | null;
}

export interface ImportAgentState {
  show(outcome: ImportOutcome): void;
  push(href: string): void;
  toast: ToastContextType;
}

export function useImportAgentTools(state: ImportAgentState): void {
  useAgentTools(IMPORT_SPECS, {
    chiptune_import_song: async ({ file, link, repair }, ctx) => {
      if ((file === undefined) === (link === undefined)) {
        throw new AgentToolError("invalid-input", "Give either file or link, not both and not neither.");
      }
      ctx.commit(() => state.show({ error: null, issues: [], repaired: null }));
      let decoded: { song: Song; issues: ValidationIssue[] };
      try {
        decoded = file ? decodeSongFile(new TextDecoder().decode((await readFileArgument(file)).bytes)) : decodeShareUrl(link as string);
      } catch (caught) {
        if (caught instanceof AgentToolError) throw caught;
        const message = errorMessage(caught, "Could not read that song.");
        ctx.commit(() => state.show({ error: message, issues: [], repaired: null }));
        throw new AgentToolError("invalid-input", message);
      }
      if (decoded.issues.length > 0 && !repair) {
        ctx.commit(() => state.show({ error: null, issues: decoded.issues, repaired: decoded.song }));
        return { imported: false, repairs: decoded.issues.map(({ path, message }) => ({ path, message })) };
      }
      const id = await saveImportedSong(decoded.song);
      state.toast.success("Song imported");
      return navigateAfterCall(state.push, chiptunePageHref("edit", id), { imported: true, id });
    },
    chiptune_go_to: goToBinding(state.push),
  });
}
