/**
 * Substitution Finder.
 *
 * Name the part that is in the board and it says what else fits the socket,
 * and what has to change to make each one work - straight swaps, bigger ROMs
 * whose extra address lines you ground, and parts that need a carrier and a
 * couple of cuts.
 *
 * Everything here runs in the browser over public/data/corpus/footprints.json.
 * There is no backend, and the answers are computed rather than looked up, so
 * a part nobody has written an adapter note for still gets one.
 *
 * @module tools/substitute-finder/views/Page
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageLayout } from "@/layout/PageLayout";
import { Button } from "@/core/components/Button";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { DipPackageView, dipPinTableFromNames } from "@/core/components/dip/DipPackageView";
import { findSubstitutes, type Fit, type FitOutcome } from "@/tools/substitute-finder/lib/substitution/search";
import { PinMapLegend } from "@/tools/substitute-finder/views/components/PinMapLegend";
import { PinoutTier } from "@/tools/substitute-finder/views/components/PinoutTier";
import { annotationsFor } from "@/tools/substitute-finder/lib/annotations";
import { FIT_LIMIT, groupFits, OUTCOME_LABEL, partPinOne, socketPinOne } from "@/tools/substitute-finder/lib/fits";
import { useFinderAgentTools } from "@/tools/substitute-finder/views/useFinderAgentTools";
import {
  findPackages,
  FOOTPRINTS_LOAD_ERROR,
  loadFootprints,
  SEARCH_LIMIT,
  searchRows,
  toCandidate,
  toSocket,
  type FootprintRow,
} from "@/tools/substitute-finder/lib/load";
import { catalogHrefForKey } from "@/resources/catalog/lib/routes";

const OUTCOME_CLASS: Record<FitOutcome, string> = {
  "drop-in": "bg-retro-cyan/15 text-retro-cyan",
  "tie-off": "bg-retro-violet/20 text-retro-violet-text",
  adapter: "bg-retro-amber/15 text-retro-amber-text",
  rework: "bg-retro-pink/15 text-retro-pink",
};

function FitCard({ fit, socket }: { fit: Fit; socket: FootprintRow }) {
  const href = catalogHrefForKey(fit.candidate.key);
  const annotations = annotationsFor(fit);
  const [mapOpen, setMapOpen] = useState(false);
  return (
    <article className="card-retro p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-mono text-retro-cyan">
            {href ? (
              <Link href={href} className="hover:text-retro-pink transition-colors">
                {fit.candidate.part}
              </Link>
            ) : (
              fit.candidate.part
            )}
          </h3>
          {fit.candidate.description && (
            <p className="text-sm text-gray-300 mt-0.5">{fit.candidate.description}</p>
          )}
        </div>
        <div className="flex flex-shrink-0 flex-col items-end gap-1">
          <span className={`px-1.5 py-0.5 text-[10px] uppercase tracking-wider rounded ${OUTCOME_CLASS[fit.outcome]}`}>
            {OUTCOME_LABEL[fit.outcome]}
          </span>
          {/* It fits, which is all the outcome above says. An AND gate fits a NAND's socket. */}
          {!fit.sameFunction && (
            <span className="px-1.5 py-0.5 text-[10px] uppercase tracking-wider rounded bg-retro-amber/15 text-retro-amber-text">
              Different job
            </span>
          )}
        </div>
      </div>

      <dl className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px] text-gray-400">
        <div>
          <dt className="inline">Package </dt>
          <dd className="inline text-gray-300">DIP-{fit.candidate.pinCount}</dd>
        </div>
        {fit.needsCarrier && (
          <div>
            <dt className="inline">Lines up </dt>
            <dd className="inline text-gray-300">
              socket pin {socketPinOne(socket.pins, fit.candidate.pinCount, fit.offset)} → part pin{" "}
              {partPinOne(socket.pins, fit.candidate.pinCount, fit.offset)}
            </dd>
          </div>
        )}
        <div>
          <dt className="inline">Pins that match </dt>
          <dd className="inline text-gray-300">
            {fit.matched}/{socket.pins}
          </dd>
        </div>
        {fit.candidate.vendors && fit.candidate.vendors.length > 0 && (
          <div className="truncate max-w-64">
            <dt className="inline">Documented by </dt>
            <dd className="inline text-gray-300">{fit.candidate.vendors.join(", ")}</dd>
          </div>
        )}
      </dl>

      {/* What follows says what to cut. How far the pinout it is worked out from can be believed comes first. */}
      {fit.candidate.tier && <PinoutTier className="mt-2" part={fit.candidate.part} partKey={fit.candidate.key} tier={fit.candidate.tier} />}

      {fit.tieOffs.length > 0 && (
        <div className="mt-3">
          <h4 className="text-[10px] uppercase tracking-wider text-retro-violet-text mb-1">Tie off</h4>
          <ul className="text-sm space-y-0.5">
            {fit.tieOffs.map((tie) => (
              <li key={tie.pin} className="text-gray-300">
                <span className="text-gray-400">pin {tie.pin}</span>{" "}
                <span className="font-mono text-gray-200">{tie.signal}</span>
                {" → "}
                <span className="font-mono text-retro-cyan">{tie.to}</span>
                <span className="text-xs text-gray-400"> · {tie.why}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {fit.reworks.length > 0 && (
        <div className="mt-3">
          <h4 className="text-[10px] uppercase tracking-wider text-retro-pink mb-1">Cut and rewire</h4>
          <ul className="text-sm space-y-0.5">
            {fit.reworks.map((rework, i) => (
              <li key={i} className="text-gray-300">
                {rework.socketPin !== null ? (
                  <>
                    <span className="text-gray-400">socket pin {rework.socketPin}</span> carries{" "}
                    <span className="font-mono text-gray-200">{rework.socketWants || "nothing"}</span>
                    {rework.candidatePin !== null && (
                      <>
                        , the part wants{" "}
                        <span className="font-mono text-gray-200">{rework.candidateGives || "nothing"}</span> there
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <span className="text-gray-400">pin {rework.candidatePin}</span>{" "}
                    <span className="font-mono text-gray-200">{rework.candidateGives}</span> hangs outside the socket
                    and has to be wired
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/*
        Built on open, not on render. A DIP-28 map is ~120 SVG elements and a
        result page carries up to 60 cards, so drawing them all up front cost
        more DOM than the rest of the page put together - for maps nobody had
        asked to see.
      */}
      <details className="mt-3" onToggle={(e) => setMapOpen(e.currentTarget.open)}>
        <summary className="text-[11px] text-gray-400 cursor-pointer hover:text-retro-cyan">
          {annotations.size > 0 ? "Pin map — what to cut and connect" : "Pin map"}
        </summary>
        {mapOpen && (
          <div className="mt-2">
            <DipPackageView
              className="w-full max-w-md mx-auto"
              table={dipPinTableFromNames(fit.candidate.pinCount, fit.candidate.names)}
              label={fit.candidate.part}
              annotations={annotations}
              title={`${fit.candidate.part} in a ${socket.part} socket`}
            />
            <PinMapLegend annotations={annotations} />
          </div>
        )}
      </details>
    </article>
  );
}

export function Page() {
  const [rows, setRows] = useState<FootprintRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [socket, setSocket] = useState<FootprintRow | null>(null);
  const [includeDifferentFunction, setIncludeDifferentFunction] = useState(false);

  /** Counts "Try again": a new number runs the fetch again. */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    loadFootprints()
      .then((loaded) => live && setRows(loaded))
      .catch((cause: unknown) => {
        console.error("Could not load the footprint table:", cause);
        if (live) setError(FOOTPRINTS_LOAD_ERROR);
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  /*
   * A link may name the part: "What else fits this socket" on every part of
   * the Datasheets page does, and nothing here read it, so each opened an
   * empty Finder. Once the table is there, the link's part is looked up as
   * typing it and choosing its match would: in the socket if it comes in one
   * package or the link says which, and otherwise its packages are listed.
   * Followed once per link (previous-value pattern, during render), so what
   * the reader does next is theirs.
   */
  const params = useSearchParams();
  const linkedPart = params.get("part")?.trim() || null;
  const linkedPins = params.get("pins");
  const link = linkedPart ? `${linkedPart}|${linkedPins ?? ""}` : null;
  const [followedLink, setFollowedLink] = useState<string | null>(null);
  if (rows && link !== followedLink) {
    setFollowedLink(link);
    if (linkedPart) {
      const packages = findPackages(rows, linkedPart);
      const row = linkedPins === null ? (packages.length === 1 ? packages[0] : null) : (packages.find((found) => found.pins === Number(linkedPins)) ?? null);
      setQuery(row?.part ?? packages[0]?.part ?? linkedPart);
      setSocket(row);
    }
  }

  /*
   * Both lists stop short: the matches at `SEARCH_LIMIT`, the substitutes at
   * `FIT_LIMIT`. All of each is found first, so that the page can say how
   * many there are. It used to give the number shown as the number there
   * were.
   */
  const allMatches = useMemo(() => (rows ? searchRows(rows, query, Infinity) : []), [rows, query]);
  const matches = useMemo(() => allMatches.slice(0, SEARCH_LIMIT), [allMatches]);

  const allFits = useMemo(() => {
    if (!rows || !socket) return [];
    return findSubstitutes(toSocket(socket), rows.map(toCandidate), { includeDifferentFunction });
  }, [rows, socket, includeDifferentFunction]);
  const fits = useMemo(() => allFits.slice(0, FIT_LIMIT), [allFits]);

  const grouped = useMemo(() => groupFits(fits), [fits]);

  const search = (text: string) => {
    setQuery(text);
    setSocket(null);
  };

  useFinderAgentTools({
    rows,
    loadError: error,
    socket,
    includeDifferentFunction,
    fits,
    found: allFits.length,
    search,
    choose: setSocket,
    setIncludeDifferentFunction,
  });

  return (
    <PageLayout
      title="Substitution Finder"
      titleColor="amber"
      description="What else fits this socket, and what has to change"
      backUrl="/tools"
      backText="Back to Tools"
    >
      <div className="card-retro p-4 mb-6">
        <label className="block text-sm text-gray-300 mb-2" htmlFor="socket-search">
          Which part is in the board?
        </label>
        <input
          id="socket-search"
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="2764, 6116, 74LS00..."
          aria-label="Search for the part in the socket"
          className="w-full px-3 py-2 bg-retro-navy/50 border border-retro-grid/50 rounded-lg text-sm text-gray-200 placeholder-gray-400 focus:border-retro-cyan/60 focus:outline-none"
        />

        {rows === null && !error && <p className="mt-3 text-sm text-gray-400">Loading the datasheet corpus…</p>}
        {error && (
          <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-retro-pink">
            <p>{error}</p>
            <Button
              variant="pink"
              size="sm"
              onClick={() => {
                setError(null);
                setAttempt((count) => count + 1);
              }}
            >
              Try again
            </Button>
          </div>
        )}
        {rows !== null && !socket && matches.length === 0 && query.trim().length >= 2 && (
          <p className="mt-3 text-sm text-gray-400" role="status">
            No part matches &quot;{query.trim()}&quot;.
          </p>
        )}

        {!socket && matches.length > 0 && (
          <ul className="mt-3 divide-y divide-retro-grid/30">
            {matches.map((row) => (
              <li key={`${row.key}-${row.pins}`}>
                <button
                  type="button"
                  onClick={() => setSocket(row)}
                  className="w-full text-left py-1.5 flex flex-wrap items-baseline gap-x-2 hover:text-retro-cyan"
                >
                  <span className="font-mono text-gray-200">{row.part}</span>
                  <span className="text-xs text-gray-400">DIP-{row.pins}</span>
                  <span className="text-sm text-gray-400 truncate">{row.description}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!socket && allMatches.length > matches.length && (
          <p className="mt-3 text-xs text-gray-400" role="status">
            {matches.length} of {allMatches.length} matches shown. Keep typing to narrow them down.
          </p>
        )}
      </div>

      {socket && (
        <>
          <div className="flex flex-col lg:flex-row gap-4 mb-6">
            <div className="card-retro p-4 lg:w-72 flex-shrink-0">
              <h2 className="text-sm font-ui uppercase tracking-wider text-retro-pink mb-3">In the socket</h2>
              <p className="font-mono text-retro-cyan">{socket.part}</p>
              <p className="text-sm text-gray-300 mt-0.5">{socket.description}</p>
              <PinoutTier className="mt-2" part={socket.part} partKey={socket.key} tier={socket.tier} />
              <div className="mt-3">
                <DipPackageView
                  className="w-full max-w-72 mx-auto"
                  table={dipPinTableFromNames(socket.pins, socket.names.split("|"))}
                  label={socket.part}
                  title={`${socket.part} DIP-${socket.pins} pinout`}
                />
              </div>
            </div>

            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <p className="text-xs text-gray-400">
                  {allFits.length} part{allFits.length === 1 ? "" : "s"} could stand in
                  {allFits.length > fits.length ? ` · the best ${fits.length} shown` : ""}
                </p>
                <label className="flex items-center gap-2 text-sm text-gray-300">
                  <ToggleSwitch
                    checked={includeDifferentFunction}
                    onChange={setIncludeDifferentFunction}
                    aria-label="Include parts that fit but do a different job"
                  />
                  Also show parts that fit but do a different job
                </label>
              </div>

              <p className="text-xs text-gray-400 mb-4">
                Worked out from pin roles in scanned databooks, not from anyone&apos;s adapter notes. Check it
                against the datasheet before you cut anything.
              </p>

              {grouped.length === 0 ? (
                <div className="py-12 text-center text-gray-400">
                  Nothing in the corpus fits this socket.{includeDifferentFunction ? "" : " Try the toggle above."}
                </div>
              ) : (
                grouped.map((group) => (
                  <section key={group.outcome} className="mb-6">
                    <h2 className="text-sm font-ui uppercase tracking-wider text-retro-pink mb-3">
                      {OUTCOME_LABEL[group.outcome]}{" "}
                      <span className="text-gray-400">({group.fits.length})</span>
                    </h2>
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                      {group.fits.map((fit) => (
                        <FitCard key={`${fit.candidate.key}-${fit.candidate.pinCount}`} fit={fit} socket={socket} />
                      ))}
                    </div>
                  </section>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </PageLayout>
  );
}
