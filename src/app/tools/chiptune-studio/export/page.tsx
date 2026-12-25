import { Metadata } from "next";
import { Suspense } from "react";

import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ChiptuneToolWrapper } from "@/tools/chiptune/components/ChiptuneToolWrapper";
import { Page as ExportView } from "@/tools/chiptune/views/export/Page";

export const metadata: Metadata = {
  title: "Export Audio - Chiptune Studio",
  description: "Render a Chiptune Studio song to a WAV file, or to one file per track.",
};

export default function ChiptuneExportPage() {
  return (
    <ErrorBoundary subject="the export">
      <ChiptuneToolWrapper>
        <Suspense fallback={null}>
          <ExportView />
        </Suspense>
      </ChiptuneToolWrapper>
    </ErrorBoundary>
  );
}
