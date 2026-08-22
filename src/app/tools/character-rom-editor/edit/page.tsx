import { Metadata } from "next";
import { Suspense } from "react";
import { Page as EditView } from "@/tools/character-editor/views/edit/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "Edit Character Set - RetroStack",
  description: "Edit character pixels in your character ROM. Rotate, shift, and transform characters.",
};

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-retro-dark">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-gray-400">Loading editor...</span>
      </div>
    </div>
  );
}

export default function EditPage() {
  return (
    <ErrorBoundary
      title="Editor Error"
      message="The character editor encountered an error. Your work may have been auto-saved."
    >
      <CharacterEditorToolWrapper>
        <Suspense fallback={<LoadingFallback />}>
          <EditView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
