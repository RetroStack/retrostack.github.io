import type { Metadata } from "next";
import { ErrorBoundary } from "@/core/components/ErrorBoundary";
import { Page as ImportView } from "@/tools/schematics/views/import/Page";

export const metadata: Metadata = {
  title: "Import KiCad Project - RetroStack",
  description: "Import a KiCad project into the KiCad Viewer from a zip, a folder or a saved project file. It is read in your browser and stays in it.",
};

export default function ImportProjectPage() {
  return (
    <ErrorBoundary title="Import Error" message="The KiCad project import encountered an error. Please try again.">
      <ImportView />
    </ErrorBoundary>
  );
}
