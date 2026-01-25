import { Metadata } from "next";
import { Suspense } from "react";
import { Page as BdfImportView } from "@/tools/character-editor/views/import/bdf/Page";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Import BDF Font - RetroStack",
  description: "Import character sets from X11 Bitmap Distribution Format (BDF) font files.",
};

export default function BdfImportPage() {
  return (
    <ToolPageWrapper config={characterEditorConfig}>
      <Suspense fallback={null}>
        <BdfImportView />
      </Suspense>
    </ToolPageWrapper>
  );
}
