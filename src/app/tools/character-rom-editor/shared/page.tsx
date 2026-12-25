import type { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";
import { Page as SharedPageContent } from "@/tools/character-editor/views/shared/Page";

export const metadata: Metadata = {
  title: "Shared Character Set - Character ROM Editor",
  description: "View a character set from a RetroStack share link, and save it to your library.",
};

export default function SharedPage() {
  return (
    <ErrorBoundary title="Shared Character Set Error" message="That shared character set could not be opened.">
      <CharacterEditorToolWrapper>
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-retro-dark">
              <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
                <span className="text-sm text-gray-400">Loading...</span>
              </div>
            </div>
          }
        >
          <SharedPageContent />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
