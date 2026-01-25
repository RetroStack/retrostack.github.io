import { Metadata } from "next";
import { Suspense } from "react";
import { Page as ExportView } from "@/tools/character-editor/views/export/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Export Character ROM - RetroStack",
  description: "Export your character set to binary ROM format.",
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

export default function ExportPage() {
  return (
    <ErrorBoundary title="Export Error" message="The export view encountered an error. Please try again.">
      <ToolPageWrapper config={characterEditorConfig}>
        <Suspense fallback={<LoadingFallback />}>
          <ExportView />
        </Suspense>
      </ToolPageWrapper>
    </ErrorBoundary>
  );
}
