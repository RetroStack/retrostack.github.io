import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { SpinnerIcon } from "@/core/components/icons/StatusIcons";
import { BinaryEditorToolWrapper } from "@/tools/binary-editor/components/BinaryEditorToolWrapper";
import { Page as ExportAllView } from "@/tools/binary-editor/views/export-all/Page";

export const metadata: Metadata = {
  title: "Export All Documents - Binary ROM Editor",
  description: "Export several binary ROM documents to a single JSON file.",
};

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-retro-dark">
      <div className="flex flex-col items-center gap-4">
        <SpinnerIcon className="animate-spin h-8 w-8 text-retro-cyan" />
        <p className="text-gray-400">Loading...</p>
      </div>
    </div>
  );
}

export default function ExportAllPage() {
  return (
    <ErrorBoundary subject="the export">
      <BinaryEditorToolWrapper>
        <Suspense fallback={<LoadingFallback />}>
          <ExportAllView />
        </Suspense>
      </BinaryEditorToolWrapper>
    </ErrorBoundary>
  );
}
