/**
 * Static JSON, fetched once
 *
 * The site's data files (the datasheet corpus, the footprint table) are
 * static and large. A page asks for one from several places; it is fetched
 * once per page load and everyone gets the same answer.
 *
 * A fetch that fails is forgotten, so the next caller tries again: the usual
 * reason to miss one of these files is being offline.
 *
 * @module core/lib/fetchJson
 */

const fetched = new Map<string, Promise<unknown>>();

/** The JSON at `url`. Rejects with the file and the response's status where the file did not come. */
export function fetchJsonOnce<T>(url: string, fetcher: typeof fetch = fetch): Promise<T> {
  const waiting = fetched.get(url);
  if (waiting) return waiting as Promise<T>;

  const request: Promise<T> = fetcher(url)
    .then((response) => {
      // The status alone: its text is empty over HTTP/2, which left "404 " and no word of which file.
      if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status})`);
      return response.json() as Promise<T>;
    })
    .catch((error: unknown) => {
      // Only its own entry: the cache may have been cleared, and the file asked for again, since.
      if (fetched.get(url) === request) fetched.delete(url);
      throw error;
    });
  fetched.set(url, request);
  return request;
}

/** Forget what was fetched: one file, the files `which` picks, or all of them. For tests. */
export function forgetFetchedJson(which?: string | ((url: string) => boolean)): void {
  if (which === undefined) return fetched.clear();
  for (const url of [...fetched.keys()]) {
    if (typeof which === "string" ? url === which : which(url)) fetched.delete(url);
  }
}
