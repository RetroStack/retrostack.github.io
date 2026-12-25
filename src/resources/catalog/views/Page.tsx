/**
 * Component Catalog - list view.
 *
 * Browses the full catalog: search across ids, descriptions and part
 * numbers; category, technology and kind filters; an unconfirmed-only
 * switch driven by the provenance model; DIP thumbnails and commonality
 * badges on every card.
 *
 * @module resources/catalog/views/Page
 */
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PageLayout } from "@/layout/PageLayout";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { DipPackageView, dipPinTableFromNames } from "@/core/components/dip/DipPackageView";
import { CATALOG_INDEX } from "@/resources/catalog/lib/data/index-entries";
import { CATEGORY_LABELS } from "@/resources/catalog/lib/categories";
import { filterComponents, listTechnologies } from "@/resources/catalog/lib/search";
import type { CatalogIndexEntry, ComponentCategory, ComponentKind } from "@/resources/catalog/lib/types";
import { componentHref } from "@/resources/catalog/lib/routes";

const ALL = "all" as const;

function CatalogCard({ entry }: { entry: CatalogIndexEntry }) {
  return (
    <Link
      href={componentHref(entry.slug)}
      className="card-retro p-4 flex gap-4 hover:border-retro-cyan/60 transition-colors group"
    >
      <div className="w-16 flex-shrink-0">
        {entry.pinCount ? (
          <DipPackageView
            table={dipPinTableFromNames(entry.pinCount, [])}
            showPinNames={false}
            showPinNumbers={false}
            title={`DIP-${entry.pinCount} package`}
            className="w-full"
          />
        ) : (
          <div className="h-full min-h-16 rounded border border-dashed border-retro-grid/50" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-mono text-retro-cyan group-hover:text-retro-pink transition-colors truncate">
            {entry.id}
          </h3>
          {entry.kind === "family" && (
            <span className="px-1.5 py-0.5 text-[10px] uppercase tracking-wider rounded bg-retro-violet/20 text-retro-violet-text flex-shrink-0">
              Family
            </span>
          )}
        </div>

        <p className="text-sm text-gray-300 mt-1 line-clamp-2">{entry.description}</p>

        <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
          {entry.technology && <span className="px-1.5 py-0.5 rounded bg-retro-navy text-gray-300">{entry.technology}</span>}
          {entry.pinCount && <span className="text-gray-400">DIP-{entry.pinCount}</span>}
          {entry.commonality === "Y" && (
            <span className="px-1.5 py-0.5 rounded bg-retro-cyan/15 text-retro-cyan">Common</span>
          )}
          {entry.availability && (
            <span className="text-gray-400 truncate max-w-48" title={entry.availability}>
              {entry.availability}
            </span>
          )}
          {!entry.confirmed && (
            <span
              className="px-1.5 py-0.5 rounded bg-retro-amber/15 text-retro-amber-text"
              title="Has sections not yet manually confirmed"
            >
              Unconfirmed
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function Page() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ComponentCategory | typeof ALL>(ALL);
  const [technology, setTechnology] = useState<string>(ALL);
  const [kind, setKind] = useState<ComponentKind | typeof ALL>(ALL);
  const [unverifiedOnly, setUnverifiedOnly] = useState(false);

  const technologies = useMemo(() => listTechnologies(CATALOG_INDEX), []);

  const filtered = useMemo(
    () =>
      filterComponents(CATALOG_INDEX, {
        query,
        category: category === ALL ? null : category,
        technology: technology === ALL ? null : technology,
        kind: kind === ALL ? null : kind,
        unverifiedOnly,
      }),
    [query, category, technology, kind, unverifiedOnly],
  );

  const grouped = useMemo(() => {
    return CATEGORY_LABELS.map(({ category: cat, label }) => ({
      category: cat,
      label,
      entries: filtered.filter((e) => e.category === cat),
    })).filter((group) => group.entries.length > 0);
  }, [filtered]);

  return (
    <PageLayout
      title="Component Catalog"
      titleColor="cyan"
      description="Vintage ICs with pinouts, how-it-works notes, datasheets and replacements"
      backUrl="/resources"
      backText="Back to Resources"
    >
      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-3 mb-6">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search parts, descriptions, part numbers..."
          aria-label="Search components"
          className="flex-1 px-3 py-2 bg-retro-navy/50 border border-retro-grid/50 rounded-lg text-sm text-gray-200 placeholder-gray-400 focus:border-retro-cyan/60 focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-3">
          <SingleSelectDropdown
            options={[
              { value: ALL, label: "All categories" },
              ...CATEGORY_LABELS.map(({ category: c, label }) => ({ value: c, label })),
            ]}
            value={category}
            onChange={(value) => setCategory(value as ComponentCategory | typeof ALL)}
            ariaLabel="Filter by category"
          />
          <SingleSelectDropdown
            options={[{ value: ALL, label: "All technologies" }, ...technologies.map((t) => ({ value: t, label: t }))]}
            value={technology}
            onChange={setTechnology}
            ariaLabel="Filter by technology"
          />
          <SingleSelectDropdown
            options={[
              { value: ALL, label: "Parts & families" },
              { value: "part", label: "Parts only" },
              { value: "family", label: "Families only" },
            ]}
            value={kind}
            onChange={(value) => setKind(value as ComponentKind | typeof ALL)}
            ariaLabel="Filter by kind"
          />
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <ToggleSwitch
              checked={unverifiedOnly}
              onChange={setUnverifiedOnly}
              aria-label="Show only unconfirmed entries"
            />
            Unconfirmed only
          </label>
        </div>
      </div>

      {/* Result count */}
      <p className="text-xs text-gray-400 mb-4">
        {filtered.length} of {CATALOG_INDEX.length} components
      </p>

      {/* Grouped results */}
      {grouped.length === 0 ? (
        <div className="py-16 text-center text-gray-400">No components match the current filters.</div>
      ) : (
        grouped.map((group) => (
          <section key={group.category} className="mb-8">
            <h2 className="text-sm font-ui uppercase tracking-wider text-retro-pink mb-3">
              {group.label} <span className="text-gray-400">({group.entries.length})</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {group.entries.map((entry) => (
                <CatalogCard key={entry.slug} entry={entry} />
              ))}
            </div>
          </section>
        ))
      )}
    </PageLayout>
  );
}
