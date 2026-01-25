import { Metadata } from "next";
import { Suspense } from "react";
import { Page as ImportHubView } from "@/tools/binary-editor/views/import/Page";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Import Binary - RetroStack",
  description: "Import binary data from various formats including Intel HEX, S-Record, C arrays, and assembly.",
};

export default function ImportPage() {
  return (
    <ToolPageWrapper config={binaryEditorConfig}>
      <Suspense fallback={null}>
        <ImportHubView />
      </Suspense>
    </ToolPageWrapper>
  );
}
