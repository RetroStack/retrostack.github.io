import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as PsfImportView } from "@/tools/character-editor/views/import/psf/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Import PSF Font - Character ROM Editor",
  description: "Import character sets from Linux PC Screen Font (PSF) files.",
};

export default function PsfImportPage() {
  return (
    <ErrorBoundary subject="the PSF import">
      <CharacterEditorToolWrapper>
        <Suspense fallback={<RouteFallback />}>
          <PsfImportView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
