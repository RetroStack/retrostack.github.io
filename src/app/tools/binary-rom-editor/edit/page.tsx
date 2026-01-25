import { Metadata } from "next";
import { Suspense } from "react";
import { Page as EditView } from "@/tools/binary-editor/views/edit/Page";
import { SpinnerIcon } from "@/core/components/icons/UIIcons";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Edit - Binary ROM Editor - RetroStack",
  description: "Edit ROM files with hex editing, pattern search, and checksum verification.",
};

function EditViewLoader() {
  return (
    <div className="min-h-screen bg-retro-dark flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <SpinnerIcon className="animate-spin h-8 w-8 text-retro-cyan" />
        <p className="text-gray-400">Loading editor...</p>
      </div>
    </div>
  );
}

export default function BinaryEditorEditPage() {
  return (
    <ErrorBoundary
      title="Editor Error"
      message="The binary editor encountered an error. Your work may have been auto-saved."
    >
      <ToolPageWrapper config={binaryEditorConfig}>
        <Suspense fallback={<EditViewLoader />}>
          <EditView />
        </Suspense>
      </ToolPageWrapper>
    </ErrorBoundary>
  );
}
