/**
 * Component Catalog - part detail view.
 *
 * Everything the catalog knows about one part: package graphic and pinout
 * table, how it works, function table, specs, vendor part numbers, vetted
 * datasheets, replacements and the simulator deep link - each section under
 * its provenance badge.
 *
 * @module resources/catalog/views/part/Page
 */

import Link from "next/link";
import { PageLayout } from "@/layout/PageLayout";
import { DipPackageView, dipPinTableFromNames } from "@/core/components/dip/DipPackageView";
import { ProvenanceBadge } from "@/resources/catalog/components/ProvenanceBadge";
import { REPLACEMENT_INDEX } from "@/resources/catalog/lib/catalog";
import { resolveReplacements } from "@/resources/catalog/lib/replacements";
import type { ComponentEntry, ProvenanceSection, ReplacementKind } from "@/resources/catalog/lib/types";
import { componentHref, datasheetsHrefForKey, finderHrefForKey } from "@/resources/catalog/lib/routes";
import { NewTabLink } from "@/core/components/NewTabLink";

const REPLACEMENT_KIND_LABELS: Record<ReplacementKind, string> = {
  "drop-in": "Drop-in",
  functional: "Functional",
  modern: "Modern",
};

const REPLACEMENT_KIND_CLASSES: Record<ReplacementKind, string> = {
  "drop-in": "bg-retro-cyan/15 text-retro-cyan",
  functional: "bg-retro-violet/20 text-retro-violet-text",
  modern: "bg-retro-pink/15 text-retro-pink",
};

function Section({
  title,
  entry,
  section,
  children,
}: {
  title: string;
  entry: ComponentEntry;
  section: ProvenanceSection;
  children: React.ReactNode;
}) {
  return (
    <section className="card-retro p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="text-sm font-ui uppercase tracking-wider text-retro-pink">{title}</h2>
        <ProvenanceBadge provenance={entry.provenance[section]} />
      </div>
      {children}
    </section>
  );
}

function PinoutTable({ entry }: { entry: ComponentEntry }) {
  if (!entry.pinout || !entry.pinCount) return null;
  const half = entry.pinCount / 2;
  const rows = Array.from({ length: half }, (_, i) => ({
    left: { number: i + 1, name: entry.pinout![i] },
    right: { number: entry.pinCount! - i, name: entry.pinout![entry.pinCount! - i - 1] },
  }));

  return (
    <table className="w-full text-sm font-mono">
      <thead>
        <tr className="text-[10px] uppercase tracking-wider text-gray-400">
          <th className="text-right pr-2 py-1 font-normal">Pin</th>
          <th className="text-left py-1 font-normal">Signal</th>
          <th className="text-right pr-2 py-1 font-normal">Pin</th>
          <th className="text-left py-1 font-normal">Signal</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.left.number} className="border-t border-retro-grid/30">
            <td className="text-right pr-2 py-1 text-retro-cyan">{row.left.number}</td>
            <td className="py-1 text-gray-200">{row.left.name}</td>
            <td className="text-right pr-2 py-1 text-retro-cyan">{row.right.number}</td>
            <td className="py-1 text-gray-200">{row.right.name}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Page({ entry }: { entry: ComponentEntry }) {
  const replacements = resolveReplacements(entry, REPLACEMENT_INDEX);

  return (
    <PageLayout
      title={entry.id}
      titleColor="amber"
      description={entry.description}
      backUrl="/resources/components"
      backText="Back to Component Catalog"
    >
      {/* Identity line */}
      <div className="flex flex-wrap items-center gap-2 mb-6 text-xs">
        {entry.kind === "family" && (
          <span className="px-1.5 py-0.5 uppercase tracking-wider rounded bg-retro-violet/20 text-retro-violet-text">
            Family
          </span>
        )}
        {entry.subcategory && <span className="px-1.5 py-0.5 rounded bg-retro-navy text-gray-300">{entry.subcategory}</span>}
        {entry.technology && <span className="px-1.5 py-0.5 rounded bg-retro-navy text-gray-300">{entry.technology}</span>}
        {entry.organization && <span className="text-gray-400">{entry.organization}</span>}
        {entry.commonality === "Y" && (
          <span className="px-1.5 py-0.5 rounded bg-retro-cyan/15 text-retro-cyan">Common part</span>
        )}
        {entry.simulatorDeviceId && (
          <Link
            href={`/tools/logic/devices?device=${encodeURIComponent(entry.simulatorDeviceId)}`}
            className="px-2 py-0.5 rounded bg-retro-pink/15 text-retro-pink hover:bg-retro-pink/25 transition-colors"
          >
            Open in Logic Simulator →
          </Link>
        )}
        {entry.corpusKey && (
          <>
            <Link
              href={datasheetsHrefForKey(entry.corpusKey)}
              className="px-2 py-0.5 rounded bg-retro-cyan/15 text-retro-cyan hover:bg-retro-cyan/25 transition-colors"
            >
              Open in Datasheets →
            </Link>
            <Link
              href={finderHrefForKey(entry.corpusKey)}
              className="px-2 py-0.5 rounded bg-retro-cyan/15 text-retro-cyan hover:bg-retro-cyan/25 transition-colors"
            >
              Open in Substitution Finder →
            </Link>
          </>
        )}
      </div>

      <div className="grid lg:grid-cols-[minmax(260px,340px)_1fr] gap-6 items-start">
        {/* Left: package + pinout */}
        <div className="space-y-6">
          {entry.pinCount && entry.pinout && (
            <Section title={`DIP-${entry.pinCount} Pinout`} entry={entry} section="pinout">
              <DipPackageView
                table={dipPinTableFromNames(entry.pinCount, entry.pinout)}
                label={entry.kind === "part" ? entry.id : undefined}
                className="w-full max-w-72 mx-auto"
              />
              <div className="mt-4">
                <PinoutTable entry={entry} />
              </div>
            </Section>
          )}

          {entry.specs && entry.specs.length > 0 && (
            <Section title="Specifications" entry={entry} section="specs">
              <dl className="text-sm space-y-1.5">
                {entry.specs.map((spec) => (
                  <div key={spec.label} className="flex justify-between gap-4">
                    <dt className="text-gray-400">{spec.label}</dt>
                    <dd className="text-gray-200 text-right">{spec.value}</dd>
                  </div>
                ))}
                {entry.capacityBits !== undefined && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-gray-400">Capacity</dt>
                    <dd className="text-gray-200 text-right">
                      {typeof entry.capacityBits === "number"
                        ? `${entry.capacityBits.toLocaleString()} bits`
                        : entry.capacityBits}
                    </dd>
                  </div>
                )}
              </dl>
            </Section>
          )}
        </div>

        {/* Right: prose and tables */}
        <div className="space-y-6">
          {entry.howItWorks && (
            <Section title="How It Works" entry={entry} section="howItWorks">
              <div className="text-sm text-gray-300 leading-relaxed space-y-3 whitespace-pre-line">
                {entry.howItWorks}
              </div>
            </Section>
          )}

          {entry.functionTable && (
            <Section title="Function Table" entry={entry} section="functionTable">
              <div className="overflow-x-auto">
                <table className="text-sm font-mono min-w-56">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wider">
                      {entry.functionTable.inputHeaders.map((h) => (
                        <th key={`in-${h}`} className="px-3 py-1 text-retro-cyan border-b border-retro-grid/50">
                          {h}
                        </th>
                      ))}
                      {entry.functionTable.outputHeaders.map((h) => (
                        <th key={`out-${h}`} className="px-3 py-1 text-retro-pink border-b border-retro-grid/50">
                          {h}
                        </th>
                      ))}
                      <th className="border-b border-retro-grid/50" />
                    </tr>
                  </thead>
                  <tbody>
                    {entry.functionTable.rows.map((row, i) => (
                      <tr key={i} className="border-t border-retro-grid/20">
                        {row.inputs.map((v, j) => (
                          <td key={`in-${j}`} className="px-3 py-1 text-center text-gray-200">
                            {v}
                          </td>
                        ))}
                        {row.outputs.map((v, j) => (
                          <td key={`out-${j}`} className="px-3 py-1 text-center text-gray-200">
                            {v}
                          </td>
                        ))}
                        <td className="px-3 py-1 text-xs text-gray-400">{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {entry.functionTable.note && <p className="mt-2 text-xs text-gray-400">{entry.functionTable.note}</p>}
            </Section>
          )}

          {replacements.length > 0 && (
            <Section title="Replacements" entry={entry} section="replacements">
              <ul className="text-sm space-y-2">
                {replacements.map((replacement, i) => (
                  <li key={i} className="flex flex-wrap items-baseline gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider ${REPLACEMENT_KIND_CLASSES[replacement.kind]}`}
                    >
                      {REPLACEMENT_KIND_LABELS[replacement.kind]}
                    </span>
                    {replacement.entry ? (
                      <Link
                        href={componentHref(replacement.entry.slug)}
                        className="font-mono text-retro-cyan hover:text-retro-pink transition-colors"
                      >
                        {replacement.part}
                      </Link>
                    ) : (
                      <span className="font-mono text-gray-200">{replacement.part}</span>
                    )}
                    {replacement.note && <span className="text-xs text-gray-400">{replacement.note}</span>}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="Part Numbers" entry={entry} section="description">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-gray-400">
                  <th className="text-left py-1 font-normal">Part</th>
                  <th className="text-left py-1 font-normal">Manufacturer</th>
                </tr>
              </thead>
              <tbody>
                {entry.partNumbers.map((pn, i) => (
                  <tr key={i} className="border-t border-retro-grid/30">
                    <td className="py-1 font-mono text-gray-200">
                      {pn.part}
                      {pn.attested && (
                        <span
                          className="ml-1.5 px-1 py-0.5 text-[9px] uppercase tracking-wider rounded bg-retro-cyan/15 text-retro-cyan align-middle"
                          title="A datasheet in the corpus prints this part number under this manufacturer"
                        >
                          On a page
                        </span>
                      )}
                    </td>
                    <td className="py-1 text-gray-300">{pn.manufacturer}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          {entry.citations && entry.citations.length > 0 && (
            <Section title="Documented In" entry={entry} section="citations">
              <ul className="text-sm space-y-2">
                {entry.citations.map((citation) => (
                  <li key={`${citation.id}-${citation.part}`} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-retro-cyan">{citation.part}</span>
                    <span className="text-gray-300">{citation.title}</span>
                    <span className="text-xs text-gray-400">
                      {citation.publisher}
                      {citation.year !== undefined && ` · ${citation.year}`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-gray-400">
                Scanned databooks, not reproduced here - these name which book prints the part, so you know
                what to look for.
              </p>
            </Section>
          )}

          {entry.datasheets.length > 0 && (
            <Section title="Datasheets" entry={entry} section="datasheets">
              <ul className="text-sm space-y-1.5">
                {entry.datasheets.map((link) => (
                  <li key={link.url}>
                    <NewTabLink
                      href={link.url}
                      className="text-retro-cyan hover:text-retro-pink transition-colors break-all"
                    >
                      {link.label ?? new URL(link.url).hostname.replace(/^www\./, "")}
                      <span aria-hidden="true" className="text-gray-400">
                        {" "}
                        ↗
                      </span>
                    </NewTabLink>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {(entry.similarParts || entry.notes || entry.availability) && (
            <section className="card-retro p-4 text-sm text-gray-300 space-y-2">
              {entry.notes && <p>{entry.notes}</p>}
              {entry.similarParts && <p className="text-gray-400">{entry.similarParts}</p>}
              {entry.availability && (
                <p className="text-xs text-gray-400">
                  <span className="uppercase tracking-wider">Availability:</span> {entry.availability}
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </PageLayout>
  );
}
