/**
 * How far a part's pinout can be believed.
 *
 * The corpus says of every pinout how its sheets stand on it: two vendors
 * agreeing, one sheet alone, or sheets that contradict each other. The search
 * works from one reading of those sheets, so a card that lists what to cut
 * says which kind of reading that was, and leads to all of them.
 *
 * @module tools/substitute-finder/views/components/PinoutTier
 */
import Link from "next/link";
import { datasheetsHrefForKey } from "@/resources/catalog/lib/routes";
import { TIER_CLASS, TIER_NOTE, type ConsensusTier } from "@/resources/datasheets/lib/load";

export interface PinoutTierProps {
  /** The part as it is written, for the link's name */
  part: string;
  /** The corpus's key for the part, which the Datasheets page opens it by */
  partKey: string;
  tier: ConsensusTier;
  className?: string;
}

export function PinoutTier({ part, partKey, tier, className = "" }: PinoutTierProps) {
  return (
    <p className={`text-[11px] text-gray-400 ${className}`}>
      Pinout{" "}
      <span className={`px-1.5 py-0.5 text-[10px] uppercase tracking-wider rounded ${TIER_CLASS[tier]}`}>{tier}</span>{" "}
      <span>{TIER_NOTE[tier]}</span>{" "}
      {/* A page of results has this link on every card: its name says whose readings. */}
      <Link
        href={datasheetsHrefForKey(partKey)}
        aria-label={`Every vendor's reading of ${part}`}
        className="whitespace-nowrap text-retro-cyan hover:text-retro-pink transition-colors"
      >
        Every vendor&apos;s reading →
      </Link>
    </p>
  );
}
