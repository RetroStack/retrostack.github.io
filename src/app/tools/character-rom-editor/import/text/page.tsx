import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as TextImportView } from "@/tools/character-editor/views/import/text/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Import from Code - Character ROM Editor",
  description: "Import character sets from pasted byte arrays in C, JavaScript, or Assembly format.",
};

export default function TextImportPage() {
  return (
    <ErrorBoundary subject="the code import">
      <CharacterEditorToolWrapper>
        <Suspense fallback={<RouteFallback />}>
          <TextImportView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
