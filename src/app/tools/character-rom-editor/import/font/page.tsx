import { Metadata } from "next";
import { Suspense } from "react";
import { Page as FontImportView } from "@/tools/character-editor/views/import/font/Page";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Import from Font - RetroStack",
  description: "Rasterize character sets from TTF, OTF, or WOFF font files.",
};

export default function FontImportPage() {
  return (
    <ToolPageWrapper config={characterEditorConfig}>
      <Suspense fallback={null}>
        <FontImportView />
      </Suspense>
    </ToolPageWrapper>
  );
}
