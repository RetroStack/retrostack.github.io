import { Metadata } from "next";
import { Suspense } from "react";
import { Page as ImageImportView } from "@/tools/character-editor/views/import/image/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Import from Image - Character ROM Editor",
  description: "Extract character sets from PNG images with character grids.",
};

export default function ImageImportPage() {
  return (
    <ErrorBoundary subject="the image import">
      <CharacterEditorToolWrapper>
        <Suspense fallback={<RouteFallback />}>
          <ImageImportView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
