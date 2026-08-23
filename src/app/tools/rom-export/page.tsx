import { Metadata } from "next";
import { Suspense } from "react";
import { Page as ExportWizardView } from "@/tools/character-editor/views/export-wizard/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { CharacterEditorToolWrapper } from "@/tools/character-editor/components/CharacterEditorToolWrapper";

export const metadata: Metadata = {
  title: "ROM Export - RetroStack",
  description: "Export ROMs in various formats including binary, source code, PNG, and more.",
};

function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-retro-dark">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-gray-400">Loading ROM export...</span>
      </div>
    </div>
  );
}

export default function RomExportPage() {
  return (
    <ErrorBoundary title="Export Error" message="The ROM export tool encountered an error. Please try again.">
      <CharacterEditorToolWrapper>
        <Suspense fallback={<LoadingFallback />}>
          <ExportWizardView />
        </Suspense>
      </CharacterEditorToolWrapper>
    </ErrorBoundary>
  );
}
