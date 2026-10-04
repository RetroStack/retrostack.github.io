/**
 * The Substitution Finder page's agent tools, bound to its state.
 *
 * Each tool does what the search box, a match in its list, or the toggle
 * does, then reads back what the page now shows. The page reports ready once
 * the footprint table has loaded, so a call that arrives first waits for it.
 *
 * @module tools/substitute-finder/views/useFinderAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { AgentToolError } from "@/core/agent/lib/registry";
import type { Fit } from "@/resources/catalog/lib/substitution/search";
import { FINDER_SPECS } from "@/tools/substitute-finder/lib/agent/specs";
import { describeFit, groupFits, OUTCOME_LABEL } from "@/tools/substitute-finder/lib/fits";
import { searchRows, type FootprintRow } from "@/tools/substitute-finder/lib/load";

export interface FinderAgentState {
  rows: FootprintRow[] | null;
  loadError: string | null;
  socket: FootprintRow | null;
  includeDifferentFunction: boolean;
  fits: Fit[];
  /** What typing in the search box does: the query, and no part chosen. */
  search(query: string): void;
  choose(row: FootprintRow): void;
  setIncludeDifferentFunction(value: boolean): void;
}

const describeRow = (row: FootprintRow) => ({ part: row.part, pins: row.pins, description: row.description ?? null });

export function useFinderAgentTools(state: FinderAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  const loaded = (): FootprintRow[] => {
    const { rows, loadError } = latest.current;
    if (!rows) throw new AgentToolError("failed", `The footprint table could not be loaded (${loadError ?? "it is still loading"}). Reload to try again.`);
    return rows;
  };

  const chosen = (): FootprintRow => {
    const { socket } = latest.current;
    if (!socket) throw new AgentToolError("conflict", "No part is chosen; choose the part in the socket with finder_choose_part first.");
    return socket;
  };

  /** What the results column heads say: the count, and the parts under each outcome. */
  const summary = () => {
    const { socket, fits, includeDifferentFunction } = latest.current;
    return {
      socket: socket ? describeRow(socket) : null,
      differentFunction: includeDifferentFunction,
      total: fits.length,
      byOutcome: groupFits(fits).map((group) => ({ outcome: OUTCOME_LABEL[group.outcome], parts: group.fits.map((fit) => fit.candidate.part) })),
    };
  };

  useAgentTools(
    FINDER_SPECS,
    {
      finder_search_parts: ({ query }, ctx) => {
        const rows = loaded();
        ctx.commit(() => latest.current.search(query));
        return { matches: searchRows(rows, query).map(describeRow) };
      },
      finder_choose_part: ({ part, pins }, ctx) => {
        const rows = loaded();
        const wanted = part.trim().toUpperCase();
        const packages = rows.filter((row) => row.part.toUpperCase() === wanted || row.key === wanted);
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
        const { fits, includeDifferentFunction } = latest.current;
        const page = fits.slice(offset, offset + limit);
        return {
          socket: { ...describeRow(socket), pinNames: socket.names.split("|") },
          differentFunction: includeDifferentFunction,
          total: fits.length,
          offset,
          substitutes: page.map((fit) => describeFit(fit, socket)),
          nextOffset: offset + page.length < fits.length ? offset + page.length : null,
        };
      },
    },
    { ready: state.rows !== null || state.loadError !== null },
  );
}
