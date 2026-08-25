import { Metadata } from "next";
import { Suspense } from "react";

import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ChiptuneToolWrapper } from "@/tools/chiptune/components/ChiptuneToolWrapper";
import { Page as EditView } from "@/tools/chiptune/views/edit/Page";

export const metadata: Metadata = {
  title: "Edit Song - RetroStack",
  description: "Arrange tracks, draw notes and design chip instruments in Chiptune Studio.",
};

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-retro-dark">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-gray-400">Loading studio...</span>
      </div>
    </div>
  );
}

export default function EditPage() {
  return (
    <ErrorBoundary
      title="Studio Error"
      message="Chiptune Studio encountered an error. Your work may have been auto-saved."
    >
      <ChiptuneToolWrapper>
        {/* `useSearchParams` needs a boundary under a static export. */}
        <Suspense fallback={<LoadingFallback />}>
          <EditView />
        </Suspense>
      </ChiptuneToolWrapper>
    </ErrorBoundary>
  );
}
