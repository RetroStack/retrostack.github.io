import { Metadata } from "next";
import { Suspense } from "react";
import { Page as PsfImportView } from "@/tools/character-editor/views/import/psf/Page";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Import PSF Font - RetroStack",
  description: "Import character sets from Linux PC Screen Font (PSF) files.",
};

export default function PsfImportPage() {
  return (
    <ToolPageWrapper config={characterEditorConfig}>
      <Suspense fallback={null}>
        <PsfImportView />
      </Suspense>
    </ToolPageWrapper>
  );
}
