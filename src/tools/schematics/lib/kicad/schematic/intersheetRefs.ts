import type { SchematicDrawingSettings } from "@/tools/schematics/lib/kicad/project/parseKicadPro";

/**
 * Intersheet references: beside a global label, the pages its name is on.
 *
 * The rules are KiCad's (`SCHEMATIC::RecomputeIntersheetRefs` and
 * `SCH_GLOBALLABEL::ResolveTextVar`). A label is known by the text it shows.
 * A page is a sheet's place in the sheet list, counted from 1, and what is
 * written for it is the sheet's own page number.
 */

export type IntersheetRefSettings = Pick<SchematicDrawingSettings, "intersheetRefsOwnPage" | "intersheetRefsShort" | "intersheetRefsPrefix" | "intersheetRefsSuffix">;

/** For the text a global label shows, the pages it is on. */
export type PageRefs = ReadonlyMap<string, ReadonlySet<number>>;

/**
 * The longest reference written. The prefix, the suffix and the page numbers
 * are a project's to choose, and a reference is drawn stroke by stroke beside
 * every global label.
 */
export const MAX_REFS_TEXT = 1024;

/** The pages of each global label: `labelsOfPages` holds, sheet by sheet in the sheet list's order, the texts its global labels show. */
export function buildPageRefs(labelsOfPages: Iterable<Iterable<string>>): Map<string, Set<number>> {
  const refs = new Map<string, Set<number>>();
  let page = 0;
  for (const labels of labelsOfPages) {
    page++;
    for (const label of labels) {
      const pages = refs.get(label);
      if (pages) pages.add(page);
      else refs.set(label, new Set([page]));
    }
  }
  return refs;
}

/**
 * What `${INTERSHEET_REFS}` stands for on a global label showing `label` on
 * page `page`: the pages the label is on between the prefix and the suffix,
 * or a question mark where it is on none. `pageNumbers` holds each sheet's
 * own page number, in the sheet list's order.
 */
export function intersheetRefsText(label: string, page: number, refs: PageRefs, pageNumbers: readonly string[], settings: IntersheetRefSettings): string {
  const number = (of: number) => (pageNumbers[of - 1] ?? String(of)).slice(0, MAX_REFS_TEXT);
  const found = refs.get(label);
  let ref = "";
  if (!found) {
    ref = "?";
  } else {
    const pages = [...found].filter((on) => settings.intersheetRefsOwnPage || on !== page).sort((a, b) => a - b);
    if (settings.intersheetRefsShort && pages.length > 2) {
      ref = `${number(pages[0]!)}..${number(pages[pages.length - 1]!)}`;
    } else {
      for (const on of pages) {
        if (ref.length >= MAX_REFS_TEXT) break;
        ref += (ref ? "," : "") + number(on);
      }
    }
  }
  // Each part is cut before they are joined, so that nothing longer than a few references is ever built.
  return (settings.intersheetRefsPrefix.slice(0, MAX_REFS_TEXT) + ref + settings.intersheetRefsSuffix.slice(0, MAX_REFS_TEXT)).slice(0, MAX_REFS_TEXT);
}
