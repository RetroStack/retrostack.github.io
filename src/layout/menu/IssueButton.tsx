/**
 * Issue Button Component
 *
 * A button that links to the bug report form.
 * Features:
 * - Tooltip showing "Report a bug"
 * - Opens the project's bug report form in a new tab, with the tool, the
 *   page, the browser and the build filled in
 * - Uses accessible aria-label
 *
 * The page is given without its query and fragment: a share link carries a
 * whole document there, and an issue is public.
 *
 * @module components/layout/menu/IssueButton
 */
"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Tooltip } from "@/core/components/Tooltip";
import { BUILD_ID, bugReportUrl, reportToolFor } from "@/core/lib/support/issueUrl";

/** Neither changes while the page is open. */
const subscribeNever = () => () => {};
const readOrigin = () => window.location.origin;
const readBrowser = () => navigator.userAgent;
/** The static export is rendered where there is no browser and no address. */
const nothingYet = () => "";

/**
 * Issue button component
 */
export function IssueButton() {
  const pathname = usePathname() ?? "";
  const origin = useSyncExternalStore(subscribeNever, readOrigin, nothingYet);
  const browser = useSyncExternalStore(subscribeNever, readBrowser, nothingYet);

  return (
    <Tooltip content="Report a bug" position="bottom">
      <a
        href={bugReportUrl({
          tool: reportToolFor(pathname),
          url: origin && `${origin}${pathname}`,
          browser,
          build: BUILD_ID,
        })}
        target="_blank"
        rel="noopener noreferrer"
        className="touch-target flex items-center justify-center p-2 rounded-lg transition-colors hover:bg-retro-grid/20"
        aria-label="Report a bug"
      >
        <svg
          className="w-5 h-5 text-text-secondary hover:text-retro-pink transition-colors"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8c-2.21 0-4 1.79-4 4v4c0 2.21 1.79 4 4 4s4-1.79 4-4v-4c0-2.21-1.79-4-4-4z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8V6m0 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-6 6H4m2 4H4m16-4h-2m2 4h-2M7 10l-2-2m12 2l2-2M7 18l-2 2m12-2l2 2"
          />
        </svg>
      </a>
    </Tooltip>
  );
}
