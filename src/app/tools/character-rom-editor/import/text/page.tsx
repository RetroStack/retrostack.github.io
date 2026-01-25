import { Metadata } from "next";
import { Suspense } from "react";
import { Page as TextImportView } from "@/tools/character-editor/views/import/text/Page";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Import from Code - RetroStack",
  description: "Import character sets from pasted byte arrays in C, JavaScript, or Assembly format.",
};

export default function TextImportPage() {
  return (
    <ToolPageWrapper config={characterEditorConfig}>
      <Suspense fallback={null}>
        <TextImportView />
      </Suspense>
    </ToolPageWrapper>
  );
}
