import Link from "next/link";
import type { ExternalLink, SiteLink } from "@/systems/trs80-model-i/lib/links";
import { ExternalAnchor } from "@/systems/trs80-model-i/views/components/Section";

/** A titled list of links, each with what it is; one block of the links section. */
export function LinkList({ title, links }: { title: string; links: readonly (ExternalLink | SiteLink)[] }) {
  return (
    <div className="mb-6 break-inside-avoid">
      <h3 className="mb-2 text-sm font-medium text-text-primary">{title}</h3>
      <ul className="space-y-2">
        {links.map((link) => (
          <li key={"url" in link ? link.url : link.href} className="text-sm">
            {"url" in link ? (
              <ExternalAnchor href={link.url}>{link.label}</ExternalAnchor>
            ) : (
              <Link href={link.href} className="text-retro-cyan transition-colors hover:text-retro-pink">
                {link.label}
              </Link>
            )}
            <span className="text-text-secondary"> — {link.description}</span>
            {"note" in link && link.note && <p className="mt-0.5 text-xs text-retro-amber-text">{link.note}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
