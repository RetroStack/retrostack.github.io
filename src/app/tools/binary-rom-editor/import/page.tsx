import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as ImportHubView } from "@/tools/binary-editor/views/import/Page";
import { BinaryEditorToolWrapper } from "@/tools/binary-editor/components/BinaryEditorToolWrapper";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Import Binary - Binary ROM Editor",
  description: "Import binary data from various formats including Intel HEX, S-Record, C arrays, and assembly.",
};

export default function ImportPage() {
  return (
    <ErrorBoundary subject="the import view">
      <BinaryEditorToolWrapper>
        <Suspense fallback={<RouteFallback />}>
          <ImportHubView />
        </Suspense>
      </BinaryEditorToolWrapper>
    </ErrorBoundary>
  );
}
