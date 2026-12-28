import { Suspense } from "react";
import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as SubstituteFinderView } from "@/tools/substitute-finder/views/Page";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Substitution Finder",
  description:
    "Find what else fits a vintage IC socket: drop-in replacements, bigger ROMs with their extra address lines tied off, and what has to be cut and rewired.",
};

export default function SubstituteFinderPage() {
  return (
    <ErrorBoundary subject="the Substitute Finder">
      {/* useSearchParams needs a boundary under static export. */}
      <Suspense fallback={<RouteFallback />}>
        <SubstituteFinderView />
      </Suspense>
    </ErrorBoundary>
  );
}
