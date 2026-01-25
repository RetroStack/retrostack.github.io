import { Metadata } from "next";
import { Suspense } from "react";
import { Page as ExportMultiView } from "@/tools/character-editor/views/export-multi/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Export Multiple ROMs - RetroStack",
  description: "Export multiple character sets as a single combined binary ROM file.",
};

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-retro-dark">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-gray-400">Loading...</span>
      </div>
    </div>
  );
}

export default function ExportMultiPage() {
  return (
    <ErrorBoundary title="Export Error" message="The multi-ROM export view encountered an error. Please try again.">
      <ToolPageWrapper config={characterEditorConfig}>
        <Suspense fallback={<LoadingFallback />}>
          <ExportMultiView />
        </Suspense>
      </ToolPageWrapper>
    </ErrorBoundary>
  );
}
