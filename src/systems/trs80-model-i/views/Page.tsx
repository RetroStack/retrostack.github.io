/**
 * The TRS-80 Model I system page: what the machine is, how it is laid out and
 * how its parts work, how its board revisions differ, RetroStack's KiCad
 * replicas of its boards, and every related link.
 *
 * Everything it says is data under `lib/`, with a source per claim. The route
 * reads the hosted boards from the KiCad Viewer's index at build time and
 * passes them in, so this view never imports the tool.
 *
 * @module systems/trs80-model-i/views/Page
 */

import Link from "next/link";
import { PageLayout } from "@/layout/PageLayout";
import { viewerHref, type ListedBoard } from "@/systems/trs80-model-i/lib/boards";
import { AT_A_GLANCE, REFERENCE_ATTRIBUTION, SUBSYSTEMS, TRADEMARK_NOTICE } from "@/systems/trs80-model-i/lib/facts";
import {
  CENTRAL_REPOSITORY,
  KEY_CHIPS,
  PROJECT_LINK_GROUPS,
  REFERENCE_LINKS,
  RELATED_REPOSITORIES,
  SITE_TOOLS,
} from "@/systems/trs80-model-i/lib/links";
import { IO_PORTS, MEMORY_MAP, formatRange, type AddressRange } from "@/systems/trs80-model-i/lib/memoryMap";
import { REVISIONS, US_REVISIONS_SHARE, US_REVISION_DIFFERENCES, US_REVISION_DIFFERENCES_SOURCE } from "@/systems/trs80-model-i/lib/revisions";
import { BoardCard } from "@/systems/trs80-model-i/views/components/BoardCard";
import { LinkList } from "@/systems/trs80-model-i/views/components/LinkList";
import { ExternalAnchor, Section, Sources } from "@/systems/trs80-model-i/views/components/Section";

function AddressMap({ caption, ranges, digits }: { caption: string; ranges: readonly AddressRange[]; digits: 2 | 4 }) {
  return (
    <div className="card-retro p-4">
      <table className="w-full text-sm">
        <caption className="mb-2 text-left text-sm font-medium text-text-primary">{caption}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Address</th>
            <th scope="col">What answers there</th>
          </tr>
        </thead>
        <tbody>
          {ranges.map((range) => (
            <tr key={range.start} className="border-t border-retro-grid/40 align-top">
              <th scope="row" className="w-28 whitespace-nowrap py-2 pr-3 text-left font-mono font-normal text-retro-cyan">
                {formatRange(range, digits)}
              </th>
              <td className="py-2">
                <span className="font-medium text-text-primary">{range.name}</span>
                <p className="text-text-secondary">{range.detail}</p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Sources sources={ranges.flatMap((range) => range.sources)} className="mt-2" />
    </div>
  );
}

/** The page's sections in order, as [id, title]: what the list at its top links to. A test holds it to the sections drawn. */
const CONTENTS = [
  ["at-a-glance", "At a glance"],
  ["memory-map", "Memory and I/O map"],
  ["inside", "Inside the machine"],
  ["revisions", "Board revisions"],
  ["boards", "Schematics and PCBs"],
  ["links", "Links"],
  ["credits", "Credits"],
] as const;

export function Page({ boards }: { boards: readonly ListedBoard[] }) {
  const titles = new Map(boards.map(({ project }) => [project.id, project.title]));
  return (
    <PageLayout
      title="TRS-80 Model I"
      titleColor="amber"
      description="What the Model I's hardware does, how its board revisions differ, and RetroStack's KiCad replicas of its boards."
      backUrl="/systems/computers"
      backText="Back to Computers"
    >
      <div className="space-y-12">
        {/* The page's sections, by name. They had ids and nothing that led to them. */}
        <nav aria-label="On this page" className="-mb-6">
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {CONTENTS.map(([id, title]) => (
              <li key={id}>
                <a href={`#${id}`} className="text-retro-cyan transition-colors hover:text-retro-pink">
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <Section id="at-a-glance" title="At a glance">
          {/* A spec sheet: two columns of label and value, rows ruled off, the first of each column open. */}
          <dl className="card-retro grid gap-x-8 px-4 lg:grid-cols-2">
            {AT_A_GLANCE.map((fact) => (
              <div
                key={fact.label}
                className="grid gap-1 border-t border-retro-grid/40 py-3 first:border-t-0 sm:grid-cols-[7rem_1fr] sm:gap-4 lg:[&:nth-child(2)]:border-t-0"
              >
                <dt className="text-xs uppercase tracking-wider text-text-muted sm:pt-1">{fact.label}</dt>
                <dd>
                  <p className="font-medium text-text-primary">{fact.value}</p>
                  {fact.detail && <p className="mt-0.5 text-sm text-text-secondary">{fact.detail}</p>}
                  <Sources sources={fact.sources} className="mt-1" />
                </dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="memory-map" title="Memory and I/O map" intro="Only what the hardware decodes. Addresses are hexadecimal.">
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <AddressMap caption="Memory" ranges={MEMORY_MAP} digits={4} />
            <AddressMap caption="I/O ports" ranges={IO_PORTS} digits={2} />
          </div>
        </Section>

        <Section id="inside" title="Inside the machine">
          <div className="grid gap-4 md:grid-cols-2">
            {SUBSYSTEMS.map((subsystem) => (
              <article key={subsystem.title} className="card-retro flex flex-col p-4">
                <h3 className="text-sm font-medium text-text-primary">{subsystem.title}</h3>
                <p className="mt-2 text-sm text-text-secondary">{subsystem.summary}</p>
                {subsystem.credit && <p className="mt-2 text-xs italic text-text-muted">{subsystem.credit}</p>}
                <Sources sources={subsystem.sources} className="mt-auto pt-3" />
              </article>
            ))}
          </div>
        </Section>

        <Section id="revisions" title="Board revisions" intro="Six main boards, four designs: two pairs of them are electrically identical.">
          <div className="grid gap-4 md:grid-cols-2">
            {REVISIONS.map((revision) => (
              <article key={revision.name} className="card-retro flex flex-col p-4">
                <h3 className="text-sm font-medium text-text-primary">{revision.name}</h3>
                <p className="mt-2 text-sm text-text-secondary">{revision.summary}</p>
                {revision.preferred && <p className="mt-2 text-xs text-retro-amber-text">Preferred build: {revision.preferred}</p>}
                <ul className="mt-3 space-y-1 text-sm">
                  {revision.projectIds.map((id) => (
                    <li key={id}>
                      <Link href={viewerHref(id)} className="text-retro-cyan transition-colors hover:text-retro-pink">
                        {titles.get(id) ?? id}
                      </Link>
                      <span className="text-text-muted"> in the KiCad Viewer</span>
                    </li>
                  ))}
                </ul>
                <Sources sources={revision.sources} className="mt-auto pt-3" />
              </article>
            ))}
          </div>
          <div className="card-retro mt-4 p-4">
            <p className="text-sm text-text-secondary">
              {US_REVISIONS_SHARE} What separates them is below; the reference compares every net of every board and asserts the list is complete.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <caption className="sr-only">The nine differences between the US main boards</caption>
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-text-muted">
                    <th scope="col" className="py-1 pr-3 font-normal">
                      Difference
                    </th>
                    <th scope="col" className="py-1 pr-3 font-normal">
                      Rev A
                    </th>
                    <th scope="col" className="py-1 pr-3 font-normal">
                      Rev D and E
                    </th>
                    <th scope="col" className="py-1 font-normal">
                      Rev G
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {US_REVISION_DIFFERENCES.map((difference) => (
                    <tr key={difference.what} className="border-t border-retro-grid/40 align-top text-text-secondary">
                      <th scope="row" className="py-1.5 pr-3 text-left font-normal text-text-primary">
                        {difference.what}
                      </th>
                      <td className="py-1.5 pr-3">{difference.revA}</td>
                      <td className="py-1.5 pr-3">{difference.revDE}</td>
                      <td className="py-1.5">{difference.revG}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Sources sources={[US_REVISION_DIFFERENCES_SOURCE]} className="mt-3" />
          </div>
        </Section>

        <Section
          id="boards"
          title="Schematics and PCBs"
          intro="RetroStack's KiCad replicas of the Model I's boards, redrawn from the original hardware. Each opens in the KiCad Viewer with its schematic and PCB side by side: click any pin, wire, pad or track to follow its net across both."
        >
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {boards.map((listed) => (
              <li key={listed.project.id}>
                <BoardCard {...listed} />
              </li>
            ))}
          </ul>
        </Section>

        <Section
          id="links"
          title="Links"
          intro={
            <>
              Every Model I project of RetroStack&rsquo;s, as <ExternalAnchor href={CENTRAL_REPOSITORY.url}>its central repository</ExternalAnchor> lists them, then the hardware
              reference, RetroStack&rsquo;s other Model I work and this site&rsquo;s tools.
            </>
          }
        >
          <div className="gap-8 md:columns-2">
            {PROJECT_LINK_GROUPS.map((group) => (
              <LinkList key={group.title} title={group.title} links={group.links} />
            ))}
            <LinkList title="The hardware reference" links={REFERENCE_LINKS} />
            <LinkList title="More from RetroStack" links={RELATED_REPOSITORIES} />
            <LinkList title="On this site" links={SITE_TOOLS} />
            <LinkList title="Key chips in the component catalog" links={KEY_CHIPS} />
          </div>
        </Section>

        <Section id="credits" title="Credits">
          <div className="card-retro space-y-2 p-4 text-sm text-text-secondary">
            <p>
              {REFERENCE_ATTRIBUTION.text}{" "}
              {REFERENCE_ATTRIBUTION.links.map((link, index) => (
                <span key={link.url}>
                  {index > 0 && " · "}
                  <ExternalAnchor href={link.url}>{link.label}</ExternalAnchor>
                </span>
              ))}
            </p>
            <p>The boards are RetroStack&rsquo;s replicas, each published under the licence in its own repository.</p>
            <p className="text-xs text-text-muted">{TRADEMARK_NOTICE}</p>
          </div>
        </Section>
      </div>
    </PageLayout>
  );
}
