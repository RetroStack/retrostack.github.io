import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { FileStorePageWrapper } from "@/core/components/ToolPageWrapper";
import { Page as ImportView } from "@/tools/schematics/views/import/Page";

export const metadata: Metadata = {
  title: "Import KiCad Project - KiCad Viewer",
  description: "Import a KiCad project into the KiCad Viewer from a zip, a folder or a saved project file. It is read in your browser and stays in it.",
};

export default function ImportProjectPage() {
  return (
    <FileStorePageWrapper>
      <ErrorBoundary subject="the KiCad project import">
        <ImportView />
      </ErrorBoundary>
    </FileStorePageWrapper>
  );
}
