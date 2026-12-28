"use client";

import { usePathname } from "next/navigation";

/** An address is the same with or without its last slash; the export serves pages with one. */
const withoutLastSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/**
 * Whether a link leads to the page that is open, for the navigation to mark
 * it: `aria-current="page"` and the link's look. The link to the page itself,
 * not to a hub that holds it.
 */
export function useCurrentPage(): (href: string) => boolean {
  const here = withoutLastSlash(usePathname() ?? "");
  return (href) => withoutLastSlash(href) === here;
}

/** The attribute for a navigation link: set on the open page's link, and left off every other. */
export const currentPage = (isCurrent: boolean) => (isCurrent ? ({ "aria-current": "page" } as const) : {});
