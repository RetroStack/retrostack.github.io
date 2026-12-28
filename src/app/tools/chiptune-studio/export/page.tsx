import { Metadata } from "next";
import { Suspense } from "react";

import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ChiptuneToolWrapper } from "@/tools/chiptune/components/ChiptuneToolWrapper";
import { Page as ExportView } from "@/tools/chiptune/views/export/Page";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Export Audio - Chiptune Studio",
  description: "Render a Chiptune Studio song to a WAV file, or to one file per track.",
};

export default function ChiptuneExportPage() {
  return (
    <ErrorBoundary subject="the export">
      <ChiptuneToolWrapper>
        <Suspense fallback={<RouteFallback />}>
          <ExportView />
        </Suspense>
      </ChiptuneToolWrapper>
    </ErrorBoundary>
  );
}
