"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { BUILD_ID, bugReportUrl, reportToolFor } from "@/core/lib/support/issueUrl";

/** Neither changes while the page is open. */
const subscribeNever = () => () => {};
const readOrigin = () => window.location.origin;
const readBrowser = () => navigator.userAgent;
/** The static export is rendered where there is no browser and no address. */
const nothingYet = () => "";

/**
 * The bug report form's address for the page that is open, with the tool,
 * the page, the browser and the build filled in.
 *
 * The page is given without its query and fragment: a share link carries a
 * whole document there, and an issue is public.
 */
export function useBugReportHref(): string {
  const pathname = usePathname() ?? "";
  const origin = useSyncExternalStore(subscribeNever, readOrigin, nothingYet);
  const browser = useSyncExternalStore(subscribeNever, readBrowser, nothingYet);

  return bugReportUrl({
    tool: reportToolFor(pathname),
    url: origin && `${origin}${pathname}`,
    browser,
    build: BUILD_ID,
  });
}
