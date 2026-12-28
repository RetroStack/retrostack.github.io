/**
 * Error Fallback
 *
 * What stands in for a page, or a part of one, that failed to render. The
 * site's header and navigation are drawn by each page, so when a whole page
 * fails this is all there is on screen: besides trying again it offers a
 * reload, the way to Home and to the tools, the bug report form with the
 * page, the browser and the build filled in, and the details of the failure
 * to copy into it.
 *
 * A failure that is the site having been updated under an open page says so,
 * and offers the reload alone: see `isStaleBuildError`.
 *
 * @module core/components/ErrorFallback
 */
"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/core/components/Button";
import { ErrorIcon } from "@/core/components/icons/StatusIcons";
import { BUILD_ID, bugReportUrl, reportToolFor } from "@/core/lib/support/issueUrl";
import { isStaleBuildError } from "@/core/lib/support/staleBuild";
import { NewTabLink } from "@/core/components/NewTabLink";
import { CopyDetailsButton } from "@/core/components/support/CopyDetailsButton";

export interface ErrorFallbackProps {
  /** What was thrown */
  error: Error;
  /** Clear the failure and render again */
  onRetry: () => void;
  /** What failed, as a heading. Default: "Something Went Wrong" */
  title?: string;
  /** What happened, in a sentence */
  message?: string;
  /** What to know or try next, after the message. Default: "Please try again." where no message is given */
  hint?: string;
  /** 1 where this stands for a whole page, 2 (the default) inside one */
  headingLevel?: 1 | 2;
}

/** Neither changes while the fallback is on screen. */
const subscribeNever = () => () => {};
/** Without the query and the fragment: a share link carries a whole document there, and an issue is public. */
const readPage = () => `${window.location.origin}${window.location.pathname}`;
const readPath = () => window.location.pathname;
const readBrowser = () => navigator.userAgent;
/** Where there is no browser and no address. */
const nothingYet = () => "";

const LINK = "text-sm text-retro-cyan hover:underline";

export function ErrorFallback({ error, onRetry, title, message, hint, headingLevel = 2 }: ErrorFallbackProps) {
  const page = useSyncExternalStore(subscribeNever, readPage, nothingYet);
  const path = useSyncExternalStore(subscribeNever, readPath, nothingYet);
  const browser = useSyncExternalStore(subscribeNever, readBrowser, nothingYet);
  const updated = isStaleBuildError(error);
  const Heading = headingLevel === 1 ? "h1" : "h2";

  const heading = updated ? "RetroStack Was Updated" : (title ?? "Something Went Wrong");
  const said = updated
    ? "A new version arrived while this page was open, and a part of the old one it needed is gone. Reload to get the new version. Your saved data is not affected."
    : [message ?? "An unexpected error occurred.", hint ?? (message ? "" : "Please try again.")].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col items-center justify-center min-h-[200px] p-8 text-center">
      <div className="mb-6">
        <ErrorIcon className="w-16 h-16 text-retro-pink mx-auto mb-4" />
        <Heading className="text-xl font-semibold text-retro-pink mb-2">{heading}</Heading>
        <p className="text-gray-400 max-w-md">{said}</p>
      </div>
      {!updated && error.message && (
        <pre className="mb-6 max-w-lg text-left text-xs text-gray-400 bg-retro-dark/60 rounded p-3 overflow-x-auto whitespace-pre-wrap">{error.message}</pre>
      )}
      <div className="flex gap-3">
        {/* A retry asks for the same missing file again: after an update only the reload helps. */}
        {!updated && (
          <Button variant="cyan" onClick={onRetry}>
            Try Again
          </Button>
        )}
        <Button variant={updated ? "cyan" : "ghost"} onClick={() => window.location.reload()}>
          Reload Page
        </Button>
      </div>
      {/* Plain links: each loads a fresh page, which a page that has failed needs. */}
      <nav aria-label="Other places to go" className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load is the point: the page that failed took the router's tree with it */}
        <a href="/" className={LINK}>
          Home
        </a>
        <a href="/tools/" className={LINK}>
          Tools
        </a>
        <NewTabLink
          href={bugReportUrl({ tool: path ? reportToolFor(path) : undefined, url: page, browser, build: BUILD_ID })}
          className={LINK}
        >
          Report a Bug
        </NewTabLink>
      </nav>
      {/* What the report needs: the stack is not shown in production, and nothing here said which build this is. */}
      <CopyDetailsButton error={error} className="mt-4" />
      {process.env.NODE_ENV === "development" && (
        <details className="mt-6 text-left max-w-lg">
          <summary className="text-gray-400 cursor-pointer hover:text-gray-400">Error details</summary>
          <pre className="mt-2 p-4 bg-retro-navy rounded text-xs text-status-error overflow-auto">
            {error.message}
            {"\n\n"}
            {error.stack}
          </pre>
        </details>
      )}
    </div>
  );
}
