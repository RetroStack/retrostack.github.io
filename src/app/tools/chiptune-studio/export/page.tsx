import { Metadata } from "next";
import { Suspense } from "react";

import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ChiptuneToolWrapper } from "@/tools/chiptune/components/ChiptuneToolWrapper";
import { Page as ExportView } from "@/tools/chiptune/views/export/Page";

export const metadata: Metadata = {
  title: "Export Audio - RetroStack",
  description: "Render a Chiptune Studio song to a WAV file, or to one file per track.",
};

export default function ChiptuneExportPage() {
  return (
    <ErrorBoundary title="Export Error" message="The export encountered an error. Please try again.">
      <ChiptuneToolWrapper>
        <Suspense fallback={null}>
          <ExportView />
        </Suspense>
      </ChiptuneToolWrapper>
    </ErrorBoundary>
  );
}
