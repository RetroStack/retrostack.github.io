/**
 * Route Error Boundary
 *
 * Catches render errors below the root layout and offers a retry, so a
 * failure in one page leaves the header, footer and navigation usable.
 *
 * @module app/error
 */
"use client";

import { useEffect } from "react";
import { Button } from "@/core/components/Button";

export default function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error("Page failed to render:", error);
  }, [error]);

  return (
    <main className="min-h-[60vh] flex items-center justify-center px-4">
      <div className="max-w-lg w-full p-6 bg-retro-navy border border-retro-pink/40 rounded-lg text-center">
        <h1 className="text-lg font-medium text-retro-pink mb-2">Something went wrong</h1>
        <p className="text-sm text-gray-400 mb-4">
          This page hit an error it could not recover from. Your saved data is not affected.
        </p>
        {error.message && (
          <pre className="text-left text-xs text-gray-500 bg-retro-dark/60 rounded p-3 mb-4 overflow-x-auto whitespace-pre-wrap">
            {error.message}
          </pre>
        )}
        <Button variant="cyan" onClick={() => retry()}>
          Try again
        </Button>
      </div>
    </main>
  );
}
