import { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as AddView } from "@/tools/binary-editor/views/add/Page";
import { BinaryEditorToolWrapper } from "@/tools/binary-editor/components/BinaryEditorToolWrapper";

export const metadata: Metadata = {
  title: "Create Binary Document - Binary ROM Editor",
  description: "Create a new binary document, empty or copied from one in your library.",
};

export default function AddPage() {
  return (
    <ErrorBoundary subject="the create view">
      <BinaryEditorToolWrapper>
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
      </BinaryEditorToolWrapper>
    </ErrorBoundary>
  );
}
