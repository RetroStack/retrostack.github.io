/**
 * The Substitution Finder's agent tools.
 *
 * The page only answers questions: what is in the socket, and what else
 * fits it. Nothing it does can be lost, so its tools change only what it
 * shows.
 *
 * @module tools/substitute-finder/lib/agent/specs
 */

import type { AgentSurfaces } from "@/core/agent/lib/coverage";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { FIT_LIMIT } from "@/tools/substitute-finder/lib/fits";
import { SEARCH_LIMIT } from "@/tools/substitute-finder/lib/load";

export const finderSearchParts = defineAgentTool({
  name: "finder_search_parts",
  title: "Search for a part",
  description:
    `Search the datasheet corpus for the part in the socket, as typing in the search box does. Returns the best ${SEARCH_LIMIT} matches, once per package, and how many were found.`,
  inputSchema: s.object({ query: s.string({ minLength: 2, maxLength: 100, description: "A part number or words from its description, such as 2764 or 74LS00" }) }, { required: ["query"] }),
  effect: "view",
  untrustedOutput: true,
});

export const finderChoosePart = defineAgentTool({
  name: "finder_choose_part",
  title: "Choose the part in the socket",
  description:
    "Choose the part in the socket, as picking it from the search does, and list what else fits. Give the part number; pins picks a package when it has several.",
  inputSchema: s.object(
    {
      part: s.string({ minLength: 1, maxLength: 100, description: "The part number, as finder_search_parts lists it" }),
      pins: s.integer({ minimum: 4, maximum: 64, description: "The package's pin count, when the part comes in several" }),
    },
    { required: ["part"] },
  ),
  effect: "view",
  untrustedOutput: true,
});

export const finderSetOptions = defineAgentTool({
  name: "finder_set_options",
  title: "Include other jobs",
  description: "Also list parts that fit the socket but do a different job, as the page's toggle does. Returns the substitutes it now lists.",
  inputSchema: s.object({ differentFunction: s.boolean({ description: "Also list parts that fit but do a different job" }) }, { required: ["differentFunction"] }),
  effect: "view",
  untrustedOutput: true,
});

export const finderGetSubstitutes = defineAgentTool({
  name: "finder_get_substitutes",
  title: "Read the substitutes",
  description: `Read the part in the socket and what else fits it, best first, with each card's detail. Outcome, whether it does the same job, line-up, pins to tie off and cuts, and how far the datasheets agree on each pinout (tier, tierNote), with the page that shows every sheet's reading; the best ${FIT_LIMIT} of the found, a page at a time.`,
  inputSchema: s.object({
    offset: s.integer({ minimum: 0, description: "The first substitute to return (default 0)" }),
    limit: s.integer({ minimum: 1, maximum: FIT_LIMIT, description: "How many to return (default 10)" }),
  }),
  effect: "read",
  untrustedOutput: true,
});

export const FINDER_SPECS = [finderSearchParts, finderChoosePart, finderSetOptions, finderGetSubstitutes] as const;

export const AGENT_SURFACES = { "/tools/substitute-finder": FINDER_SPECS } satisfies AgentSurfaces;
