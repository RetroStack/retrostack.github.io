/**
 * Provenance badge for catalog sections.
 *
 * Confirmed sections show who confirmed them and when; unconfirmed ones show
 * the confidence and where the content came from, so every claim on a part
 * page is visibly sourced and can be confirmed progressively.
 *
 * @module resources/catalog/components/ProvenanceBadge
 */

import type { SectionProvenance } from "@/resources/catalog/lib/types";

export function ProvenanceBadge({ provenance }: { provenance: SectionProvenance | undefined }) {
  if (!provenance) return null;

  if (provenance.status === "confirmed") {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider bg-retro-cyan/15 text-retro-cyan"
        title={`Manually confirmed on ${provenance.date}`}
      >
        <span aria-hidden="true">✓</span> Confirmed {provenance.date}
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider bg-retro-amber/15 text-retro-amber-text"
      title={`Not yet manually confirmed - ${provenance.confidence} confidence, from ${provenance.source}`}
    >
      Unconfirmed · {provenance.confidence} · {provenance.source}
    </span>
  );
}
