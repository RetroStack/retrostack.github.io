import type { Metadata } from "next";
import { Suspense } from "react";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { FileStorePageWrapper } from "@/core/components/ToolPageWrapper";
import { ProjectViewer } from "@/tools/schematics/components/viewer/ProjectViewer";
import { Page as FileView } from "@/tools/schematics/views/view/Page";

export const metadata: Metadata = {
  title: "Project File - KiCad Viewer",
  description: "A KiCad project from this browser's files, in the read-only KiCad Viewer.",
};

export default function ProjectFilePage() {
  return (
    <FileStorePageWrapper>
      <ErrorBoundary title="Viewer Error" message="The KiCad Viewer could not show this project file.">
        {/* `useSearchParams` needs a boundary under a static export; until then the viewer says it is loading. */}
        <Suspense fallback={<ProjectViewer name="KiCad project" />}>
          <FileView />
        </Suspense>
      </ErrorBoundary>
    </FileStorePageWrapper>
  );
}
