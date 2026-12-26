/**
 * The Substitution Finder page's agent tools, bound to its state.
 *
 * Each tool does what the search box, a match in its list, or the toggle
 * does, then reads back what the page now shows. The page reports ready once
 * the footprint table has loaded, so a call that arrives first waits for it.
 *
 * @module tools/substitute-finder/views/useFinderAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { Fit } from "@/tools/substitute-finder/lib/substitution/search";
import { FINDER_SPECS } from "@/tools/substitute-finder/lib/agent/specs";
import { describeFit, groupFits, OUTCOME_LABEL, pinoutStanding } from "@/tools/substitute-finder/lib/fits";
import { findPackages, FOOTPRINTS_LOAD_ERROR, SEARCH_LIMIT, searchRows, type FootprintRow } from "@/tools/substitute-finder/lib/load";
import { useLatest } from "@/core/hooks/useLatest";

export interface FinderAgentState {
  rows: FootprintRow[] | null;
  loadError: string | null;
  socket: FootprintRow | null;
  includeDifferentFunction: boolean;
  fits: Fit[];
  /** Every part that fits, of which `fits` are the ones listed. */
  found: number;
  /** What typing in the search box does: the query, and no part chosen. */
  search(query: string): void;
  choose(row: FootprintRow): void;
  setIncludeDifferentFunction(value: boolean): void;
}

const describeRow = (row: FootprintRow) => ({ part: row.part, pins: row.pins, description: row.description ?? null });
/** The part in the socket as its card says it: with how far its pinout can be believed. */
const describeSocket = (row: FootprintRow) => ({ ...describeRow(row), ...pinoutStanding(row) });

export function useFinderAgentTools(state: FinderAgentState): void {
  const latest = useLatest(state);

  const loaded = (): FootprintRow[] => {
    const { rows, loadError } = latest.current;
    if (!rows) throw new AgentToolError("failed", loadError ?? FOOTPRINTS_LOAD_ERROR);
    return rows;
  };

  const chosen = (): FootprintRow => {
    const { socket } = latest.current;
    if (!socket) throw new AgentToolError("conflict", "No part is chosen; choose the part in the socket with finder_choose_part first.");
    return socket;
  };

  /** What the results column heads say: the count, and the parts under each outcome. */
  const summary = () => {
    const { socket, fits, found, includeDifferentFunction } = latest.current;
    return {
      socket: socket ? describeSocket(socket) : null,
      differentFunction: includeDifferentFunction,
      // `total` are listed, the best of the `found` that fit.
      total: fits.length,
      found,
      byOutcome: groupFits(fits).map((group) => ({ outcome: OUTCOME_LABEL[group.outcome], parts: group.fits.map((fit) => fit.candidate.part) })),
    };
  };

  useAgentTools(
    FINDER_SPECS,
    {
      finder_search_parts: ({ query }, ctx) => {
        const rows = loaded();
        ctx.commit(() => latest.current.search(query));
        const matching = searchRows(rows, query, Infinity);
        // `matches` are the ones the box lists, the best of the `found` that match.
        return { matches: matching.slice(0, SEARCH_LIMIT).map(describeRow), found: matching.length };
      },
      finder_choose_part: ({ part, pins }, ctx) => {
        const rows = loaded();
        const packages = findPackages(rows, part);
        const row = pins === undefined ? packages[0] : packages.find((candidate) => candidate.pins === pins);
        if (!row) {
          const near = searchRows(rows, part, 5).map((candidate) => `${candidate.part} (DIP-${candidate.pins})`);
          if (packages.length) throw new AgentToolError("not-found", `${part} comes as ${packages.map((candidate) => `DIP-${candidate.pins}`).join(", ")}, not DIP-${pins}.`);
          throw new AgentToolError("not-found", `No part ${part} in the corpus${near.length ? `; close: ${near.join(", ")}` : ""}.`);
        }
        if (pins === undefined && packages.length > 1) {
          throw new AgentToolError("invalid-input", `${part} comes as ${packages.map((candidate) => `DIP-${candidate.pins}`).join(", ")}; say which with pins.`);
        }
        // As typing the part and clicking its match does.
        ctx.commit(() => {
          latest.current.search(row.part);
          latest.current.choose(row);
        });
        return summary();
      },
      finder_set_options: ({ differentFunction }, ctx) => {
        chosen();
        ctx.commit(() => latest.current.setIncludeDifferentFunction(differentFunction));
        return summary();
      },
      finder_get_substitutes: ({ offset = 0, limit = 10 }) => {
        const socket = chosen();
        const { fits, found, includeDifferentFunction } = latest.current;
        const page = fits.slice(offset, offset + limit);
        return {
          socket: { ...describeSocket(socket), pinNames: socket.names.split("|") },
          differentFunction: includeDifferentFunction,
          total: fits.length,
          found,
          offset,
          substitutes: page.map((fit) => describeFit(fit, socket)),
          nextOffset: offset + page.length < fits.length ? offset + page.length : null,
        };
      },
    },
    { ready: state.rows !== null || state.loadError !== null },
  );
}
