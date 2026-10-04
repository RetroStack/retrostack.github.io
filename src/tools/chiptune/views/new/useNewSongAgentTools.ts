/**
 * The New Song page's agent tools: the templates, and creating from one.
 *
 * @module tools/chiptune/views/new/useNewSongAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { NEW_SONG_SPECS } from "@/tools/chiptune/lib/agent/library/specs";
import { chiptunePageHref, goToBinding } from "@/tools/chiptune/lib/agent/navigation";
import { findTemplate, SONG_TEMPLATES } from "@/tools/chiptune/lib/content/templates";
import { createSongFromTemplate } from "@/tools/chiptune/lib/library/songActions";

/** A tempo anyone can tap along to, and the one most tutorials assume. */
export const DEFAULT_NEW_SONG_BPM = 120;

export function useNewSongAgentTools(push: (href: string) => void): void {
  useAgentTools(NEW_SONG_SPECS, {
    chiptune_list_templates: () =>
      SONG_TEMPLATES.map((template) => ({ id: template.id, name: template.name, description: template.description, holds: template.summary })),
    chiptune_create_song: async ({ template, name, bpm }) => {
      const chosen = findTemplate(template);
      if (!chosen) throw new AgentToolError("not-found", `No template "${template}" (see chiptune_list_templates).`);
      const id = await createSongFromTemplate(chosen, name ?? "Untitled Song", bpm ?? DEFAULT_NEW_SONG_BPM);
      return navigateAfterCall(push, chiptunePageHref("edit", id), { id });
    },
    chiptune_go_to: goToBinding(push),
  });
}
