/**
 * Datasheets - what the databooks say.
 *
 * 6,414 datasheets were cut out of 74 semiconductor databooks and read into a
 * structured form. This browses the result: which books exist, which parts
 * they document, and for one part, every vendor's reading of its pinout side
 * by side - including where those readings disagree, which they do for 140 of
 * the parts here and partly for 16 more.
 *
 * The books themselves are copyrighted vendor material and are not reproduced.
 * What this publishes is the citation and the extracted facts.
 *
 * @module resources/datasheets/views/Page
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { PageLayout } from "@/layout/PageLayout";
import { Button } from "@/core/components/Button";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { DipPackageView, dipPinTableFromNames } from "@/core/components/dip/DipPackageView";
import {
  citeDatabook,
  DATABOOK_COUNT,
  filterParts,
  loadIndex,
  loadShard,
  PARTS_PAGE_SIZE,
  type CorpusIndex,
  type CorpusIndexRow,
  type CorpusPart,
} from "@/resources/datasheets/lib/load";
import { catalogSlugsForKey, componentHref, datasheetsHrefForKey, finderHrefForKey } from "@/resources/catalog/lib/routes";
import { formatCount } from "@/core/lib/utils/formatting";

const ALL = "all" as const;

const CLASS_LABELS: Record<string, string> = {
  logic: "Logic",
  memory: "Memory",
  interface: "Interface",
  processor: "Processors",
  programmable_logic: "Programmable logic",
};

const TIER_NOTE: Record<CorpusIndexRow["tier"], string> = {
  unanimous: "Two or more vendors read this pinout the same way.",
  single: "One datasheet. Nothing corroborates it.",
  contested: "Most sheets agree; at least one does not.",
  split: "The sheets disagree and none of them wins. Read the page.",
};

const TIER_CLASS: Record<CorpusIndexRow["tier"], string> = {
  unanimous: "bg-retro-cyan/15 text-retro-cyan",
  single: "bg-retro-navy text-gray-300",
  contested: "bg-retro-amber/15 text-retro-amber-text",
  split: "bg-retro-pink/15 text-retro-pink",
};

/** "1 part", "2 parts": the page said "1 parts" of a databook that documents one. */

/** Whether any pin is named differently on one sheet than on another. */
const sheetsDiffer = (footprints: CorpusPart["footprints"], pinCount: number) =>
  Array.from({ length: pinCount }, (_, pin) => pin).some((pin) =>
    footprints.some((sheet) => (sheet.names[pin] ?? "") !== (footprints[0].names[pin] ?? "")),
  );

function PartDetail({ part, index }: { part: CorpusPart; index: CorpusIndex }) {
  const books = useMemo(() => new Map(index.databooks.map((b) => [b.id, b])), [index.databooks]);
  // One part here can be several entries there: a vendor's number each.
  const catalogSlugs = catalogSlugsForKey(part.key);

  const bySize = useMemo(() => {
    const groups = new Map<number, CorpusPart["footprints"]>();
    for (const footprint of part.footprints) {
      const list = groups.get(footprint.pinCount) ?? [];
      list.push(footprint);
      groups.set(footprint.pinCount, list);
    }
    return [...groups].sort((a, b) => a[0] - b[0]);
  }, [part.footprints]);

  return (
    <div className="space-y-4">
      <div className="card-retro p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-mono text-lg text-retro-cyan">{part.displayPart}</h2>
            {part.canonDescription && <p className="text-sm text-gray-300 mt-0.5">{part.canonDescription}</p>}
          </div>
          <span className={`px-1.5 py-0.5 text-[10px] uppercase tracking-wider rounded ${TIER_CLASS[part.tier]}`}>
            {part.tier}
          </span>
        </div>
        <p className="text-xs text-gray-400 mt-2">{TIER_NOTE[part.tier]}</p>

        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[11px] text-gray-400">
          <span>
            Category <span className="text-gray-300">{part.category}</span>
          </span>
          {part.technology && (
            <span>
              Technology <span className="text-gray-300">{part.technology}</span>
            </span>
          )}
          {part.supplyMinV !== undefined && (
            <span>
              Supply{" "}
              <span className="text-gray-300">
                {part.supplyMinV}–{part.supplyMaxV} V
              </span>
            </span>
          )}
          {part.speedNs !== undefined && (
            <span>
              Speed <span className="text-gray-300">{part.speedNs} ns</span>
            </span>
          )}
          {part.memDepth !== undefined && (
            <span>
              Organization{" "}
              <span className="text-gray-300">
                {part.memDepth}×{part.memWidthBits}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2 mt-3">
          {catalogSlugs.length === 1 && (
            <Link
              href={componentHref(catalogSlugs[0]!)}
              className="text-sm text-retro-cyan hover:text-retro-pink transition-colors"
            >
              Open in the component catalog →
            </Link>
          )}
          {catalogSlugs.length > 1 && (
            <span role="group" aria-label="In the component catalog" className="flex flex-wrap gap-x-2 text-sm text-gray-400">
              In the component catalog:
              {catalogSlugs.map((slug) => (
                <Link key={slug} href={componentHref(slug)} className="font-mono text-retro-cyan hover:text-retro-pink transition-colors">
                  {slug.toUpperCase()}
                </Link>
              ))}
            </span>
          )}
          <Link
            href={finderHrefForKey(part.key)}
            className="text-sm text-retro-cyan hover:text-retro-pink transition-colors"
          >
            What else fits this socket →
          </Link>
        </div>
      </div>

      {bySize.map(([pinCount, footprints]) => (
        <section key={pinCount} className="card-retro p-4">
          <h3 className="text-sm font-ui uppercase tracking-wider text-retro-pink mb-3">
            DIP-{pinCount} <span className="text-gray-400">({footprints.length} reading{footprints.length === 1 ? "" : "s"})</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="text-sm min-w-full">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-gray-400">
                  <th className="text-right py-1 pr-3 font-normal">Pin</th>
                  {footprints.map((f, i) => (
                    <th key={i} className="text-left py-1 pr-4 font-normal">
                      <span className="font-mono text-gray-300">{f.part}</span>
                      <span className="block text-gray-400">{f.vendor}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: pinCount }, (_, i) => {
                  const names = footprints.map((f) => f.names[i] ?? "");
                  const agree = names.every((n) => n === names[0]);
                  return (
                    <tr key={i} className="border-t border-retro-grid/30">
                      <td className="text-right py-1 pr-3 text-gray-400">{i + 1}</td>
                      {names.map((name, j) => (
                        <td
                          key={j}
                          className={`py-1 pr-4 font-mono ${agree ? "text-gray-200" : "text-retro-amber-text"}`}
                        >
                          {/* Said as well as coloured: the colour alone was all that marked it. */}
                          {!agree && (
                            <>
                              <span aria-hidden="true">≠ </span>
                              <span className="sr-only">differs: </span>
                            </>
                          )}
                          {name}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {sheetsDiffer(footprints, pinCount) && (
            <p className="mt-2 text-[11px] text-gray-400">
              <span aria-hidden="true" className="text-retro-amber-text">
                ≠
              </span>{" "}
              marks a pin the sheets name differently.
            </p>
          )}
          <div className="mt-3">
            <DipPackageView
              className="w-full max-w-72 mx-auto"
              table={dipPinTableFromNames(pinCount, footprints[0].names)}
              label={part.displayPart}
              title={`${part.displayPart} DIP-${pinCount} pinout`}
            />
          </div>
          <p className="mt-3 text-xs text-gray-400">
            From: {[...new Set(footprints.map((f) => f.databook))].map((id) => citeDatabook(books.get(id), id)).join("; ")}
          </p>
        </section>
      ))}

      <section className="card-retro p-4">
        <h3 className="text-sm font-ui uppercase tracking-wider text-retro-pink mb-3">Part numbers</h3>
        <ul className="text-sm space-y-1">
          {part.partNumbers.map((pn, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-mono text-gray-200">{pn.part}</span>
              <span className="text-gray-300">{pn.vendorRaw || pn.vendor}</span>
              {pn.vendorSource === "databook" && (
                <span className="text-xs text-gray-400" title="The sheet named no vendor; this is the book's publisher">
                  · from the book, not the sheet
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function Page() {
  const router = useRouter();
  const params = useSearchParams();
  const selectedKey = params.get("part");

  const [index, setIndex] = useState<CorpusIndex | null>(null);
  const [indexFailed, setIndexFailed] = useState(false);
  /** Counts "Try again" on the index: a new number runs its fetch again. */
  const [indexAttempt, setIndexAttempt] = useState(0);
  // Keyed by the part it belongs to, so switching parts shows nothing rather
  // than the previous one - and without a synchronous setState in the effect.
  const [loaded, setLoaded] = useState<{ key: string; part: CorpusPart } | null>(null);
  /*
   * What went wrong with one part, kept with the part it went wrong for. A
   * part's file that failed to load used to be reported as the index failing,
   * and stayed reported whatever was opened next.
   */
  const [partProblem, setPartProblem] = useState<{ key: string; kind: "missing" | "failed" } | null>(null);
  const [partAttempt, setPartAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [categoryClass, setCategoryClass] = useState<string>(ALL);

  useEffect(() => {
    let live = true;
    loadIndex()
      .then((loaded) => {
        if (!live) return;
        setIndex(loaded);
        setIndexFailed(false);
      })
      .catch((cause: unknown) => {
        console.error("Could not load the corpus index:", cause);
        if (live) setIndexFailed(true);
      });
    return () => {
      live = false;
    };
  }, [indexAttempt]);

  const selectedRow = useMemo(
    () => (index && selectedKey ? index.parts.find((p) => p.key === selectedKey) : undefined),
    [index, selectedKey],
  );

  useEffect(() => {
    if (!selectedRow || !selectedKey) return;
    let live = true;
    loadShard(selectedRow.shard)
      .then((shard) => {
        if (!live) return;
        const found = shard[selectedKey];
        if (found) setLoaded({ key: selectedKey, part: found });
        else setPartProblem({ key: selectedKey, kind: "missing" });
      })
      .catch((cause: unknown) => {
        console.error(`Could not load the details of ${selectedKey}:`, cause);
        if (live) setPartProblem({ key: selectedKey, kind: "failed" });
      });
    return () => {
      live = false;
    };
  }, [selectedRow, selectedKey, partAttempt]);

  const part = loaded && loaded.key === selectedKey ? loaded.part : null;
  /** Where the opened part stands, for the one of four things the page shows in its place. */
  const partState: "ready" | "loading" | "missing" | "failed" | null = !selectedKey
    ? null
    : part
      ? "ready"
      : index && !selectedRow
        ? "missing"
        : partProblem?.key === selectedKey
          ? partProblem.kind
          : "loading";

  /*
   * How many parts are shown. The list stops there, and "Show more" moves it
   * on: it used to stop at 200 for good, so with nothing typed 2,333 parts
   * could be reached only by searching for them by name. A new search starts
   * from the top again (previous-value pattern, during render).
   */
  const [shown, setShown] = useState(PARTS_PAGE_SIZE);
  const search = `${query}|${categoryClass}`;
  const [shownFor, setShownFor] = useState(search);
  if (shownFor !== search) {
    setShownFor(search);
    setShown(PARTS_PAGE_SIZE);
  }

  const { rows: results, total } = useMemo(
    () =>
      index
        ? filterParts(index.parts, { query, categoryClass: categoryClass === ALL ? null : categoryClass }, shown)
        : { rows: [], total: 0 },
    [index, query, categoryClass, shown],
  );

  return (
    <PageLayout
      title="Datasheets"
      titleColor="cyan"
      description={`6,414 datasheets from ${DATABOOK_COUNT} semiconductor databooks, read into a structured form`}
      backUrl="/resources"
      backText="Back to Resources"
    >
      {indexFailed && (
        <div role="alert" className="card-retro p-4 mb-6 flex flex-wrap items-center gap-3 text-sm text-retro-pink">
          <p>The corpus index could not be loaded. Try again, or reload the page.</p>
          <Button
            variant="pink"
            size="sm"
            onClick={() => {
              setIndexFailed(false);
              setIndexAttempt((attempt) => attempt + 1);
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {/* An opened part has the page to itself: the list of all parts used to stay up while it loaded. */}
      {selectedKey ? (
        <>
          <button
            type="button"
            onClick={() => router.push("/resources/datasheets")}
            className="text-sm text-retro-cyan hover:text-retro-pink transition-colors mb-4"
          >
            ← Back to all parts
          </button>
          {partState === "ready" && part && index && <PartDetail part={part} index={index} />}
          {partState === "loading" && !indexFailed && (
            <p role="status" className="text-sm text-gray-400">
              Loading {selectedRow?.part ?? selectedKey}…
            </p>
          )}
          {partState === "missing" && (
            <p className="card-retro p-4 text-sm text-gray-300">No part &quot;{selectedKey}&quot; in the corpus.</p>
          )}
          {partState === "failed" && (
            <div role="alert" className="card-retro p-4 flex flex-wrap items-center gap-3 text-sm text-retro-pink">
              <p>This part&apos;s details could not be loaded.</p>
              <Button
                variant="pink"
                size="sm"
                onClick={() => {
                  setPartProblem(null);
                  setPartAttempt((attempt) => attempt + 1);
                }}
              >
                Try again
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-col lg:flex-row gap-3 mb-6">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search parts, descriptions, vendors..."
              aria-label="Search the datasheet corpus"
              className="flex-1 px-3 py-2 bg-retro-navy/50 border border-retro-grid/50 rounded-lg text-sm text-gray-200 placeholder-gray-400 focus:border-retro-cyan/60 focus:outline-none"
            />
            <SingleSelectDropdown
              options={[
                { value: ALL, label: "All kinds" },
                ...Object.entries(CLASS_LABELS).map(([value, label]) => ({ value, label })),
              ]}
              value={categoryClass}
              onChange={setCategoryClass}
              ariaLabel="Filter by kind"
            />
          </div>

          {index === null && !indexFailed && <p className="text-sm text-gray-400">Loading the corpus index…</p>}

          {index && (
            <>
              <p className="text-xs text-gray-400 mb-4">
                {total === index.parts.length ? formatCount(index.parts.length, "part") : `${total} of ${formatCount(index.parts.length, "part")}`} ·{" "}
                {formatCount(index.databooks.length, "databook")}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 mb-10">
                {results.map((row) => (
                  <Link
                    key={row.key}
                    href={datasheetsHrefForKey(row.key)}
                    className="card-retro p-3 hover:border-retro-cyan/60 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-retro-cyan truncate">{row.part}</span>
                      <span className="text-[10px] text-gray-400 flex-shrink-0">
                        {row.pins.map((p) => `DIP-${p}`).join(" ")}
                      </span>
                    </div>
                    <p className="text-sm text-gray-300 mt-1 line-clamp-2">{row.description}</p>
                    <p className="text-[11px] text-gray-400 mt-1 truncate">{row.vendors.join(", ")}</p>
                  </Link>
                ))}
              </div>

              {results.length < total && (
                <div className="flex flex-wrap items-center gap-3 -mt-6 mb-10">
                  <p className="text-xs text-gray-400" role="status">
                    Showing {results.length} of {total}.
                  </p>
                  <Button variant="cyan" size="sm" onClick={() => setShown((count) => count + PARTS_PAGE_SIZE)}>
                    Show more
                  </Button>
                </div>
              )}

              <section>
                <h2 className="text-sm font-ui uppercase tracking-wider text-retro-pink mb-3">The databooks</h2>
                <p className="text-xs text-gray-400 mb-3">
                  Scanned vendor databooks. They are not reproduced here - this says which book documents a part,
                  so you know what to look for.
                </p>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-sm">
                  {index.databooks.map((book) => (
                    <li key={book.id} className="flex items-baseline justify-between gap-2 border-t border-retro-grid/30 py-1">
                      <span className="text-gray-300 truncate">{citeDatabook(book, book.id)}</span>
                      <span className="text-xs text-gray-400 flex-shrink-0">{formatCount(book.devices, "part")}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </>
      )}
    </PageLayout>
  );
}
