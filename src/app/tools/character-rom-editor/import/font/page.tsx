import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as FontImportView } from "@/tools/character-editor/views/import/font/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Import from Font - Character ROM Editor",
  description: "Rasterize character sets from TTF, OTF, or WOFF font files.",
};

export default function FontImportPage() {
  return (
    <ErrorBoundary subject="the font import">
      <CharacterEditorToolWrapper>
        <Suspense fallback={<RouteFallback />}>
          <FontImportView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
