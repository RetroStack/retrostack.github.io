/**
 * The site's own agent tools: what is here, and going there.
 *
 * Every other tool belongs to a page and leaves with it. These two live at
 * the root, in `AgentHost`, so an agent can always find its way: list the
 * pages, then open the one whose tools it needs.
 *
 * @module core/agent/lib/siteTools
 */

import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { NAV_ITEMS, type NavItem } from "@/core/lib/constants";

/** The prefix of the site tools, which no tool's `agentPrefix` may take. */
export const SITE_PREFIX = "site";

export interface SitePage {
  route: string;
  label: string;
  description: string;
  /** The navigation section it is listed under. */
  section: string;
  /** The prefix of the agent tools this page serves, for tools. */
  agentPrefix?: string;
}

/** Every enabled page in the site's navigation, in its order. */
export function sitePages(items: readonly NavItem[] = NAV_ITEMS): SitePage[] {
  const pages: SitePage[] = [];
  for (const item of items) {
    if (!item.enabled) continue;
    pages.push({
      route: item.href,
      label: item.label,
      description: item.href === "/" ? "The front page" : `Overview of ${item.label}`,
      section: item.label,
    });
    for (const child of item.children ?? []) {
      if (!child.enabled) continue;
      pages.push({
        route: child.href,
        label: child.label,
        description: child.description,
        section: item.label,
        ...(child.agentPrefix ? { agentPrefix: child.agentPrefix } : {}),
      });
    }
  }
  return pages;
}

const ROUTES = sitePages().map((page) => page.route) as [string, ...string[]];

export const siteListTools = defineAgentTool({
  name: "site_list_tools",
  title: "List the site's pages",
  description:
    "List RetroStack's pages and tools with what each does and its route. A page with an agentPrefix serves agent tools named <agentPrefix>_...; open it with site_navigate to use them.",
  inputSchema: s.object({}),
  effect: "read",
});

export const siteNavigate = defineAgentTool({
  name: "site_navigate",
  title: "Open a page",
  description:
    "Open a page of the site by its route; its tools replace the current page's. Resolves once the page's tools are registered, and returns their names.",
  // Each route beside its page's name, so the page the user names leads to its route.
  inputSchema: s.object(
    { route: s.enumOf(ROUTES, { description: `The page to open: ${sitePages().map((page) => `${page.route} (${page.label})`).join(", ")}` }) },
    { required: ["route"] },
  ),
  effect: "navigate",
});

export const SITE_TOOLS = [siteListTools, siteNavigate] as const;

/** A route whose page registers tools of its own, which site_navigate waits for. */
export function servesTools(route: string): boolean {
  return route.startsWith("/tools/");
}
