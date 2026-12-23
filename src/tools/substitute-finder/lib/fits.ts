/**
 * What the page says about each substitute: its outcome's name, where the
 * part lines up in the socket, and the order the outcomes are listed in.
 *
 * The result cards and the agent tools both read these, so an agent hears
 * what a reader sees.
 *
 * @module tools/substitute-finder/lib/fits
 */
import { CATALOG_SLUGS } from "@/resources/catalog/lib/data/slugs";
import type { Fit, FitOutcome } from "@/resources/catalog/lib/substitution/search";
import type { FootprintRow } from "@/tools/substitute-finder/lib/load";

export const OUTCOME_LABEL: Record<FitOutcome, string> = {
  "drop-in": "Drop-in",
  "tie-off": "Tie off a pin or two",
  adapter: "Needs a carrier",
  rework: "Needs cuts",
};

export const OUTCOME_ORDER: FitOutcome[] = ["drop-in", "tie-off", "adapter", "rework"];

/** How many substitutes the search returns at most. */
export const FIT_LIMIT = 60;

export function catalogHref(key: string): string | null {
  const slug = key.toLowerCase();
  return CATALOG_SLUGS.has(slug) ? `/resources/components/${slug}` : null;
}

/**
 * Which pins meet when the part goes in, said in both directions.
 *
 * `Fit.offset` positions the *smaller* package inside the larger, and the
 * candidate is never the smaller one - a part short of the socket spends the
 * rework budget on uncovered pins and never ranks. So a bigger part overhangs
 * the socket upward, and "sits N rows down" described the wrong package.
 */
export function socketPinOne(socketPins: number, candidatePins: number, offset: number): number {
  return candidatePins >= socketPins ? 1 : 1 + offset;
}

export function partPinOne(socketPins: number, candidatePins: number, offset: number): number {
  return candidatePins >= socketPins ? 1 + offset : 1;
}

/** The fits under each outcome, in the order the page lists them; empty outcomes left out. */
export function groupFits(fits: readonly Fit[]): { outcome: FitOutcome; fits: Fit[] }[] {
  return OUTCOME_ORDER.map((outcome) => ({ outcome, fits: fits.filter((f) => f.outcome === outcome) })).filter((group) => group.fits.length > 0);
}

/** One fit as its card says it, for an agent. */
export function describeFit(fit: Fit, socket: FootprintRow) {
  return {
    part: fit.candidate.part,
    description: fit.candidate.description ?? null,
    outcome: OUTCOME_LABEL[fit.outcome],
    // False for a part that fits and does a different job: its card says so.
    sameFunction: fit.sameFunction,
    package: `DIP-${fit.candidate.pinCount}`,
    lineUp: fit.needsCarrier
      ? { socketPin: socketPinOne(socket.pins, fit.candidate.pinCount, fit.offset), partPin: partPinOne(socket.pins, fit.candidate.pinCount, fit.offset) }
      : null,
    pinsMatched: `${fit.matched}/${socket.pins}`,
    documentedBy: fit.candidate.vendors ?? [],
    tieOffs: fit.tieOffs,
    reworks: fit.reworks,
    catalog: catalogHref(fit.candidate.key),
  };
}
