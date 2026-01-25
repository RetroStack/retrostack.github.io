import { Metadata } from "next";
import { Suspense } from "react";
import { Page as ImportHubView } from "@/tools/character-editor/views/import/Page";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Import Character Set - RetroStack",
  description: "Import character sets from binary ROM files, images, fonts, or code.",
};

export default function ImportPage() {
  return (
    <ToolPageWrapper config={characterEditorConfig}>
      <Suspense fallback={null}>
        <ImportHubView />
      </Suspense>
    </ToolPageWrapper>
  );
}
