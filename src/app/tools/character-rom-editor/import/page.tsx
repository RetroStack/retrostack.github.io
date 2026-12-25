import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as ImportHubView } from "@/tools/character-editor/views/import/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "Import Character Set - Character ROM Editor",
  description: "Import character sets from binary ROM files, images, fonts, or code.",
};

export default function ImportPage() {
  return (
    <ErrorBoundary subject="the import">
      <CharacterEditorToolWrapper>
        <Suspense fallback={null}>
          <ImportHubView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
