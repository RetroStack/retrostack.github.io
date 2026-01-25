"use client";

import { Suspense } from "react";
import { Page as AddView } from "@/tools/character-editor/views/add/Page";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export default function AddPage() {
  return (
    <ToolPageWrapper config={characterEditorConfig}>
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
    </ToolPageWrapper>
  );
}
