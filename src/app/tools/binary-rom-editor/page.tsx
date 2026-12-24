import { Metadata } from "next";
import { Page as BinaryEditorLibraryPage } from "@/tools/binary-editor/views/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { BinaryEditorToolWrapper } from "@/tools/binary-editor/components/BinaryEditorToolWrapper";

export const metadata: Metadata = {
  title: "Binary ROM Editor - RetroStack",
  description:
    "View and edit ROM files with hex editing, pattern search, checksum verification, and diff comparison. Integrates with Character ROM Editor for character data.",
};

export default function BinaryROMEditorPage() {
  return (
    <ErrorBoundary subject="the binary library">
      <BinaryEditorToolWrapper>
        <BinaryEditorLibraryPage />
      </BinaryEditorToolWrapper>
    </ErrorBoundary>
  );
}
