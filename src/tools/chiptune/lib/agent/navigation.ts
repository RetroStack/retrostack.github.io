/**
 * Moving between Chiptune Studio's pages, for agents.
 *
 * Every Chiptune page registers `chiptune_go_to`, so an agent can always
 * reach the library, a new song, import, or a song's editor or export page.
 * The site's own `site_navigate` only knows the library's route.
 *
 * @module tools/chiptune/lib/agent/navigation
 */

import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError } from "@/core/agent/lib/registry";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { CHIPTUNE_BASE_PATH, CHIPTUNE_EDIT_PATH } from "@/tools/chiptune/lib/toolConfig";

export const CHIPTUNE_PAGES = ["library", "new", "import", "edit", "export"] as const;
export type ChiptunePage = (typeof CHIPTUNE_PAGES)[number];

export const chiptuneGoTo = defineAgentTool({
  name: "chiptune_go_to",
  title: "Open a Chiptune page",
  description:
    "Open a Chiptune Studio page: the library, new song, import, or a song's editor or export page. Edit and export need id; export takes ids for several songs at once. Returns where it is going; that page's tools replace these.",
  inputSchema: s.object(
    {
      page: s.enumOf(CHIPTUNE_PAGES),
      id: s.string({ description: "The song, for edit and export: its id, or on the library page its exact name too", minLength: 1 }),
      ids: s.array(s.string({ minLength: 1 }), { description: "For export: several songs to export together, as the library's Export does for a selection", minItems: 1 }),
    },
    { required: ["page"] },
  ),
  effect: "navigate",
  untrustedOutput: true,
});

/** Where a Chiptune page lives. */
export function chiptunePageHref(page: ChiptunePage, id?: string): string {
  switch (page) {
    case "library":
      return `${CHIPTUNE_BASE_PATH}/`;
    case "new":
      return `${CHIPTUNE_BASE_PATH}/new/`;
    case "import":
      return `${CHIPTUNE_BASE_PATH}/import/`;
    case "edit":
      return `${CHIPTUNE_EDIT_PATH}/?id=${encodeURIComponent(id ?? "")}`;
    case "export":
      // One id, or several joined by commas, which the address keeps as they are.
      return `${CHIPTUNE_BASE_PATH}/export/?id=${(id ?? "").split(",").map(encodeURIComponent).join(",")}`;
  }
}

/**
 * The binding every Chiptune page gives `chiptune_go_to`. A page that holds
 * the song list passes `resolve`, which turns a song's id or exact name into
 * its id, or says why it cannot.
 */
export function goToBinding(push: (href: string) => void, resolve?: (idOrName: string) => string) {
  return ({ page, id, ids }: { page: ChiptunePage; id?: string; ids?: string[] }) => {
    // Several songs go to the export page as the library's own Export sends a selection: one list of ids.
    const wanted = page === "export" && ids?.length ? ids : id ? [id] : [];
    if ((page === "edit" || page === "export") && wanted.length === 0) {
      throw new AgentToolError("invalid-input", `Give the song's id to open its ${page} page (see chiptune_list_songs).`);
    }
    const resolved = wanted.map((entry) => (resolve ? resolve(entry) : entry));
    return navigateAfterCall(push, chiptunePageHref(page, resolved.length > 0 ? resolved.join(",") : undefined));
  };
}
