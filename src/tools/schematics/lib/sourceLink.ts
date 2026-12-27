import { licenseText, type BundleSource } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";

/** A short label and, for git sources, a link to the imported folder at its commit and the licence the repository gives it under. */
export function sourceLink(source: BundleSource): { label: string; href?: string; license?: string } {
  if (source.kind === "directory") return { label: source.name };
  const folder = source.path ? `/tree/${source.commit}/${source.path}` : `/tree/${source.commit}`;
  const license = licenseText(source.license);
  return { label: `${source.repository} @ ${source.commit.slice(0, 7)}`, href: `https://github.com/${source.repository}${folder}`, ...(license && { license }) };
}
