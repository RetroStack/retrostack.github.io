import { checkBundleFile, type ProjectIndexFile } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { HOSTED_PROJECTS_URL } from "@/tools/schematics/lib/viewer/projectReader";

/** Loads the index of the projects the site hosts. */
export type LoadHostedIndex = () => Promise<ProjectIndexFile>;

/**
 * A loader that fetches the hosted index once and shares the answer. A failed fetch is not
 * kept, so the next call tries again rather than failing for the rest of the page's life.
 */
export function cachedIndexLoader(fetchImpl: typeof fetch = (input, init) => fetch(input, init)): LoadHostedIndex {
  let pending: Promise<ProjectIndexFile> | undefined;
  return () => {
    pending ??= (async () => {
      const response = await fetchImpl(`${HOSTED_PROJECTS_URL}/index.json`);
      if (!response.ok) throw new Error(`Could not load the list of hosted projects (HTTP ${response.status})`);
      return checkBundleFile(await response.json(), "index");
    })().catch((error: unknown) => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}

/** The page's loader of the hosted index. */
export const loadHostedIndex: LoadHostedIndex = cachedIndexLoader();
