/**
 * Component Catalog - list view.
 *
 * Browses the full catalog: search across ids, descriptions and part
 * numbers; category, technology and kind filters; an unconfirmed-only
 * switch driven by the provenance model; DIP thumbnails and commonality
 * badges on every card.
 *
 * The filters are kept in the address (`lib/filterParams`), so Back from a
 * part's page brings the list as it was left and a filtered list has a link.
 *
 * @module resources/catalog/views/Page
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageLayout } from "@/layout/PageLayout";
import { Button } from "@/core/components/Button";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { DipPackageView, dipPinTableFromNames } from "@/core/components/dip/DipPackageView";
import { CATALOG_INDEX } from "@/resources/catalog/lib/data/index-entries";
import { CATEGORY_LABELS } from "@/resources/catalog/lib/categories";
import { useAddressSearch } from "@/core/hooks/useAddressSearch";
import { useLatest } from "@/core/hooks/useLatest";
import { type CatalogFilterValues, filtersFromSearch, searchFromFilters } from "@/resources/catalog/lib/filterParams";
import { filterComponents, listTechnologies } from "@/resources/catalog/lib/search";
import type { CatalogIndexEntry, ComponentCategory, ComponentKind } from "@/resources/catalog/lib/types";
import { componentHref } from "@/resources/catalog/lib/routes";

const ALL = "all" as const;

function CatalogCard({ entry, markUnconfirmed }: { entry: CatalogIndexEntry; markUnconfirmed: boolean }) {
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
          {markUnconfirmed && !entry.confirmed && (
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

/** How long the search box is left alone before what is in it goes into the address: a browser lets a page change its address only so often. */
const QUERY_WRITE_DELAY_MS = 300;

const CATEGORIES = CATEGORY_LABELS.map(({ category }) => category);

export function Page() {
  const technologies = useMemo(() => listTechnologies(CATALOG_INDEX), []);

  // The filters are the address's: read from it, and written to it.
  const [search, replaceSearch] = useAddressSearch();
  const filters = useMemo(() => filtersFromSearch(search, { categories: CATEGORIES, technologies }), [search, technologies]);
  const setFilters = (patch: Partial<CatalogFilterValues>) => replaceSearch(searchFromFilters({ ...filters, query, ...patch }));

  // What is typed filters at once, and follows into the address after a pause. It is taken from
  // the address when that changes under the page: as it comes to life, and when it is cleared.
  const [query, setQuery] = useState(filters.query);
  const [queryInAddress, setQueryInAddress] = useState(filters.query);
  if (filters.query !== queryInAddress) {
    setQueryInAddress(filters.query);
    setQuery(filters.query);
  }
  const latest = useLatest({ filters, replaceSearch });
  useEffect(() => {
    const timer = setTimeout(() => latest.current.replaceSearch(searchFromFilters({ ...latest.current.filters, query })), QUERY_WRITE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query, latest]);

  const { category, technology, kind, unverifiedOnly } = filters;
  const clearFilters = () => {
    setQuery("");
    replaceSearch("");
  };

  /** Whether any entry has been confirmed by hand: only then does "Unconfirmed" on a card say something of that card. */
  const anyConfirmed = useMemo(() => CATALOG_INDEX.some((entry) => entry.confirmed), []);
  const filtered = useMemo(() => filterComponents(CATALOG_INDEX, { query, category, technology, kind, unverifiedOnly }), [query, category, technology, kind, unverifiedOnly]);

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
            value={category ?? ALL}
            onChange={(value) => setFilters({ category: value === ALL ? null : (value as ComponentCategory) })}
            ariaLabel="Filter by category"
          />
          <SingleSelectDropdown
            options={[{ value: ALL, label: "All technologies" }, ...technologies.map((t) => ({ value: t, label: t }))]}
            value={technology ?? ALL}
            onChange={(value) => setFilters({ technology: value === ALL ? null : value })}
            ariaLabel="Filter by technology"
          />
          <SingleSelectDropdown
            options={[
              { value: ALL, label: "Parts & families" },
              { value: "part", label: "Parts only" },
              { value: "family", label: "Families only" },
            ]}
            value={kind ?? ALL}
            onChange={(value) => setFilters({ kind: value === ALL ? null : (value as ComponentKind) })}
            ariaLabel="Filter by kind"
          />
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <ToggleSwitch checked={unverifiedOnly} onChange={(on) => setFilters({ unverifiedOnly: on })} />
            Unconfirmed only
          </label>
        </div>
      </div>

      {/*
        No entry has been confirmed yet, so the card's badge was on every one
        of them: a mark on everything marks nothing. The page says it once.
        The badges are drawn again once one entry is confirmed, which is when
        they begin to tell cards apart.
      */}
      {!anyConfirmed && (
        <p className="mb-4 rounded border border-retro-amber/40 bg-retro-amber/10 px-4 py-2 text-sm text-retro-amber-text">
          No entry has been checked by hand against its datasheet yet. Every section of a part&apos;s page says where it comes from.
        </p>
      )}

      {/* Result count */}
      <p className="text-xs text-gray-400 mb-4">
        {filtered.length} of {CATALOG_INDEX.length} components
      </p>

      {/* Grouped results */}
      {grouped.length === 0 ? (
        <div className="py-16 text-center text-gray-400">
          <p>No components match the current filters.</p>
          <Button variant="ghost" size="sm" className="mt-4" onClick={clearFilters}>
            Clear Filters
          </Button>
        </div>
      ) : (
        grouped.map((group) => (
          <section key={group.category} className="mb-8">
            <h2 className="text-sm font-ui uppercase tracking-wider text-retro-pink mb-3">
              {group.label} <span className="text-gray-400">({group.entries.length})</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {group.entries.map((entry) => (
                <CatalogCard key={entry.slug} entry={entry} markUnconfirmed={anyConfirmed} />
              ))}
            </div>
          </section>
        ))
      )}
    </PageLayout>
  );
}
