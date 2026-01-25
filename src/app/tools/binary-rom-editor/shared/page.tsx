import { Metadata } from "next";
import { Suspense } from "react";
import { Page as SharedBinaryView } from "@/tools/binary-editor/views/shared/Page";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Shared Binary - RetroStack",
  description: "View shared binary data from a RetroStack share link.",
};

export default function SharedBinaryPage() {
  return (
    <ToolPageWrapper config={binaryEditorConfig}>
      <Suspense fallback={null}>
        <SharedBinaryView />
      </Suspense>
    </ToolPageWrapper>
  );
}
