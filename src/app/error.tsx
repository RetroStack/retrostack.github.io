/**
 * Route Error Boundary
 *
 * Catches render errors below the root layout. The header, footer and
 * navigation are drawn by each page and not by the layout, so they go with
 * the page that failed: the fallback is all there is on screen, and it
 * carries the reload, the way home and the bug report itself.
 *
 * @module app/error
 */
"use client";

import { useEffect } from "react";
import { ErrorFallback } from "@/core/components/ErrorFallback";

export default function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error("Page failed to render:", error);
  }, [error]);

  return (
    <main className="min-h-[60vh] flex items-center justify-center px-4">
      <ErrorFallback
        error={error}
        onRetry={retry}
        headingLevel={1}
        message="This page hit an error it could not recover from."
        hint="Your saved data is not affected."
      />
    </main>
  );
}
