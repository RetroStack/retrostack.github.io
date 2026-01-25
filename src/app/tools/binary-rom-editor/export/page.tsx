import { Suspense } from "react";
import { Page as ExportView } from "@/tools/binary-editor/views/export/Page";
import { SpinnerIcon } from "@/core/components/icons/UIIcons";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";

export const metadata = {
  title: "Export Binary ROM | RetroStack",
  description: "Export binary ROM data in various formats including Intel HEX, S-Record, C array, and assembly.",
};

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-retro-dark">
      <div className="flex flex-col items-center gap-4">
        <SpinnerIcon className="animate-spin h-8 w-8 text-retro-cyan" />
        <p className="text-gray-400">Loading export options...</p>
      </div>
    </div>
  );
}

export default function ExportPage() {
  return (
    <ErrorBoundary title="Export Error" message="The export view encountered an error. Please try again.">
      <ToolPageWrapper config={binaryEditorConfig}>
        <Suspense fallback={<LoadingFallback />}>
          <ExportView />
        </Suspense>
      </ToolPageWrapper>
    </ErrorBoundary>
  );
}
