/**
 * Every Substitution Finder feature, and the agent tool that serves it.
 *
 * The page has no catalogue the compiler can see, so its features are
 * listed by hand: the search, the choice, the toggle and what each result
 * card shows.
 *
 * @module tools/substitute-finder/lib/agent/coverage
 */

import type { AgentCoverageMap, SurfaceToolName } from "@/core/agent/lib/coverage";
import type { AGENT_SURFACES } from "@/tools/substitute-finder/lib/agent/specs";

type ToolName = SurfaceToolName<typeof AGENT_SURFACES>;

type FinderFeature =
  | "search"
  | "choose-socket"
  | "different-function-toggle"
  | "socket-pinout"
  | "fit-cards"
  | "line-up"
  | "tie-offs"
  | "reworks"
  | "pin-map"
  | "catalog-link"
  | "pinout-tier"
  | "datasheets-link";

const FEATURES: AgentCoverageMap<FinderFeature, ToolName> = {
  search: { tool: "finder_search_parts" },
  "choose-socket": { tool: "finder_choose_part" },
  "different-function-toggle": { tool: "finder_set_options" },
  "socket-pinout": { tool: "finder_get_substitutes", op: "socket.pinNames" },
  "fit-cards": { tool: "finder_get_substitutes" },
  "line-up": { tool: "finder_get_substitutes", op: "lineUp" },
  "tie-offs": { tool: "finder_get_substitutes", op: "tieOffs" },
  reworks: { tool: "finder_get_substitutes", op: "reworks" },
  "pin-map": { tool: "finder_get_substitutes", op: "the tie-offs and cuts the map draws" },
  "catalog-link": { tool: "finder_get_substitutes", op: "catalog" },
  "pinout-tier": { tool: "finder_get_substitutes", op: "tier and tierNote, on the socket and on each substitute" },
  "datasheets-link": { tool: "finder_get_substitutes", op: "datasheets" },
};

export const AGENT_COVERAGE = { features: FEATURES };
