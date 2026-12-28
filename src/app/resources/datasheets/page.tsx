import { Suspense } from "react";
import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { DATABOOK_COUNT } from "@/resources/datasheets/lib/load";
import { Page as DatasheetsView } from "@/resources/datasheets/views/Page";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Datasheets",
  description:
`   "6,414 datasheets from ${DATABOOK_COUNT} semiconductor databooks, read into a structured form: pinouts per vendor, part numbers, and which book documents which part.`,
};

export default function DatasheetsPage() {
  return (
    <ErrorBoundary subject="the datasheet browser">
      {/* useSearchParams needs a boundary under static export. */}
      <Suspense fallback={<RouteFallback />}>
        <DatasheetsView />
      </Suspense>
    </ErrorBoundary>
  );
}
