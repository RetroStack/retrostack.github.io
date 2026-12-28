/**
 * The query of the page's address, as state a page can keep a view in.
 *
 * Read with no Suspense boundary: `useSearchParams` makes the static export
 * write a page out as its fallback, and a page that uses this is written out
 * whole. Where the page is built, and while it comes to life, the query reads
 * as empty; the address's own follows at once.
 *
 * Written with `history.replaceState`, which the router follows (Next's
 * "Native History API"), so the address changes and the page stays: no entry
 * is added to the history, and Back leaves the page as it should.
 *
 * @module hooks/useAddressSearch
 */
"use client";

import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

const readSearch = () => window.location.search;
const noSearch = () => "";

/** The address's query ("?a=b", or "" for none) and a way to replace it. */
export function useAddressSearch(): [search: string, replace: (search: string) => void] {
  const search = useSyncExternalStore(subscribe, readSearch, noSearch);
  const replace = useCallback((next: string) => {
    if (next === window.location.search) return;
    window.history.replaceState(null, "", `${window.location.pathname}${next}${window.location.hash}`);
    for (const listener of listeners) listener();
  }, []);
  return [search, replace];
}
