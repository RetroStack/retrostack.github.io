import type { FetchJson, ProjectReader } from "@/tools/schematics/lib/viewer/loadProject";

/** Where the hosted projects are served from: public/data/schematics/ of the static site. */
export const HOSTED_PROJECTS_URL = "/data/schematics";

/** URL of one file of a hosted project. */
export function hostedFileUrl(projectId: string, folder: "generated" | "annotations", path: string): string {
  return `${HOSTED_PROJECTS_URL}/${projectId}/${folder}/${path}`;
}

/** Fetches a hosted project's files from one folder; in annotations/ a missing file is simply absent. */
function hostedFetcher(projectId: string, folder: "generated" | "annotations", fetchImpl: typeof fetch): FetchJson {
  return async (path) => {
    const response = await fetchImpl(hostedFileUrl(projectId, folder, path));
    if (folder === "annotations" && response.status === 404) return undefined;
    if (!response.ok) throw new Error(`Could not load ${path} (HTTP ${response.status})`);
    return response.json();
  };
}

/** Reads a project the site hosts: its bundle in generated/ and its notes and captures in annotations/. */
export function hostedReader(projectId: string, fetchImpl: typeof fetch = (input, init) => fetch(input, init)): ProjectReader {
  return {
    source: "hosted",
    bundle: hostedFetcher(projectId, "generated", fetchImpl),
    annotations: { read: hostedFetcher(projectId, "annotations", fetchImpl), url: (path) => hostedFileUrl(projectId, "annotations", path) },
  };
}

/**
 * Reads a project whose bundle is kept in a .kicad.json file: each bundle file's text by its
 * path in generated/. Such a project keeps no annotations, so it never reads a hosted
 * project's notes, even when it was imported from the same sources under the same id.
 */
export function embeddedReader(files: Readonly<Record<string, string>>): ProjectReader {
  return {
    source: "embedded",
    bundle: async (path) => {
      if (!Object.hasOwn(files, path)) throw new Error(`Could not load ${path}: the project file does not contain it`);
      return JSON.parse(files[path]!) as unknown;
    },
  };
}
