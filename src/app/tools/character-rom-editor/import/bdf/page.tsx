import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as BdfImportView } from "@/tools/character-editor/views/import/bdf/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "Import BDF Font - Character ROM Editor",
  description: "Import character sets from X11 Bitmap Distribution Format (BDF) font files.",
};

export default function BdfImportPage() {
  return (
    <ErrorBoundary subject="the BDF import">
      <CharacterEditorToolWrapper>
        <Suspense fallback={null}>
          <BdfImportView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
