import type { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Opening, Page as HarnessLinkView } from "@/tools/schematics/views/harness/Page";

export const metadata: Metadata = {
  title: "Test Harness Link - RetroStack",
  description: "Opens a TRS-80 Model I board in the KiCad Viewer with each part coloured as the test harness diagnosed it.",
};

export default function HarnessLinkPage() {
  return (
    <ErrorBoundary title="Link Error" message="This test harness link could not be opened.">
      {/* `useSearchParams` needs a boundary under a static export; until then, and without JavaScript, the page says it is opening the board. */}
      <Suspense fallback={<Opening />}>
        <HarnessLinkView />
      </Suspense>
    </ErrorBoundary>
  );
}
