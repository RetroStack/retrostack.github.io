/**
 * Route Error Boundary
 *
 * Catches render errors below the root layout. The header, footer and
 * navigation are drawn by each page and not by the layout, so they go with
 * the page that failed. The fallback carries the reload, the way home and
 * the bug report itself, and stands under the site's header drawn again, so
 * the rest of the site is still a click away.
 *
 * @module app/error
 */
"use client";

import { ErrorFallback } from "@/core/components/ErrorFallback";
import { LoggedFailure } from "@/core/components/LoggedFailure";
import { Header } from "@/layout/views/Header";

export default function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <>
      <Header />
      <main className="min-h-[60vh] flex items-center justify-center px-4 pt-[var(--header-height)]">
        <LoggedFailure error={error} what="a page failed to render" />
        <ErrorFallback
          error={error}
          onRetry={retry}
          headingLevel={1}
          message="This page hit an error it could not recover from."
          hint="Your saved data is not affected."
        />
      </main>
    </>
  );
}
