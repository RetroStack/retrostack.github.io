import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as AddView } from "@/tools/character-editor/views/add/Page";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "Create Character Set - Character ROM Editor",
  description: "Create a new character set from scratch or by copying an existing one.",
};

export default function AddPage() {
  return (
    <ErrorBoundary subject="the create view">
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
          <AddView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
