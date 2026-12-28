import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as JsonImportView } from "@/tools/character-editor/views/import/json/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";
import { RouteFallback } from "@/layout/RouteFallback";

export const metadata: Metadata = {
  title: "Import JSON Export - Character ROM Editor",
  description: "Restore character sets from a RetroStack JSON export: the file Export All saves, or the export wizard's JSON.",
};

export default function JsonImportPage() {
  return (
    <ErrorBoundary subject="the JSON import">
      <CharacterEditorToolWrapper>
        <Suspense fallback={<RouteFallback />}>
          <JsonImportView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
