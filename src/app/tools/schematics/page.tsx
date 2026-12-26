import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { FileStorePageWrapper } from "@/core/components/ToolPageWrapper";
import { Page as ProjectLibrary } from "@/tools/schematics/views/Page";

export const metadata: Metadata = {
  title: "KiCad Viewer",
  description: "Read-only KiCad schematics and PCBs side by side, cross-probed: the TRS-80 Model I boards, and your own projects imported in the browser.",
};

export default function SchematicsPage() {
  return (
    // The library lists the projects kept in Files beside the hosted ones.
    <FileStorePageWrapper>
      <ErrorBoundary subject="the project library">
        <ProjectLibrary />
      </ErrorBoundary>
    </FileStorePageWrapper>
  );
}
