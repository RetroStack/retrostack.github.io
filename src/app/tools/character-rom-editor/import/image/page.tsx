import { Metadata } from "next";
import { Suspense } from "react";
import { Page as ImageImportView } from "@/tools/character-editor/views/import/image/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Import from Image - RetroStack",
  description: "Extract character sets from PNG images with character grids.",
};

export default function ImageImportPage() {
  return (
    <ErrorBoundary title="Import Error" message="The image import encountered an error. Please try again.">
      <ToolPageWrapper config={characterEditorConfig}>
        <Suspense fallback={null}>
          <ImageImportView />
        </Suspense>
      </ToolPageWrapper>
    </ErrorBoundary>
  );
}
