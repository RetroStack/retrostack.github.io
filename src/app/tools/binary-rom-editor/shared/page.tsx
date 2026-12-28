import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as SharedBinaryView } from "@/tools/binary-editor/views/shared/Page";
import { BinaryEditorToolWrapper } from "@/tools/binary-editor/components/BinaryEditorToolWrapper";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Shared Binary - Binary ROM Editor",
  description: "View shared binary data from a RetroStack share link.",
};

export default function SharedBinaryPage() {
  return (
    <ErrorBoundary title="Shared Binary Error" message="That shared binary could not be opened.">
      <BinaryEditorToolWrapper>
        <Suspense fallback={<RouteFallback />}>
          <SharedBinaryView />
        </Suspense>
      </BinaryEditorToolWrapper>
    </ErrorBoundary>
  );
}
