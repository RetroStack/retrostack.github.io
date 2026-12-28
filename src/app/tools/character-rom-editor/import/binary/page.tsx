import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as BinaryImportView } from "@/tools/character-editor/views/import/binary/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Import Binary ROM - Character ROM Editor",
  description: "Import binary character ROM files and configure dimensions and format settings.",
};

export default function BinaryImportPage() {
  return (
    <ErrorBoundary subject="the binary ROM import">
      <CharacterEditorToolWrapper>
        <Suspense fallback={<RouteFallback />}>
          <BinaryImportView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
