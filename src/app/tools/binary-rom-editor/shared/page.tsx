import { Metadata } from "next";
import { Suspense } from "react";
import { Page as SharedBinaryView } from "@/tools/binary-editor/views/shared/Page";
import { BinaryEditorToolWrapper } from "@/tools/binary-editor/components/BinaryEditorToolWrapper";

export const metadata: Metadata = {
  title: "Shared Binary - RetroStack",
  description: "View shared binary data from a RetroStack share link.",
};

export default function SharedBinaryPage() {
  return (
    <BinaryEditorToolWrapper>
      <Suspense fallback={null}>
        <SharedBinaryView />
      </Suspense>
    </BinaryEditorToolWrapper>
  );
}
