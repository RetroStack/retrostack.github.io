import { Metadata } from "next";
import { Page as BinaryEditorLibraryPage } from "@/tools/binary-editor/views/Page";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { ToolPageWrapper } from "@/core/components/ToolPageWrapper";
import { binaryEditorConfig } from "@/tools/binary-editor/lib/toolConfig";

export const metadata: Metadata = {
  title: "Binary ROM Editor - RetroStack",
  description:
    "View and edit ROM files with hex editing, pattern search, checksum verification, and diff comparison. Integrates with Character ROM Editor for character data.",
};

export default function BinaryROMEditorPage() {
  return (
    <ErrorBoundary title="Library Error" message="The binary library encountered an error. Please try again.">
      <ToolPageWrapper config={binaryEditorConfig}>
        <BinaryEditorLibraryPage />
      </ToolPageWrapper>
    </ErrorBoundary>
  );
}
