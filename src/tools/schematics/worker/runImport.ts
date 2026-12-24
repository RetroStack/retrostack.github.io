import { projectCandidates } from "@/tools/schematics/lib/kicad/bundle/projectCandidates";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { prepareBundleInput } from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";
import type { ImportJob, ImportResult } from "@/tools/schematics/worker/protocol";

/**
 * Imports one project of the job's files as the Node importer does, through the same
 * prepareBundleInput and buildBundle, so both give the same bytes.
 */
export async function runImport(job: ImportJob): Promise<ImportResult> {
  // Browsers offer SubtleCrypto, which hashes the source files, only on secure pages.
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("This page cannot import: the browser only offers the hashing an import needs on secure (https) pages.");
  }
  const candidate = projectCandidates(new Map(Object.entries(job.texts))).find((found) => found.path === job.project);
  if (!candidate) throw new Error(`${job.project} is not among the files that were read.`);
  // The candidate is named: its folder may hold other projects beside it, and
  // asked for "its one project" it then had none to give.
  const bundle = await buildBundle(
    prepareBundleInput(candidate.folder, { source: { kind: "directory", name: job.sourceName }, name: candidate.name, where: job.sourceName }),
  );
  return { entry: bundle.entry, files: Object.fromEntries(bundle.files), report: bundle.report };
}
