import type { BundleSource } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";

/** A short label and, for git sources, a link to the imported folder at its commit. */
export function sourceLink(source: BundleSource): { label: string; href?: string } {
  if (source.kind === "directory") return { label: source.name };
  const folder = source.path ? `/tree/${source.commit}/${source.path}` : `/tree/${source.commit}`;
  return { label: `${source.repository} @ ${source.commit.slice(0, 7)}`, href: `https://github.com/${source.repository}${folder}` };
}
