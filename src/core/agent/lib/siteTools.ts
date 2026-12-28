/**
 * The site's own agent tools: what is here, and going there.
 *
 * Every other tool belongs to a page and leaves with it. These live at the
 * root, in `AgentHost`, so an agent can always find its way: list the pages,
 * then open the one whose tools it needs. The third reads how the site
 * stands in this browser, which is no page's own either.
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
const PAGE_NAMES = sitePages().map((page) => page.label) as [string, ...string[]];

/** The route of the page a call names, by its name or its route; null when it names neither, or both. */
export function navigationTarget(input: { page?: string; route?: string }): string | null {
  if ((input.page === undefined) === (input.route === undefined)) return null;
  return input.route ?? sitePages().find((page) => page.label === input.page)?.route ?? null;
}

export const siteListTools = defineAgentTool({
  name: "site_list_tools",
  title: "List the site's pages",
  description:
    "List RetroStack's pages and tools with what each does and its route. A page with an agentPrefix serves agent tools named <agentPrefix>_...; open it with site_navigate to use them.",
  inputSchema: s.object({}),
  effect: "read",
  untrustedOutput: true,
});

export const siteNavigate = defineAgentTool({
  name: "site_navigate",
  title: "Open a page",
  description:
    "Open a page of the site by its name or route; its tools replace the current page's. Give page or route, not both. Resolves once the page's tools are registered, and returns their names.",
  // A small model names the page the user named more surely than it recalls a route.
  inputSchema: s.object({
    page: s.enumOf(PAGE_NAMES, { description: "The page's name, as the user would say it" }),
    route: s.enumOf(ROUTES, { description: `Or its route: ${sitePages().map((page) => `${page.route} (${page.label})`).join(", ")}` }),
  }),
  effect: "navigate",
  untrustedOutput: false,
});

export const siteGetDiagnostics = defineAgentTool({
  name: "site_get_diagnostics",
  title: "Read this browser's diagnostics",
  description:
    "Read the site's build, its storage and what this browser can do, as About This Browser shows them. What a bug report needs: the build, the page without its query, the user agent, the storage in use and whether it is protected from eviction, how Files stores its files, WebGPU and WebMCP, with notes on what a missing one costs.",
  inputSchema: s.object({}),
  effect: "read",
  // The user agent is the browser's own words.
  untrustedOutput: true,
});

export const SITE_TOOLS = [siteListTools, siteNavigate, siteGetDiagnostics] as const;

/** A route whose page registers tools of its own, which site_navigate waits for. */
export function servesTools(route: string): boolean {
  return route.startsWith("/tools/");
}
