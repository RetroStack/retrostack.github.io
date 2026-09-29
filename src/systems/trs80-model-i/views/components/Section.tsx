import type { ReactNode } from "react";
import type { ExternalLink } from "@/systems/trs80-model-i/lib/links";

/** One section of the page, under its own heading. */
export function Section({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 text-lg font-medium text-text-primary">
        {title}
      </h2>
      {intro && <p className="mb-4 max-w-3xl text-sm text-text-secondary">{intro}</p>}
      {children}
    </section>
  );
}

/** A link off the site, opening in a new tab. */
export function ExternalAnchor({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`text-retro-cyan transition-colors hover:text-retro-pink ${className}`}>
      {children}
      <span aria-hidden="true"> ↗</span>
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** Where a claim comes from, each source once. */
export function Sources({ sources, className = "" }: { sources: readonly ExternalLink[]; className?: string }) {
  const unique = sources.filter((source, index) => sources.findIndex((other) => other.url === source.url) === index);
  return (
    <p className={`text-xs text-text-muted ${className}`}>
      {unique.length === 1 ? "Source: " : "Sources: "}
      {unique.map((source, index) => (
        <span key={source.url}>
          {index > 0 && ", "}
          <ExternalAnchor href={source.url}>{source.label}</ExternalAnchor>
        </span>
      ))}
    </p>
  );
}
